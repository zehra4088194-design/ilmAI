import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { gatewayChat, MARKDOWN_ANSWER_FORMAT_INSTRUCTION } from '@/lib/ai/gateway';
import { performOcr, validateOcrFile } from '@/lib/ocr';
import { createClient } from '@/lib/supabase/server';
import { resolveAiRoutingProvider } from '@/lib/platform-settings/server';
import { checkOcrCredits, consumeOcrCredits, getConfiguredLimitExceededMessage } from '@/lib/rate-limit';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

const SCAN_TYPES = ['textbook_page', 'handwritten', 'diagram', 'math', 'chemistry', 'biology'] as const;
const LANGUAGES = ['en', 'ur', 'hi'] as const;

function isScanType(value: FormDataEntryValue | null): value is (typeof SCAN_TYPES)[number] {
  return typeof value === 'string' && SCAN_TYPES.includes(value as (typeof SCAN_TYPES)[number]);
}

function isLanguage(value: FormDataEntryValue | null): value is (typeof LANGUAGES)[number] {
  return typeof value === 'string' && LANGUAGES.includes(value as (typeof LANGUAGES)[number]);
}

async function post(req: NextRequest) {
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
    const file = formData.get('file') as File | null;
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

    if (!file) return NextResponse.json({ status: 'error', error: 'An image is required' }, { status: 400 });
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

    const scanId = crypto.randomUUID();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const storagePath = `${user.id}/${scanId}.${ext}`;
    const imageBuffer = Buffer.from(await file.arrayBuffer());

    const upload = await supabase.storage.from('vision-scans').upload(storagePath, imageBuffer, {
      contentType: file.type,
      upsert: false,
    });
    if (upload.error) throw upload.error;

    await db.from('vision_scans').insert({
      id: scanId,
      student_id: user.id,
      scan_type: scanType,
      image_url: storagePath,
      language,
      chapter_id: chapterId,
    });

    const ocr = await performOcr({
      imageBuffer,
      mimeType: file.type,
      userTier: tier,
      mode,
      geminiOnly: isGeminiDocumentScan,
      includeSummary: isGeminiDocumentScan,
      documentType: scanType,
      language,
    });

    // The raw scan (image -> text) stays on Gemini vision — it is the only vision-capable
    // provider wired into this stack. Only the text explanation step below (extracted text ->
    // student-friendly walkthrough) is admin-configurable, matching the "Vision/OCR" dropdown
    // in /admin, which previously had no effect on this route at all.
    const explanationProvider = await resolveAiRoutingProvider('visionOcr');
    const result = isGeminiDocumentScan
      ? { text: ocr.summary || 'No summary could be generated.' }
      : await gatewayChat({
          provider: explanationProvider,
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
              content: `Document type: ${scanType}\nExtracted text:\n${ocr.text || '[No clear text extracted]'}\n\nGive a student-friendly explanation, identify formulas or diagrams when relevant, and clearly note any uncertain text.`,
            },
          ],
          maxTokens: 2200,
          temperature: 0.35,
        });

    await db.from('vision_scans').update({ ocr_text: ocr.text, ai_explanation: result.text }).eq('id', scanId);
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
        ai_explanation: result.text,
        ocr_provider: ocr.provider,
        remaining_credits: charged.remaining,
        credit_cost: charged.creditCost,
        credits_reset_at: charged.reset,
      },
    });
  } catch (error) {
    console.error('Vision scan error:', error);
    return NextResponse.json({ status: 'error', error: 'The vision scan could not be processed.' }, { status: 500 });
  }
}

export const POST = meteredRoute('vision_scan', post);
