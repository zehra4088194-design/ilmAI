import { meteredRoute } from '@/lib/wallet/metering-context';
import { assertUnitMeteringReady } from '@/lib/wallet/text-metering';
import { NextRequest, NextResponse } from 'next/server';
import { gatewayChat, MARKDOWN_ANSWER_FORMAT_INSTRUCTION } from '@/lib/ai/gateway';
import { performOcr, validateOcrFile } from '@/lib/ocr';
import { createClient } from '@/lib/supabase/server';
import { resolveAiRoutingProvider } from '@/lib/platform-settings/server';
import { checkOcrCredits, consumeOcrCredits, getConfiguredLimitExceededMessage } from '@/lib/rate-limit';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 240;

const SCAN_TYPES = ['textbook_page', 'handwritten', 'diagram', 'math', 'chemistry', 'biology'] as const;
const LANGUAGES = ['en', 'ur', 'hi'] as const;

function isScanType(value: FormDataEntryValue | null): value is (typeof SCAN_TYPES)[number] {
  return typeof value === 'string' && SCAN_TYPES.includes(value as (typeof SCAN_TYPES)[number]);
}

function isLanguage(value: FormDataEntryValue | null): value is (typeof LANGUAGES)[number] {
  return typeof value === 'string' && LANGUAGES.includes(value as (typeof LANGUAGES)[number]);
}

