import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { chapterMcqsToQuizSession, generateChapterQuestionPaper } from '@/lib/tests/chapter-question-bank';
import {
  chapterQuizContext, chapterQuizFingerprint, commitChapterQuiz,
  readChapterQuizQuota, replayChapterQuiz, type ChapterQuizQuota,
} from '@/lib/tests/chapter-quiz-quota';
import { validateStudentChapterScope, StudentChapterScopeError } from '@/lib/tests/student-chapter-scope';
import { SyllabusShortageError } from '@/lib/syllabus/policy';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

function count(value: unknown, max: number, fallback = 0, min = 0) {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function failure(error: string, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ status: 'error', error, ...extra }, { status });
}

function quotaExceeded(quota: ChapterQuizQuota) {
  const response = failure(
    'Your daily chapter test limit has been reached. Chapter tests use your plan’s daily test allowance, not shared AI credits. Try again after the reset.',
    429,
    { code: 'CHAPTER_QUIZ_DAILY_LIMIT', quota }
  );
  response.headers.set('Retry-After', String(Math.max(1, Math.ceil((quota.reset - Date.now()) / 1000))));
  return response;
}

function result(body: string, quota?: ChapterQuizQuota) {
  const response = new NextResponse(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (quota) {
    response.headers.set('X-Chapter-Test-Remaining', String(quota.remaining));
    response.headers.set('X-Chapter-Test-Reset', String(quota.reset));
  }
  return response;
}

async function authenticatedProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { kind: 'error', error: failure('Login required.', 401) } as const;
  const { data: profile, error } = await supabase
    .from('profiles').select('subscription_tier,board,grade_level').eq('id', user.id).maybeSingle();
  if (error) {
    console.error('Chapter test profile lookup failed:', error);
    return { kind: 'error', error: failure('Unable to verify your chapter test allowance. Please try again.', 503) } as const;
  }
  return { kind: 'success', user, profile, tier: (profile?.subscription_tier || 'FREE') as SubscriptionTier } as const;
}

