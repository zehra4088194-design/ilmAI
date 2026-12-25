import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { syllabusRequiredMessage } from '@/lib/syllabus/policy';
import { withWalletActor } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { gatewayChat } from '@/lib/ai/gateway';
import { resolveAiRoutingProvider } from '@/lib/platform-settings/server';
import { checkAiMessageLimit, consumeAiCredits, checkQuizLimit } from '@/lib/rate-limit';
import { parseAiJson } from '@/lib/utils/json-extract';
import { generateSourceFullTest, schoolGrade, validateFullTestCounts } from '@/lib/tests/source-full-test';
import { StudentChapterScopeError } from '@/lib/tests/student-chapter-scope';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export interface FullTestPaper {
  title: string;
  totalMarks: number | null;
  timeAllowed: number;
  mcqs: { q: string; opts: string[]; correct: number; exp: string }[];
  shortQs: { q: string; marks: number; keyPoints: string[]; modelAnswer?: string }[];
  longQs: { q: string; marks: number; keyPoints: string[]; guide?: string; modelAnswer?: string; chapterQuestionType?:string }[];
}

// Best-effort history save into public.full_tests. Never blocks/fails generation
// (mirrors savePresentationHistory in /api/presentation/generate).
async function saveFullTestHistory(userId: string, title: string, paper: FullTestPaper) {
  const admin = createServiceClient() as any;
  const { error } = await admin.from('full_tests').insert({
    user_id: userId,
    title,
    paper_json: paper,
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

    const { data: profile, error: profileError } = await supabase.from('profiles').select('subscription_tier,board,grade_level').eq('id', user.id).single();
    if (profileError || !profile) return NextResponse.json({ status: 'error', error: 'Unable to load your test profile. Please try again.' }, { status: 503 });
    if (!profile.grade_level || !profile.board) return NextResponse.json({ status: 'error', error: 'Select your class and board in Profile Settings first.' }, { status: 400 });
    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ status: 'error', error: 'Invalid test request.' }, { status: 400 });
    if (schoolGrade(profile.grade_level)) {
      const { subjectId, chapterId } = body;
      if (typeof subjectId !== 'string' || !subjectId.trim() || (chapterId != null && typeof chapterId !== 'string')) return NextResponse.json({ status: 'error', error: 'Select a subject and current chapter (or full book).' }, { status: 400 });
      const counts = validateFullTestCounts(body);
      const paper = await generateSourceFullTest(subjectId, chapterId || null, profile, counts);
      if (!(await checkQuizLimit(user.id, tier)).success) return NextResponse.json({ status: 'error', error: 'Your daily test limit has been reached. Try again after reset.' }, { status: 429 });
      await saveFullTestHistory(user.id, paper.title, paper).catch(error => console.error('Source full test history could not be saved (non-fatal):', error));
      return NextResponse.json({ status: 'success', data: paper, providerUsed: 'verified-question-bank' });
    }

    // Non-school profiles retain their previous AI-generated test path.
    return await withWalletActor(user.id, 'ai_full-test', async () => {
    const limitCheck = await checkAiMessageLimit(user.id, tier, 'full_test');
    if (!limitCheck.success)
      return NextResponse.json({ status: 'error', error: 'The daily AI limit has been reached.' }, { status: 429 });

    const {
      subjectName,
      chapterName,
      className,
      boardName,
      mcqCount = 15,
      shortCount = 6,
      longCount = 3,
    } = body;

    const BOARD_PATTERNS: Record<string, { totalMarks: number; time: number }> = {
      '9': { totalMarks: 75, time: 180 },
      '10': { totalMarks: 75, time: 180 },
      '11': { totalMarks: 100, time: 195 },
      '12': { totalMarks: 100, time: 195 },
    };
    const classNum = className?.replace(/\D/g, '') || '10';
    const pattern = BOARD_PATTERNS[classNum] || BOARD_PATTERNS['10']!;

    const prompt = `Generate a complete exam paper for Pakistan board exam:
Subject: ${subjectName}
Class: ${className}
Board: ${boardName}
Chapter/Topics: ${chapterName}

EXACT count required:
- ${mcqCount} MCQs (each has 4 options, 1 correct)
- ${shortCount} Short Questions (2-5 marks each)
- ${longCount} Long Questions (5-10 marks each)

Return ONLY valid JSON, no markdown, no extra text:
{
  "title":"${subjectName} — ${className} — ${boardName}",
  "totalMarks":${pattern.totalMarks},
  "timeAllowed":${pattern.time},
  "mcqs":[{"q":"question text","opts":["Option A","Option B","Option C","Option D"],"correct":0,"exp":"why correct"}],
  "shortQs":[{"q":"question","marks":3,"keyPoints":["key point 1","key point 2","key point 3"]}],
  "longQs":[{"q":"question","marks":8,"keyPoints":["point 1","point 2","point 3","point 4","point 5"],"guide":"~200 words expected"}]
}`;

    // Provider is resolved from /admin, never trusted from the client — the request body could
    // previously ask for any provider/tier (e.g. Claude/GPT pro) with zero server-side check.
    const testProvider = await resolveAiRoutingProvider('studyTools');
    const result = await gatewayChat({
      provider: testProvider,
      strictProvider: true,
      routingPolicy: 'text',
      tier: 'medium',
      messages: [
        {
          role: 'system',
          content:
            'You are an expert Pakistani board exam paper setter. Return only valid JSON, no markdown fences, no extra text.',
        },
        { role: 'user', content: prompt },
      ],
      maxTokens: 4096,
      temperature: 0.3,
    });

    const parsed = parseAiJson<FullTestPaper>(result.text, {
      title: `${subjectName} Paper`,
      totalMarks: pattern.totalMarks,
      timeAllowed: pattern.time,
      mcqs: [],
      shortQs: [],
      longQs: [],
    });

    await consumeAiCredits(user.id, tier, 'full_test');
    const title = parsed.title || `${subjectName} — ${boardName} — ${className}`;
    await saveFullTestHistory(user.id, title, parsed).catch((error) =>
      console.error('Full test history could not be saved (non-fatal):', error)
    );
    return NextResponse.json({ status: 'success', data: parsed, providerUsed: result.providerUsed });
    });
  } catch (error) {
    if (error instanceof StudentChapterScopeError) return NextResponse.json({ status: 'error', error: error.message }, { status: error.status });
    console.error('Full test error:', error);
    return NextResponse.json(
      { status: 'error', error: 'The test paper could not be generated. Please try again.' },
      { status: 500 }
    );
  }
}

export const POST = post;
