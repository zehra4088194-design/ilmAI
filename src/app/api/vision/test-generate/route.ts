import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { syllabusRequiredMessage } from '@/lib/syllabus/policy';
import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { GatewayError, gatewayChat } from '@/lib/ai/gateway';
import { checkAiMessageLimit, consumeAiCredits } from '@/lib/rate-limit';
import { parseScannedTestPaper } from '@/lib/ai/scanned-test-paper';
import { verifiedSourceInstruction } from '@/lib/resources/evidence';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { getAdminAiProvider } from '@/lib/platform-settings/shared';
import type { AiProviderId } from '@/lib/ai/gateway';
import type { FullTestPaper } from '@/app/api/ai/full-test/route';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

const MAX_SOURCE_CHARS = 24000;
// Two gateway calls is the ceiling: each one runs close to a minute, so a third would push the
// request past maxDuration and lose the whole paper instead of part of it.
const MAX_CHUNKS = 2;

function count(value: unknown, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(Math.max(Math.floor(parsed), 0), max) : fallback;
}

// Fills each chunk with whole pages rather than cutting mid-page, so no question is ever built
// from half a sentence. Pages that do not fit in the budget are reported back, never dropped in
// silence.
function buildChunks(pages: string[]) {
  const budget = MAX_SOURCE_CHARS * MAX_CHUNKS;
  const included: string[] = [];
  let skipped = 0;
  let used = 0;
  for (const page of pages) {
    if (used + page.length > budget) {
      skipped += 1;
      continue;
    }
    used += page.length;
    included.push(page);
  }
  const chunks: string[] = [];
  for (const page of included) {
    const last = chunks[chunks.length - 1];
    if (last !== undefined && last.length + page.length + 2 <= MAX_SOURCE_CHARS) {
      chunks[chunks.length - 1] = `${last}\n\n${page}`;
    } else if (chunks.length < MAX_CHUNKS) {
      chunks.push(page.slice(0, MAX_SOURCE_CHARS));
    }
  }
  return { chunks, skipped };
}

// Splits the requested question counts across chunks in proportion to their length, so a paper
// built from two halves of a chapter draws questions from both rather than front-loading one.
function spread(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const shares = weights.map((weight) => Math.floor((total * weight) / sum));
  let remainder = total - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; i < shares.length && remainder > 0; i += 1) {
    shares[i] += 1;
    remainder -= 1;
  }
  return shares;
}

/**
 * "Scan pages, get a test from them": every photographed page gets its own /api/vision/scan call
 * and lands in vision_scans. This route gathers those saved pages by id when the student asks for a
 * test and builds one AI-graded FullTestPaper from all of them — same shape and quality bar as the
 * resource-test generator, gated on the shared AI credit pool. `text` is still accepted for callers
 * that hold the page text themselves.
 */
