import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { checkOcrCredits, consumeOcrCredits } from '@/lib/rate-limit';
import { performPdfOcr } from '@/lib/ocr';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 180;

function isPdfFile(file: File) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

async function post(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ status: 'error', error: 'Authentication is required' }, { status: 401 });
    }

    const { data: profile } = await supabase.from('profiles').select('subscription_tier').eq('id', user.id).single();
    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) return NextResponse.json({ status: 'error', error: 'A PDF file is required' }, { status: 400 });
    if (!isPdfFile(file)) {
      return NextResponse.json({ status: 'error', error: 'Upload a PDF file.' }, { status: 400 });
    }
    if (file.size > 25 * 1024 * 1024) {
      return NextResponse.json(
        { status: 'error', error: 'The PDF must be smaller than 25 MB and contain no more than 30 pages.' },
        { status: 400 }
      );
    }

    const limitCheck = await checkOcrCredits(user.id, tier, 'printed');
    if (!limitCheck.success) {
      return NextResponse.json(
        {
          status: 'error',
          error: 'Not enough credits for this PDF scan.',
        },
        { status: 429 }
      );
    }

    const pdfBuffer = Buffer.from(await file.arrayBuffer());
    const result = await performPdfOcr({
      fileBuffer: pdfBuffer,
      mimeType: 'application/pdf',
      filename: file.name,
      timeoutMs: 180_000,
    });
    const charged = await consumeOcrCredits(user.id, tier, 'printed');

    return NextResponse.json({
      status: 'success',
      source: `${result.provider}-pdf`,
      text: result.text,
      data: {
        text: result.text,
        pages: [{ page: 1, text: result.text, source: `${result.provider}-pdf` }],
        pageCount: result.pages || 1,
        usedOcr: result.provider !== 'native-pdf',
        provider: result.provider,
        fallbackTriggered: result.fallbackTriggered || false,
        remaining: charged.remaining,
        reset: charged.reset,
      },
    });
  } catch (error) {
    console.error('PDF extract error:', error);
    const message = error instanceof Error ? error.message : '';
    return NextResponse.json(
      {
        status: 'error',
        error: message.includes('pages')
          ? message
          : 'The PDF could not be extracted. Try again with a clear, supported PDF.',
      },
      { status: 500 }
    );
  }
}

export const POST = meteredRoute('pdf-extract', post);