async function post(req: NextRequest) {
  const reference = crypto.randomUUID();
  let stage = 'request';
  try {
    const supabase = await createClient();
    const db = supabase as any;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Authentication is required' }, { status: 401 });

    const { data: profile } = await supabase.from('profiles').select('subscription_tier').eq('id', user.id).single();
    const tier = ((profile as any)?.subscription_tier || 'FREE') as SubscriptionTier;
    const formData = await req.formData();
    const file = formData.get('file');
    const extractOnly = formData.get('purpose') === 'test_source';
    const scanType = isScanType(formData.get('scan_type'))
      ? (formData.get('scan_type') as (typeof SCAN_TYPES)[number])
      : 'textbook_page';
    const language = isLanguage(formData.get('language'))
      ? (formData.get('language') as (typeof LANGUAGES)[number])
      : 'en';
    const chapterId =
      typeof formData.get('chapter_id') === 'string' && formData.get('chapter_id')
        ? String(formData.get('chapter_id'))
        : null;

    if (!(file instanceof File)) return NextResponse.json({ status: 'error', error: 'An image is required' }, { status: 400 });
    const validation = validateOcrFile(file.type, file.size);
    if (!validation.valid) return NextResponse.json({ status: 'error', error: validation.error }, { status: 400 });

    const isGeminiDocumentScan = scanType === 'handwritten' || scanType === 'diagram';
    const mode = isGeminiDocumentScan || scanType === 'math' ? 'handwritten' : 'printed';
    const scanLimit = await checkOcrCredits(user.id, tier, mode);
    if (!scanLimit.success) {
      return NextResponse.json(
        {
          status: 'error',
          error: await getConfiguredLimitExceededMessage(
            tier,
            `${mode === 'handwritten' ? 'Handwritten' : 'Printed'} scan`
          ),
        },
        { status: 429 }
      );
    }

    stage = 'billing';
    // Missing OCR tariff or balance must fail before saving a student's photo.
    let localPrintedOnly = false;
    try { localPrintedOnly = await assertUnitMeteringReady('ocrPage', 1, mode === 'printed'); } catch (error) {
      const status = (error as {status?:number})?.status === 402 ? 402 : 503;
      return NextResponse.json({status:'error',error:status===402?'Not enough available AI credits for this scan.':'Scan billing has not been configured. Please contact support.',code:'SCAN_BILLING',reference},{status});
    }
    if (localPrintedOnly && language === 'hi') {
      return NextResponse.json({status:'error', error:'Local printed OCR currently supports English and Urdu. Hindi OCR is not configured.', code:'SCAN_LANGUAGE', reference},{status:400});
    }
    const scanId = crypto.randomUUID();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const storagePath = `${user.id}/${scanId}.${ext}`;
    const imageBuffer = Buffer.from(await file.arrayBuffer());

    stage = 'storage';
    const upload = await supabase.storage.from('vision-scans').upload(storagePath, imageBuffer, {
      contentType: file.type,
      upsert: false,
    });
    if (upload.error) throw upload.error;

    stage = 'database';
    const inserted = await db.from('vision_scans').insert({
      id: scanId,
      student_id: user.id,
      scan_type: scanType,
      image_url: storagePath,
      language,
      chapter_id: chapterId,
    });

    if (inserted.error) throw inserted.error;
    stage = 'ocr';
    const ocr = await performOcr({
      imageBuffer,
      mimeType: file.type,
      userTier: tier,
      mode,
      geminiOnly: isGeminiDocumentScan,
      includeSummary: isGeminiDocumentScan,
      documentType: scanType,
      language,
      localPrintedOnly,
    });

    if (!ocr.text?.trim()) return NextResponse.json({
      status:'error', error:'No readable text was found. Upload a clear, straight photo of a textbook page.',
      code:'NO_TEXT', reference,
    }, {status:422});
    stage = 'explanation';
    let explanation = '';
    let explanationStatus: 'complete' | 'unavailable' | 'not_requested' = extractOnly ? 'not_requested' : 'complete';
    if (!extractOnly) {
      if (isGeminiDocumentScan) {
        explanation = ocr.summary || '';
        if (!explanation.trim()) explanationStatus = 'unavailable';
      } else if (localPrintedOnly && /\b(?:national identity card|computerized national identity card|cnic number|passport number)\b/i.test(ocr.text)) {
        // The educational scanner can return local extraction to its owner, but
        // must not forward a clearly identified identity document to a text model.
        explanationStatus = 'unavailable';
      } else {
        try {
          const result = await gatewayChat({
            provider: localPrintedOnly ? 'groq' : await resolveAiRoutingProvider('visionOcr'),
            allowProviderFallback: !localPrintedOnly,
            strictProvider: true,
            routingPolicy: 'text',
            tier: tier === 'ELITE' ? 'pro' : 'medium',
            messages: [
              {
                role: 'system',
                content: `You are ilm AI Vision Tutor. Explain scanned homework/textbook content step by step. Reply in ${language}. ${MARKDOWN_ANSWER_FORMAT_INSTRUCTION}`,
              },
              {
                role: 'user',
                content: `Document type: ${scanType}\nExtracted text:\n${ocr.text}\n\nGive a student-friendly explanation, identify formulas or diagrams when relevant, and clearly note any uncertain text.`,
              },
            ],
            maxTokens: 2200,
            temperature: 0.35,
          });
          explanation = result.text;
        } catch {
          // OCR is already successfully completed. Preserve the extracted
          // text rather than charging for extraction and showing no result.
          explanationStatus = 'unavailable';
          console.warn('Vision explanation unavailable after extraction', {reference});
        }
      }
    }

    stage = 'database';
    const updated = await db.from('vision_scans').update({ ocr_text: ocr.text, ai_explanation: explanation }).eq('id', scanId);
    if (updated.error) throw updated.error;
    stage = 'credits';
    const charged = await consumeOcrCredits(user.id, tier, mode);

    return NextResponse.json({
      status: 'success',
      data: {
        id: scanId,
        scan_type: scanType,
        language,
        image_path: storagePath,
        ocr_text: ocr.text,
        summary: ocr.summary,
        ai_explanation: explanation,
        explanation_status: explanationStatus,
        ocr_provider: ocr.provider,
        remaining_credits: charged.remaining,
        credit_cost: charged.creditCost,
        credits_reset_at: charged.reset,
      },
    });
  } catch (error) {
    console.error('Vision scan error', {reference, stage, reason: error instanceof Error ? error.name : 'unknown'});
    const messages:Record<string,string> = {
      storage:'The scan image could not be saved. Please contact support with the reference below.',
      database:'Scan history is unavailable. Please contact support with the reference below.',
      ocr:'The text-reading service is unavailable. Please retry or paste the page text below.',
      explanation:'The scan explanation service is unavailable. Please try again.',
      credits:'The scan allowance could not be updated. Please contact support.',
    };
    return NextResponse.json({status:'error',error:messages[stage] || 'The scan request failed. Please retry.',
      code:'SCAN_'+stage.toUpperCase(),reference}, {status:503});
  }
}

export const POST = meteredRoute('vision_scan', post);