export async function GET() {
  try {
    const auth = await authenticatedProfile();
    if (auth.kind === 'error') return auth.error;
    const ctx = await chapterQuizContext(auth.user.id, auth.tier);
    return NextResponse.json({ status: 'success', data: await readChapterQuizQuota(ctx) }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Chapter test quota lookup failed:', error);
    return failure('Unable to check the daily chapter test allowance. Please try again.', 503);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticatedProfile();
    if (auth.kind === 'error') return auth.error;
    const { user, tier } = auth;
    let body: Record<string, unknown>;
    try {
      body = await req.json();
      if (!body || typeof body !== 'object' || Array.isArray(body)) return failure('Invalid test request.', 400);
    } catch {
      return failure('Invalid test request.', 400);
    }
    const { subjectId, chapterId, syllabusNodeId } = body;
    if (typeof subjectId !== 'string' || !subjectId.trim() || typeof chapterId !== 'string' || !chapterId.trim()) {
      return failure('Select a subject and chapter first.', 400);
    }

    const mcqCount = body.mcqCount === undefined ? count(body.count, 30, 10, 1) : count(body.mcqCount, 30);
    const shortCount = count(body.shortCount, 15);
    const longCount = count(body.longCount, 8);
    const letterCount = count(body.letterCount, 10);
    const vocabCount = count(body.vocabCount, 20);
    const grammarCount = count(body.grammarCount, 15);
    const numericalCount = count(body.numericalCount, 15);
    if ([mcqCount, shortCount, longCount, letterCount, vocabCount, grammarCount, numericalCount].some(c => c === null)) {
      return failure('Invalid question count. Select a whole number within the allowed range for each type.', 400);
    }
    const counts = {
      mcqCount: mcqCount!, shortCount: shortCount!, longCount: longCount!, letterCount: letterCount!,
      vocabCount: vocabCount!, grammarCount: grammarCount!, numericalCount: numericalCount!,
    };
    if (Object.values(counts).every(c => c === 0)) return failure('Select at least one question type.', 400);
    if (body.requestId !== undefined && (typeof body.requestId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(body.requestId))) {
      return failure('Invalid chapter test request ID.', 400);
    }
    const requestId = typeof body.requestId === 'string' ? body.requestId : randomUUID();
    const scope = await validateStudentChapterScope(subjectId, chapterId, auth.profile);
    const options = {
      subjectId, chapterId, ...scope, syllabusNodeId: typeof syllabusNodeId === 'string' ? syllabusNodeId : undefined,
      ...counts,
    };
    const fingerprint = chapterQuizFingerprint(options);
    const ctx = await chapterQuizContext(user.id, tier);
    const replay = await replayChapterQuiz(ctx, requestId, fingerprint);
    if (replay.kind === 'conflict') return failure('This test request ID was already used for a different selection.', 409);
    if (replay.kind === 'success') return result(replay.body);
    const available = await readChapterQuizQuota(ctx);
    if (available.remaining === 0) {
      // The identical request could have committed between our initial replay
      // lookup and quota inspection. Replayed successes are still allowed.
      const recent = await replayChapterQuiz(ctx, requestId, fingerprint);
      if (recent.kind === 'success') return result(recent.body);
      if (recent.kind === 'conflict') return failure('This test request ID was already used for a different selection.', 409);
      return quotaExceeded(available);
    }

    // Build and validate first. Reading saved questions is not an AI invocation.
    // Invalid selections, source shortages, and exceptions do not consume quota.
    const paper = await generateChapterQuestionPaper(options);
    const sections = [
      ['MCQs', paper.mcqs, counts.mcqCount],
      ['short questions', paper.shortQuestions, counts.shortCount],
      ['long questions', paper.longQuestions, counts.longCount],
      ['letters', paper.letterQuestions, counts.letterCount],
      ['vocabulary questions', paper.vocabQuestions, counts.vocabCount],
      ['grammar questions', paper.grammarQuestions, counts.grammarCount],
      ['numericals', paper.numericalQuestions, counts.numericalCount],
    ] as const;
    const missingTypes = sections.filter(([, questions, requested]) => questions.length < requested)
      .map(([label, questions, requested]) => `${label} (${questions.length}/${requested})`);
    if (missingTypes.length) {
      return failure(`This chapter does not have enough source-grounded ${missingTypes.join(', ')} yet.`, 409);
    }

    const title = `${paper.subject.name} - ${paper.chapter.name}`;
    const hasWritten = [counts.shortCount, counts.longCount, counts.letterCount, counts.vocabCount, counts.grammarCount, counts.numericalCount].some(c => c > 0);
    // FullTestEngine uses two written arrays for grading/marks. Preserve each
    // additional source question's actual category with an explicit label.
    const shortQs = [
      ...paper.shortQuestions,
      ...paper.vocabQuestions.map(q => ({ ...q, chapterQuestionType: 'vocab' })),
      ...paper.grammarQuestions.map(q => ({ ...q, chapterQuestionType: 'grammar' })),
    ];
    const longQs = [
      ...paper.longQuestions,
      ...paper.letterQuestions.map(q => ({ ...q, chapterQuestionType: 'letter' })),
      ...paper.numericalQuestions.map(q => ({ ...q, chapterQuestionType: 'numerical' })),
    ];
    const responseBody = JSON.stringify({
      status: 'success',
      data: hasWritten
        ? {
            kind: 'mixed', sourceTitle: title, questionCounts: counts,
            paper: {
              title, totalMarks: paper.mcqs.length + [...shortQs, ...longQs].reduce((sum, q) => sum + q.marks, 0),
              timeAllowed: Math.max(15, paper.mcqs.length + shortQs.length * 5 + longQs.length * 12),
              mcqs: paper.mcqs, shortQs, longQs,
            },
          }
        : { kind: 'mcq', session: chapterMcqsToQuizSession(paper, user.id, title) },
    });

    // Re-check the allowance atomically against concurrent requests, and
    // record the exact replayable success body before returning it.
    const committed = await commitChapterQuiz(ctx, requestId, fingerprint, responseBody);
    if (committed.kind === 'conflict') return failure('This test request ID was already used for a different selection.', 409);
    if (committed.kind === 'exhausted') return quotaExceeded(committed.quota);
    return result(committed.body, committed.quota);
  } catch (error) {
    if (error instanceof StudentChapterScopeError) return failure(error.message, error.status);
    if (error instanceof SyllabusShortageError) return failure(error.message, 409, { shortages: error.shortages });
    console.error('Chapter quiz creation failed:', error);
    return failure('The chapter quiz could not be started. Please try again.', 503);
  }
}
