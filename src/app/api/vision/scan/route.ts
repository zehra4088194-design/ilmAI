import { meteredRoute } from '@/lib/wallet/metering-context';
import { assertUnitMeteringReady } from '@/lib/wallet/text-metering';
import { NextRequest, NextResponse } from 'next/server';
import { gatewayChat, MARKDOWN_ANSWER_FORMAT_INSTRUCTION } from '@/lib/ai/gateway';
import { performOcr, performMeteredDocumentOcr, validateOcrFile } from '@/lib/ocr';
import { createClient } from '@/lib/supabase/server';
import { resolveAiRoutingProvider } from '@/lib/platform-settings/server';
import { checkOcrCredits, consumeOcrCredits, getConfiguredLimitExceededMessage } from '@/lib/rate-limit';
import { prepareDocumentOcr, meteredDocumentOcr } from '@/lib/wallet/document-ocr-metering';
import type { SubscriptionTier } from '@/types';
import { documentOcrDiagnostic } from '@/lib/ocr/document-ocr-diagnostic';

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

    const isVisualDocumentScan = scanType === 'handwritten' || scanType === 'diagram' || scanType === 'math';
    const mode = isVisualDocumentScan ? 'handwritten' : 'printed';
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

    if (isVisualDocumentScan) {
      if (file.size>4*1024*1024) return NextResponse.json({status:'error',error:'Visual scan images must be 4 MB or smaller.'},{status:400});
      if (process.env.GEMINI_DOCUMENT_OCR_ENABLED!=='true'||process.env.GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED!=='true') return NextResponse.json({status:'error',error:'Handwritten, diagram and math OCR is not enabled.',code:'SCAN_DOCUMENT_BILLING',reference},{status:503});
      if (!String(process.env.GEMINI_DOCUMENT_OCR_ALLOWED_SCANS||'').split(',').map(v=>v.trim()).includes(scanType+':'+language)) return NextResponse.json({status:'error',error:'Gemini OCR is not configured for this scan type and language.',code:'SCAN_DOCUMENT_UNSUPPORTED',reference},{status:503});
      if(formData.get('cloud_ocr_consent')!=='true')return NextResponse.json({status:'error',error:'Confirm that you want to send the educational image to Gemini. Do not send personal information.',code:'SCAN_CONSENT',reference},{status:400});
      // Separate tariff; never use shared unitRates, legacy handwritten allowances,
      // or printed OCR for visual math/handwriting. No failed image is saved.
      stage = 'billing';
      try { await prepareDocumentOcr(user.id); } catch (error) {
        const status = (error as {status?:number})?.status === 402 ? 402 : 503;
        return NextResponse.json({status:'error',error:status===402?'Not enough available AI credits for the document scan reservation. Only verified actual usage is charged.':'Handwritten, diagram and math OCR is not enabled.',code:'SCAN_DOCUMENT_BILLING',reference},{status});
      }
      const imageBuffer = Buffer.from(await file.arrayBuffer());
      let completed;
      try {
        completed = await meteredDocumentOcr(user.id,()=>performMeteredDocumentOcr({
          imageBuffer,documentType:scanType,language,includeSummary:!extractOnly,
        }));
      } catch (error) {
        const code = (error as {status?:number})?.status;
        const status = code===422?422:code===429?429:code===402?402:code===400?400:503;
        const diagnostic=documentOcrDiagnostic((error as {details?:unknown})?.details);
        console.warn('Document OCR failed',{reference,status,...diagnostic});
        const outputLimit=status===503&&diagnostic.reason==='OUTPUT_LIMIT';
        return NextResponse.json({status:'error',code:outputLimit?'SCAN_DOCUMENT_OUTPUT_LIMIT':'SCAN_DOCUMENT_OCR',reference,error: outputLimit?'The scan exceeded the model response limit. Try a smaller section of the page.':status===422?'Unable to read this page clearly. Retake the photo or type the text.':status===429?'The daily document scan budget is exhausted.':status===402?'Not enough available AI credits.':'Document OCR could not be completed. Please try again later.'},{status});
      }
      const {result,creditCost} = completed;
      const explanation = extractOnly?'':result.summary||'';
      // The wallet has settled and the readable output exists. History failure
      // must not turn a charged successful scan into an error that invites retries.
      const scanId = crypto.randomUUID();
      const storagePath = `${user.id}/${scanId}.${file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`;
      let historyAvailable = false;
      try {
        const upload = await supabase.storage.from('vision-scans').upload(storagePath,imageBuffer,{contentType:file.type,upsert:false});
        if (!upload.error) {
          const inserted = await db.from('vision_scans').insert({id:scanId,student_id:user.id,scan_type:scanType,image_url:storagePath,language,chapter_id:chapterId,ocr_text:result.text,ai_explanation:explanation});
          historyAvailable = !inserted.error;
        }
      } catch { /* Return the paid result, even if history is inaccessible. */ }
      const balance = await consumeOcrCredits(user.id,tier,'handwritten').catch(()=>undefined);
      return NextResponse.json({status:'success',data:{
        id:historyAvailable?scanId:null,history_available:historyAvailable,scan_type:scanType,language,
        ocr_text:result.text,summary:result.summary,ai_explanation:explanation,explanation_status:extractOnly?'not_requested':explanation.trim()?'complete':'unavailable',
        ocr_provider:'gemini-flash-lite',remaining_credits:balance?.remaining,credit_cost:creditCost,credits_reset_at:balance?.reset,
      }});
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
      geminiOnly: false,
      includeSummary: false,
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
      if (localPrintedOnly && /\b(?:national identity card|computerized national identity card|cnic number|passport number)\b/i.test(ocr.text)) {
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
