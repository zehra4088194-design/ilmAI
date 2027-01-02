import type { SubscriptionTier } from '@/types';
import sharp from 'sharp';
import { checkProviderDailyLimit } from '@/lib/rate-limit';
import { GatewayError } from '@/lib/ai/gateway';
import type { DocumentOcrResult } from '@/lib/wallet/document-ocr-metering';
import { documentOcrDiagnostic } from './document-ocr-diagnostic';

const GATEWAY_URL = process.env.AI_GATEWAY_URL || 'http://127.0.0.1:8787';
const GATEWAY_SECRET = process.env.AI_GATEWAY_SECRET || '';
const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000';
const OCR_SERVICE_SECRET = process.env.OCR_SERVICE_SECRET || '';
const EASYOCR_API_URL = process.env.EASYOCR_API_URL || 'https://console.easyocr.org/api/ocr';
const GEMINI_SAFE_BYTES = 4 * 1024 * 1024;
const OCRSPACE_FREE_PDF_BYTES = 5 * 1024 * 1024;
let pdfProviderCursor = 0;

export type OcrProvider =
  'self-hosted-tesseract' | 'self-hosted-ocrmypdf' | 'native-pdf' | 'gemini-flash-lite' | 'ocr-space' | 'easyocr';

export interface OcrResult {
  text: string;
  summary?: string;
  provider: OcrProvider;
  fallbackTriggered?: boolean;
  confidence?: number;
  pages?: number;
}

export interface OcrRequest {
  imageBuffer: Buffer;
  mimeType: string;
  userTier: SubscriptionTier;
  mode?: 'printed' | 'handwritten';
  geminiOnly?: boolean;
  includeSummary?: boolean;
  documentType?: string;
  language?: string;
  timeoutMs?: number;
  localPrintedOnly?: boolean;
}

async function optimizeImageForGemini(imageBuffer: Buffer, mimeType: string) {
  const supported = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mimeType.toLowerCase());
  if (imageBuffer.length <= GEMINI_SAFE_BYTES && supported) return { imageBuffer, mimeType };

  try {
    const base = sharp(imageBuffer, { animated: false })
      .rotate()
      .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .grayscale()
      .normalise();

    for (const quality of [84, 74, 64, 54, 44]) {
      const nextBuffer = await base.jpeg({ quality, mozjpeg: true }).toBuffer();
      if (nextBuffer.length <= GEMINI_SAFE_BYTES || quality === 44) {
        return { imageBuffer: nextBuffer, mimeType: 'image/jpeg' };
      }
    }
  } catch (error) {
    console.warn('Gemini OCR image optimization failed, using original image:', error);
  }

  return { imageBuffer, mimeType };
}

async function readJsonResponse(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return res.json();
  return { error: await res.text() };
}

function normalizeLocalProvider(value: unknown): OcrProvider {
  if (value === 'self-hosted-ocrmypdf' || value === 'native-pdf') return value;
  return 'self-hosted-tesseract';
}

function parseKeyList(jsonValue?: string, singleValue?: string) {
  const keys: string[] = [];
  if (jsonValue) {
    try {
      const parsed = JSON.parse(jsonValue);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && item.trim()) keys.push(item.trim());
          else if (item && typeof item === 'object' && typeof item.key === 'string') keys.push(item.key.trim());
        }
      }
    } catch {
      for (const item of jsonValue.split(',')) {
        if (item.trim()) keys.push(item.trim());
      }
    }
  }
  if (singleValue?.trim()) keys.push(singleValue.trim());
  return [...new Set(keys.filter(Boolean))];
}

