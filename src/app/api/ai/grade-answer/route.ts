import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { GatewayError, gatewayChat, type AiProviderId } from '@/lib/ai/gateway';
import { checkAiMessageLimit, consumeAiCredits, getConfiguredLimitExceededMessage } from '@/lib/rate-limit';
import type { SubscriptionTier } from '@/types';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { getAdminAiProvider } from '@/lib/platform-settings/shared';
import { normalizeGradeMarks, parseGradeResult } from '@/lib/ai/grade-response';

export const runtime = 'nodejs';
async function post(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Login required' }, { status: 401 });

    const body = await req.json().catch(() => null);
    const { question, studentAnswer, modelAnswer, marks } = body || {};
    if (typeof question !== 'string' || !question.trim() || typeof studentAnswer !== 'string' || !studentAnswer.trim())
      return NextResponse.json({ status: 'error', error: 'A question and answer are required' }, { status: 400 });
    if (modelAnswer !== undefined && modelAnswer !== null && typeof modelAnswer !== 'string')
      return NextResponse.json({ status: 'error', error: 'The model answer must be text.' }, { status: 400 });
    const maxMarks = normalizeGradeMarks(marks);

    const { data: profile, error: profileError } = await supabase.from('profiles').select('subscription_tier').eq('id', user.id).maybeSingle();
    if (profileError) {
      return NextResponse.json({ status: 'error', error: 'Unable to verify the AI grading allowance. Please try again.' }, { status: 503 });
    }
    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';
    const limitCheck = await checkAiMessageLimit(user.id, tier, 'grade_answer');
    if (!limitCheck.success)
      return NextResponse.json({ status: 'error', error: await getConfiguredLimitExceededMessage(tier, 'Answer grading') }, { status: 429 });

    const messages = [
      {
        role: 'system' as const,
        content: `You are an expert examiner for Pakistani board exams. Grade fairly based on the marking scheme.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{"score": number, "maxScore": number, "feedback": string, "improvements": string[]}

The "feedback" string should itself be a short well-structured Markdown document:
- A one-line "### " summary of how the student did
- **Bold** the marks awarded and the key concept
- A short numbered list of what was missing or could be improved, if anything
- Use LaTeX ($...$) for any formula referenced
Each "improvements" array item should be one concise sentence (plain text, no markdown needed there).`,
      },
      {
        role: 'user' as const,
        content: `Question (${maxMarks} marks): ${question}\n\nModel Answer: ${modelAnswer || 'N/A'}\n\nStudent Answer: ${studentAnswer}\n\nGrade this answer.`,
      },
    ];
    const platformSettings = await getPlatformSettings();
    const adminProvider = getAdminAiProvider(platformSettings, 'grading');
    const providerToUse: AiProviderId = adminProvider === 'local' ? 'groq' : adminProvider;
    const result = await gatewayChat({
      provider: providerToUse,
      tier: 'mini',
      messages,
      maxTokens: 1024,
      temperature: 0.2,
      strictProvider: true,
      routingPolicy: 'grading',
      // The gateway validates each provider's answer before it can be returned
      // or settled by token metering. Malformed JSON triggers fallback.
      validateResponse: (text) => parseGradeResult(text, maxMarks) !== null,
    });
    const parsed = parseGradeResult(result.text, maxMarks);
    if (!parsed) throw new GatewayError('No grading provider returned a valid grade', 502);

    await consumeAiCredits(user.id, tier, 'grade_answer');
    return NextResponse.json({ status: 'success', data: parsed, provider: result?.providerUsed });
  } catch (error) {
    // The provider may include the student's response in raw error details.
    // Do not log or expose those details. Preserve actionable, safe categories.
    console.error('Grade answer API error:', error instanceof GatewayError ? error.status : (error instanceof Error ? error.name : 'unknown'));
    if (error instanceof GatewayError) {
      if (error.status === 402) {
        return NextResponse.json({ status: 'error', error: 'Not enough available AI credits for answer grading. Your answer was not graded.' }, { status: 402 });
      }
      if (error.message === 'Study text metering has not been configured' || error.message === 'Shared billing settings unavailable') {
        return NextResponse.json({ status: 'error', error: 'AI grading is unavailable because the shared billing configuration is incomplete. Your answer was not graded.' }, { status: 503 });
      }
      if (error.status === 429) {
        return NextResponse.json({ status: 'error', error: 'AI grading providers are busy or their request limits have been reached. Please try again later.' }, { status: 429 });
      }
    }
    return NextResponse.json({ status: 'error', error: 'AI grading is temporarily unavailable. Your answer was not graded; please try again.' }, { status: 503 });
  }
}

export const POST = meteredRoute('ai_grade-answer', post);
