import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { syllabusRequiredMessage } from '@/lib/syllabus/policy';
import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { gatewayChat } from '@/lib/ai/gateway';
import { resolveAiRoutingProvider } from '@/lib/platform-settings/server';
import { checkAiMessageLimit, consumeAiCredits } from '@/lib/rate-limit';
import { parseAiJson } from '@/lib/utils/json-extract';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 30;

export interface GuessPaperResult {
  hotTopics: string[];
  mcqs: { q: string; opts: string[]; likelihood: 'high' | 'medium' }[];
  shortQuestions: { q: string; marks: number; likelihood: 'high' | 'medium' }[];
  longQuestions: { q: string; marks: number; likelihood: 'high' | 'medium' }[];
  examTips: string[];
  disclaimer: string;
}

// Best-effort history save into public.guess_papers. Never blocks/fails generation
// (mirrors savePresentationHistory in /api/presentation/generate).
async function saveGuessPaperHistory(userId: string, title: string, result: GuessPaperResult) {
  const admin = createServiceClient() as any;
  const { error } = await admin.from('guess_papers').insert({
    user_id: userId,
    title,
    result_json: result,
  });
  if (error) throw error;
}

async function post(req: NextRequest) {
  if (!(await legacyQuestionAccessAllowed())) return NextResponse.json({error:syllabusRequiredMessage},{status:409});
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Login required' }, { status: 401 });

    const { data: profile } = await supabase.from('profiles').select('subscription_tier').eq('id', user.id).single();
    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';

    const limitCheck = await checkAiMessageLimit(user.id, tier, 'guess_paper');
    if (!limitCheck.success) {
      return NextResponse.json(
        { status: 'error', error: 'The daily AI limit has been reached. Try again tomorrow or upgrade to Pro.' },
        { status: 429 }
      );
    }

    const {
      subjectId,
      chapterIds = [],
      board = 'FBISE',
      gradeLevel = 'GRADE_10',
    } = await req.json();
    if (!subjectId) return NextResponse.json({ status: 'error', error: 'A subject is required' }, { status: 400 });

    // Get chapter names for context
    let chapterContext = 'All chapters';
    if (chapterIds.length > 0) {
      const { data: chapters } = await supabase.from('chapters').select('name').in('id', chapterIds).limit(10);
      chapterContext = chapters?.map((c) => c.name).join(', ') || 'Selected chapters';
    }
    const { data: subject } = await supabase.from('subjects').select('name').eq('id', subjectId).single();
    const subjectName = subject?.name || 'Subject';

    const prompt = `You are an expert Pakistani board exam analyst. Based on historical patterns and curriculum importance, generate a realistic guess paper for:
Subject: ${subjectName}
Board: ${board}
Grade: ${gradeLevel}
Chapters/Topics: ${chapterContext}

Return ONLY valid JSON, no markdown, no extra text:
{
  "hotTopics": ["topic likely to appear (5-6 items)"],
  "mcqs": [{"q":"question text","opts":["A","B","C","D"],"likelihood":"high"}],
  "shortQuestions": [{"q":"question","marks":2,"likelihood":"high"}],
  "longQuestions": [{"q":"question","marks":5,"likelihood":"high"}],
  "examTips": ["board-specific tip (3-4 items)"],
  "disclaimer": "These are AI-generated predictions; the actual paper may differ."
}
Include: 8 MCQs, 5 short questions, 3 long questions. Mark each as high or medium likelihood.`;

    // Provider is resolved from /admin, never trusted from the client — the request body could
    // previously ask for any provider/tier (e.g. Claude/GPT) with zero server-side check.
    const guessPaperProvider = await resolveAiRoutingProvider('studyTools');
    const result = await gatewayChat({
      provider: guessPaperProvider,
      strictProvider: true,
      routingPolicy: 'text',
      tier: 'mini',
      messages: [
        {
          role: 'system',
          content: 'You are an expert Pakistani board exam question predictor. Return only valid JSON.',
        },
        { role: 'user', content: prompt },
      ],
      maxTokens: 2048,
      temperature: 0.4,
    });

    const parsed = parseAiJson<GuessPaperResult>(result.text, {
      hotTopics: [],
      mcqs: [],
      shortQuestions: [],
      longQuestions: [],
      examTips: [],
      disclaimer: 'These are AI-generated predictions; the actual paper may differ.',
    });

    await consumeAiCredits(user.id, tier, 'guess_paper');
    const title = `${subjectName} — ${board} — ${gradeLevel.replace('GRADE_', 'Grade ')}`;
    await saveGuessPaperHistory(user.id, title, parsed).catch((error) =>
      console.error('Guess paper history could not be saved (non-fatal):', error)
    );
    return NextResponse.json({ status: 'success', data: parsed, providerUsed: result.providerUsed });
  } catch (error) {
    console.error('Guess paper error:', error);
    return NextResponse.json(
      { status: 'error', error: 'The guess paper could not be generated. Please try again.' },
      { status: 500 }
    );
  }
}

export const POST = meteredRoute('ai_guess-paper', post);