export async function performSelfHostedOcr({
  fileBuffer,
  mimeType,
  mode = 'printed',
  timeoutMs = 180_000,
  filename,
}: {
  fileBuffer: Buffer;
  mimeType: string;
  mode?: 'printed' | 'handwritten';
  timeoutMs?: number;
  filename?: string;
}): Promise<OcrResult> {
  if (!OCR_SERVICE_SECRET) throw new Error('OCR_SERVICE_SECRET is not configured');

  const form = new FormData();
  const extension = mimeType === 'application/pdf' ? 'pdf' : mimeType.includes('png') ? 'png' : 'jpg';
  form.append('file', new Blob([new Uint8Array(fileBuffer)], { type: mimeType }), filename || `scan.${extension}`);
  form.append('mode', mode);
  form.append('languages', 'eng+urd');

  const res = await fetch(`${OCR_SERVICE_URL}/v1/ocr`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${OCR_SERVICE_SECRET}` },
    body: form,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJsonResponse(res);
  if (!res.ok) throw new Error(data.detail || data.error || `Self-hosted OCR failed (${res.status})`);

  const text = String(data.text || '').trim();
  if (!text) throw new Error('Self-hosted OCR returned empty text');
  return {
    text,
    provider: normalizeLocalProvider(data.providerUsed),
    pages: Number(data.pages) || (mimeType === 'application/pdf' && process.env.WALLET_TOKEN_METERING_ENABLED === 'true' ? 0 : 1),
  };
}

async function performGeminiOcr(
  imageBuffer: Buffer,
  mimeType: string,
  timeoutMs: number,
  options: { includeSummary?: boolean; documentType?: string; language?: string } = {}
): Promise<OcrResult> {
  const budget = await checkProviderDailyLimit('gemini');
  if (!budget.success) throw new Error('The platform daily free Gemini budget has been reached.');

  const optimized = await optimizeImageForGemini(imageBuffer, mimeType);
  const res = await fetch(`${GATEWAY_URL}/document-scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GATEWAY_SECRET}` },
    body: JSON.stringify({
      mode: 'handwritten',
      imageBase64: optimized.imageBuffer.toString('base64'),
      mimeType: optimized.mimeType,
      includeSummary: options.includeSummary === true,
      documentType: options.documentType,
      language: options.language,
      strict_provider: true,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJsonResponse(res);
  if (!res.ok) throw new Error(data.error || `Gemini OCR request failed (${res.status})`);

  const text = String(data.text || '').trim();
  if (!text) throw new Error('Gemini OCR returned empty text');
  const summary = String(data.summary || '').trim();
  if (options.includeSummary && !summary) throw new Error('Gemini OCR returned an empty summary');
  return { text, summary: summary || undefined, provider: 'gemini-flash-lite', pages: 1 };
}

/** Strict metered Scan & Solve route only; no legacy fallback. */
export async function performMeteredDocumentOcr({imageBuffer,documentType,language,includeSummary}:{imageBuffer:Buffer;documentType:'handwritten'|'diagram'|'math';language:'en'|'ur'|'hi';includeSummary:boolean}):Promise<DocumentOcrResult>{
 if(!GATEWAY_SECRET||process.env.GEMINI_DOCUMENT_OCR_ENABLED!=='true'||process.env.GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED!=='true')throw new GatewayError('Document OCR is not enabled',503);
 let image:Buffer;
 try{image=await sharp(imageBuffer,{animated:false,limitInputPixels:40_000_000}).rotate().resize({width:1536,height:1536,fit:'inside',withoutEnlargement:true}).flatten({background:'#fff'}).jpeg({quality:88}).toBuffer();if(image.length>GEMINI_SAFE_BYTES)throw new Error('oversize')}
 catch{throw new GatewayError('Invalid or oversized scan image',400)}
 const budget=await checkProviderDailyLimit('gemini');if(!budget.success)throw new GatewayError('Daily document OCR budget reached',429);
 const response=await fetch(`${GATEWAY_URL}/document-scan-metered`,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:`Bearer ${GATEWAY_SECRET}`},body:JSON.stringify({imageBase64:image.toString('base64'),mimeType:'image/jpeg',includeSummary,documentType,language}),signal:AbortSignal.timeout(120_000)});
 if(!response.ok){
   let details:unknown;
   try{details=await response.json()}catch{/* Unknown private response, never log it. */}
   throw new GatewayError('Document OCR could not be completed',response.status===422?422:response.status===429?429:503,documentOcrDiagnostic(details));
 }
 return await response.json();
}

async function performOcrSpace(imageBuffer: Buffer, mimeType: string, timeoutMs: number): Promise<OcrResult> {
  const budget = await checkProviderDailyLimit('ocrSpace');
  if (!budget.success) throw new Error('The platform daily OCR.space budget has been reached.');

  const optimized =
    mimeType === 'application/pdf' ? { imageBuffer, mimeType } : await optimizeImageForGemini(imageBuffer, mimeType);
  const res = await fetch(`${GATEWAY_URL}/ocr-space`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GATEWAY_SECRET}` },
    body: JSON.stringify({
      imageBase64: optimized.imageBuffer.toString('base64'),
      mimeType: optimized.mimeType,
      language: 'eng',
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJsonResponse(res);
  if (!res.ok) throw new Error(data.error || `OCR.space request failed (${res.status})`);

  const text = String(data.text || '').trim();
  if (!text) throw new Error('OCR.space returned empty text');
  return { text, provider: 'ocr-space', pages: Number(data.pages) || (mimeType === 'application/pdf' && process.env.WALLET_TOKEN_METERING_ENABLED === 'true' ? 0 : 1) };
}

async function performEasyOcr(imageBuffer: Buffer, mimeType: string, timeoutMs: number): Promise<OcrResult> {
  const keys = parseKeyList(process.env.EASYOCR_API_KEYS_JSON, process.env.EASYOCR_API_KEY);
  if (!keys.length) throw new Error('EasyOCR API key is not configured');

  const optimized =
    mimeType === 'application/pdf' ? { imageBuffer, mimeType } : await optimizeImageForGemini(imageBuffer, mimeType);
  let lastError: unknown;
  for (const key of keys) {
    try {
      const form = new FormData();
      const extension =
        optimized.mimeType === 'application/pdf' ? 'pdf' : optimized.mimeType.includes('png') ? 'png' : 'jpg';
      form.append(
        'file',
        new Blob([new Uint8Array(optimized.imageBuffer)], { type: optimized.mimeType }),
        `scan.${extension}`
      );
      form.append('language', 'eng');

      const res = await fetch(EASYOCR_API_URL, {
        method: 'POST',
        headers: { 'X-Access-Key': key },
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || data.message || `EasyOCR request failed (${res.status})`);

      const text = String(data.text || data.result || data.data?.text || data.ParsedText || '').trim();
      if (!text) throw new Error('EasyOCR returned empty text');
      return {
        text,
        provider: 'easyocr',
        pages: Number(data.pages) || Number(data.pageCount) || 1,
        confidence: Number(data.confidence) || undefined,
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('EasyOCR failed on all configured keys');
}

async function performOcrRaw({
  imageBuffer,
  mimeType,
  mode: requestedMode,
  geminiOnly = false,
  includeSummary = false,
  documentType,
  language,
  timeoutMs = 60_000,
}: OcrRequest): Promise<OcrResult> {
  const mode = requestedMode || 'printed';
  const geminiAttempt = () =>
    performGeminiOcr(imageBuffer, mimeType, timeoutMs, { includeSummary, documentType, language });
  const attempts = geminiOnly
    ? [geminiAttempt]
    : [
        () => performSelfHostedOcr({ fileBuffer: imageBuffer, mimeType, mode, timeoutMs }),
        () => performEasyOcr(imageBuffer, mimeType, timeoutMs),
        () => performOcrSpace(imageBuffer, mimeType, timeoutMs),
      ];
  let lastError: unknown;

  for (let index = 0; index < attempts.length; index++) {
    const attempt = attempts[index];
    if (!attempt) continue;
    try {
      const result = await attempt();
      return { ...result, fallbackTriggered: index > 0 };
    } catch (error) {
      lastError = error;
    }
  }

  console.error('OCR failed on all configured providers:', lastError);
  throw lastError instanceof Error ? lastError : new Error('OCR failed on all providers');
}

/**
 * PDFs can be processed by the private OCRmyPDF service or OCR.space. The
 * first provider alternates for each request, while the other remains a
 * fallback. EasyOCR and Gemini Vision only accept images, so they are not
 * sent PDF files they cannot process.
 */
async function performPdfOcrRaw({
  fileBuffer,
  mimeType,
  filename,
  timeoutMs = 180_000,
}: {
  fileBuffer: Buffer;
  mimeType: string;
  filename?: string;
  timeoutMs?: number;
}): Promise<OcrResult> {
  const attempts: Array<() => Promise<OcrResult>> = [
    () => performSelfHostedOcr({ fileBuffer, mimeType, filename, timeoutMs }),
  ];

  // OCR.space's free PDF endpoint has a smaller file allowance. Larger PDFs
  // remain on the private service instead of failing before OCR starts.
  if (fileBuffer.length <= OCRSPACE_FREE_PDF_BYTES) {
    attempts.push(() => performOcrSpace(fileBuffer, mimeType, timeoutMs));
  }

  const start = pdfProviderCursor % attempts.length;
  pdfProviderCursor = (start + 1) % attempts.length;
  let lastError: unknown;

  for (let offset = 0; offset < attempts.length; offset++) {
    const attempt = attempts[(start + offset) % attempts.length];
    if (!attempt) continue;
    try {
      const result = await attempt();
      return { ...result, fallbackTriggered: offset > 0 };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('PDF OCR failed on all configured providers');
}

export async function performOcr(request: OcrRequest): Promise<OcrResult> {
  if (process.env.WALLET_TOKEN_METERING_ENABLED !== 'true') return performOcrRaw(request);
  const { meteredUnits } = await import('@/lib/wallet/text-metering');
  if (request.localPrintedOnly) {
    if (request.mode !== 'printed' || request.geminiOnly) throw new Error('Local printed OCR cannot process this scan mode');
    return meteredUnits('ocrPage', 1, () => performSelfHostedOcr({fileBuffer:request.imageBuffer,mimeType:request.mimeType,mode:'printed',timeoutMs:request.timeoutMs}), result => ({units:result.pages ?? 1,provider:result.provider,model:result.provider}), true);
  }
  return meteredUnits('ocrPage', 1, () => performOcrRaw(request), result => ({units: result.pages ?? 1, provider: result.provider, model: result.provider}));
}
export async function performPdfOcr(request: Parameters<typeof performPdfOcrRaw>[0]): Promise<OcrResult> {
  if (process.env.WALLET_TOKEN_METERING_ENABLED !== 'true') return performPdfOcrRaw(request);
  const { meteredUnits } = await import('@/lib/wallet/text-metering');
  return meteredUnits('ocrPage', 30, () => performPdfOcrRaw(request), result => ({units: result.pages ?? 0, provider: result.provider, model: result.provider}));
}
export function validateOcrFile(mimeType: string, sizeBytes: number): { valid: boolean; error?: string } {
  const maxSize = 12 * 1024 * 1024;
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(mimeType.toLowerCase())) {
    return { valid: false, error: 'Upload a JPG, PNG, or WebP image.' };
  }
  if (sizeBytes > maxSize) return { valid: false, error: 'The image must be smaller than 12 MB.' };
  return { valid: true };
}