async function post(req: NextRequest) {
  if (!(await legacyQuestionAccessAllowed())) return NextResponse.json({error:syllabusRequiredMessage},{status:409});
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Login required.' }, { status: 401 });

    const { data: profile } = await supabase.from('profiles').select('subscription_tier').eq('id', user.id).single();
    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';

    const body = await req.json();
    const scanIds = (Array.isArray(body.scanIds) ? body.scanIds : [])
      .map((id: unknown) => String(id))
      .filter((id: string) => /^[0-9a-f-]{36}$/i.test(id))
      .slice(0, 50);
    // Aggregation happens here, at test-creation time. Each page was scanned and stored on its
    // own request, so only their saved text is gathered now — the scans are never bundled into a
    // single upload call. RLS already limits this to the caller's rows; the student_id filter is
    // kept so the intent is legible without reading the policy.
    let pages: string[];
    if (scanIds.length) {
      const { data: scans, error: scanError } = await supabase
        .from('vision_scans')
        .select('id, ocr_text, created_at')
        .in('id', scanIds)
        .eq('student_id', user.id)
        .order('created_at', { ascending: true });
      if (scanError) {
        return NextResponse.json({ status: 'error', error: 'The scanned pages could not be read.' }, { status: 500 });
      }
      pages = (scans || [])
        .map((scan: { ocr_text: string | null }) => String(scan.ocr_text || '').trim())
        .filter(Boolean);
      if (!pages.length) {
        return NextResponse.json(
          { status: 'error', error: 'Those scans hold no readable text. Scan the pages again.' },
          { status: 400 }
        );
      }
    } else {
      pages = String(body.text || '')
        .split(/\n{2,}/)
        .map((page: string) => page.trim())
        .filter(Boolean);
    }
    if (pages.join('').length < 40) {
      return NextResponse.json(
        { status: 'error', error: 'The scanned text is too short to build a test from. Scan a fuller page.' },
        { status: 400 }
      );
    }
    const title = String(body.title || 'Scanned Page Test')
      .trim()
      .slice(0, 120);
    const requestedMcq = count(body.mcqCount, 8, 30);
    const requestedShort = count(body.shortCount, 4, 15);
    const requestedLong = count(body.longCount, 2, 8);
    if (requestedMcq + requestedShort + requestedLong === 0) {
      return NextResponse.json({ status: 'error', error: 'Select at least one question.' }, { status: 400 });
    }

    const limit = await checkAiMessageLimit(user.id, tier, 'vision_test_generate');
    if (!limit.success) {
      return NextResponse.json(
        { status: 'error', error: 'The shared AI credit balance has been used for today.' },
        { status: 429 }
      );
    }

    const { chunks, skipped } = buildChunks(pages);
    if (!chunks.length) chunks.push(pages[0].slice(0, MAX_SOURCE_CHARS));
    const weights = chunks.map((chunk) => chunk.length);
    const mcqShares = spread(requestedMcq, weights);
    const shortShares = spread(requestedShort, weights);
    const longShares = spread(requestedLong, weights);
    const generated: FullTestPaper[] = [];
    const platformSettings = await getPlatformSettings();
    const adminProvider = getAdminAiProvider(platformSettings, 'resourceTest');
    const providerToUse: AiProviderId = adminProvider === 'local' ? 'groq' : adminProvider;

    for (const [index, sourceText] of chunks.entries()) {
      const mcqCount = mcqShares[index];
      const shortCount = shortShares[index];
      const longCount = longShares[index];
      const result = await gatewayChat({
        provider: providerToUse,
        tier: 'mini',
        maxTokens: 8192,
        temperature: 0.25,
        strictProvider: true,
        routingPolicy: 'text',
        // Match the grader's input contract before the gateway settles credits.
        validateResponse: text => parseScannedTestPaper(text) !== null,
        messages: [
          {
            role: 'system',
            content: `You are an expert exam setter. ${verifiedSourceInstruction()} Return valid JSON only, with no markdown fences.`,
          },
          {
            role: 'user',
            content: `Create a high-quality test strictly from the facts and concepts in this scanned page's text.\nExact counts: ${mcqCount} MCQs, ${shortCount} short questions, ${longCount} long questions.\n\nMCQ QUALITY RULES:\n- Every question must be self-contained and directly test a named concept, fact, definition, formula, application, comparison, or worked example.\n- Never write meta questions such as "According to the text/scan/page...", "Which option is supported by the text?", or "What does the scanned material say?"\n- Never mention the scan, photo, page, source, or upload in any question or option.\n- Use four distinct, plausible subject-specific options with exactly one correct answer.\n- Avoid "all of the above", "none of the above", placeholder options, and repeated questions.\n- Explanations must state the relevant concept and why the answer is correct.\n- If the material cannot support the requested count without repetition or invention, return fewer questions rather than filler.\n\nWritten questions need marks and source-grounded key points.\n\nReturn exactly:\n{"title":"...","totalMarks":number,"timeAllowed":number,"mcqs":[{"q":"...","opts":["A","B","C","D"],"correct":0,"exp":"..."}],"shortQs":[{"q":"...","marks":3,"keyPoints":["..."]}],"longQs":[{"q":"...","marks":8,"keyPoints":["..."],"guide":"..."}]}\n\nSCANNED TEXT:\n${sourceText}`,
          },
        ],
      });

      const valid = parseScannedTestPaper(result.text);
      if (!valid) throw new GatewayError('The scan did not produce a complete, gradable test.', 502);
      generated.push(valid);
    }

    const mcqs: FullTestPaper['mcqs'] = [];
    const shortQs: FullTestPaper['shortQs'] = [];
    const longQs: FullTestPaper['longQs'] = [];
    const seen = new Set<string>();
    for (const paper of generated) {
      for (const mcq of paper.mcqs || []) {
        const key = String(mcq.q || '')
          .trim()
          .toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        mcqs.push(mcq);
      }
      for (const question of paper.shortQs || []) shortQs.push(question);
      for (const question of paper.longQs || []) longQs.push(question);
    }
    const includedMcqs = mcqs.slice(0, requestedMcq);
    const includedShort = shortQs.slice(0, requestedShort);
    const includedLong = longQs.slice(0, requestedLong);
    const paper: FullTestPaper = {
      title,
      totalMarks: includedMcqs.length + [...includedShort, ...includedLong].reduce((sum, question) => sum + question.marks, 0),
      timeAllowed: Math.max(15, includedMcqs.length + includedShort.length * 5 + includedLong.length * 12),
      mcqs: includedMcqs,
      shortQs: includedShort,
      longQs: includedLong,
    };

    if (!paper.mcqs.length && !paper.shortQs.length && !paper.longQs.length) {
      return NextResponse.json(
        { status: 'error', error: 'No usable questions could be built from this scan. Try a clearer or fuller page.' },
        { status: 409 }
      );
    }
    await consumeAiCredits(user.id, tier, 'vision_test_generate');

    return NextResponse.json({
      status: 'success',
      data: { paper, skippedPages: skipped, scannedPages: pages.length },
    });
  } catch (error) {
    console.error('Vision test generation failed:', error instanceof GatewayError ? error.status : error instanceof Error ? error.name : 'unknown');
    if (error instanceof GatewayError) {
      if (error.status === 402) return NextResponse.json({ status: 'error', error: 'Not enough available AI credits to build this test.' }, { status: 402 });
      if (error.status === 429) return NextResponse.json({ status: 'error', error: 'Test generation providers are busy. Please try again later.' }, { status: 429 });
      if (error.status === 502) return NextResponse.json({ status: 'error', error: 'A complete, gradable test could not be built from this scan. Try a clearer page or fewer questions.' }, { status: 502 });
    }
    return NextResponse.json(
      { status: 'error', error: 'The test could not be generated. Please try again.' },
      { status: 503 }
    );
  }
}

export const POST = meteredRoute('vision_test-generate', post);
