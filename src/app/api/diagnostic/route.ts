import { currentPunjabChapterIds } from '@/lib/curriculum/current-edition-server';
import { readAll } from '@/lib/syllabus/server';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { syllabusRequiredMessage } from '@/lib/syllabus/policy';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getCorrectOptionIndex, normalizeQuestionOptions, validDiagnosticMcq } from '@/lib/diagnostic/questions';
import { recordMistakeWithRevision, updateChapterMastery } from '@/lib/learning/mastery';
import { uniqueByQuestion } from '@/lib/tests/paper-selection';
import { diagnosticChapterVisible } from '@/lib/diagnostic/scope';
import { preferCurrentChapterEdition } from '@/lib/curriculum/chapter-edition';

export const runtime = 'nodejs';

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

const QUESTIONS_PER_SUBJECT = 5;

function diagnosticError(error: string, status: number, code?: string) {
  return NextResponse.json({ status: 'error', error, ...(code ? { code } : {}) }, { status });
}

async function loadDiagnosticScope(supabase: any, userId: string, db: any) {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('board, grade_level, education_level, science_group, optional_subject_ids')
    .eq('id', userId)
    .maybeSingle();
  if (profileError) return { ok: false, response: diagnosticError('Your diagnostic profile could not be loaded. Please try again.', 503) } as const;
  if (!profile?.grade_level || !profile?.board) {
    return { ok: false, response: diagnosticError('Select your class and board in Profile Settings before starting the diagnostic.', 400, 'DIAGNOSTIC_PROFILE_REQUIRED') } as const;
  }
  const { data: subjects, error: subjectError } = await db
    .from('subjects').select('id,name,slug,stream,is_optional')
    .eq('is_active', true).contains('boards', [profile.board]).contains('grade_levels', [profile.grade_level]);
  if (subjectError) return { ok: false, response: diagnosticError('Diagnostic subjects could not be loaded.', 503) } as const;
  let scopedSubjects = ((subjects || []) as Array<{ id: string; name: string; slug?: string; stream?: string; is_optional?: boolean }>).filter(subject => {
    if (!profile.science_group || !subject.is_optional || (profile.optional_subject_ids || []).includes(subject.id)) return true;
    const identity = `${subject.name} ${subject.slug || ''} ${subject.stream || ''}`.toLowerCase();
    return profile.science_group === 'biology' ? identity.includes('biology') || identity.includes('pre-medical') : identity.includes('computer');
  });
  let subjectIds = scopedSubjects.map(subject => subject.id);
  if (!subjectIds.length) return { ok: false, response: diagnosticError('Diagnostic questions are not ready for your selected grade and board yet.', 404) } as const;

  // Chapters use the same board inheritance as Adaptive Practice: an empty
  // board array means inherit the scoped subject, not exclude the chapter.
  const { data: chapters, error: chapterError } = await db.from('chapters')
    .select('id,subject_id,slug,boards,grade_levels,is_active').eq('is_active', true)
    .in('subject_id', subjectIds).contains('grade_levels', [profile.grade_level]);
  if (chapterError) return { ok: false, response: diagnosticError('Chapters could not be loaded.', 503) } as const;
  const subjectSet = new Set(subjectIds);
  const currentIds=await currentPunjabChapterIds(profile.board,profile.grade_level);
  const visibleChapters = ((chapters || []) as Array<{ id: string; subject_id: string; slug?: string | null; boards?: string[] | null; grade_levels?: string[] | null; is_active?: boolean }>)
    .filter(chapter => currentIds ? currentIds.has(chapter.id) : diagnosticChapterVisible(chapter, subjectSet, profile.board, profile.grade_level));
  const scopedChapterIds = (currentIds?visibleChapters:preferCurrentChapterEdition(visibleChapters, profile.grade_level)).map(chapter => chapter.id);
  if(currentIds){const available=new Set(visibleChapters.map(c=>c.subject_id));scopedSubjects=scopedSubjects.filter(s=>available.has(s.id));subjectIds=scopedSubjects.map(s=>s.id);}
  if (!scopedChapterIds.length) return { ok: false, response: diagnosticError('No chapters are available for your class and board.', 404) } as const;
  return { ok: true, profile, scopedSubjects, subjectIds, scopedChapterIds } as const;
}


export async function GET() {
  if (!(await legacyQuestionAccessAllowed())) return NextResponse.json({error:syllabusRequiredMessage},{status:409});
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json(
      { status: 'error', error: 'Please sign in to start the diagnostic test.' },
      { status: 401 }
    );

  const db = createServiceClient() as any;
  const scope = await loadDiagnosticScope(supabase, user.id, db);
  if (!scope.ok) return scope.response;
  const { profile, scopedSubjects, subjectIds, scopedChapterIds } = scope;
  const questionBank = createServiceClient() as any;
  const questionResults = await Promise.all(
    subjectIds.map((subjectId: string) =>
      readAll<any>(()=>questionBank
        .from('questions')
        .select('id, text, options, correct_answer, subject_id, chapter_id, is_verified, subjects(name), chapters(name)')
        .is('metadata->>duplicate_of', null)
        .eq('subject_id', subjectId)
        .in('chapter_id',scopedChapterIds)
        .eq('type', 'MCQ')
        .eq('is_verified',true)
        .order('id')).then(data=>({data,error:null})).catch(error=>({data:[],error}))
    )
  );
  if (questionResults.every((result: any) => result.error))
    return NextResponse.json({ status: 'error', error: 'Diagnostic questions could not be loaded.' }, { status: 500 });

  // Also pull MCQs seeded against library resources (resource_mcq_sets) so
  // admin-uploaded resource question banks feed the diagnostic pool too, not
  // just manually-entered rows in `questions`.
  const subjectNameById = new Map(scopedSubjects.map((s: any) => [s.id, s.name]));
  const { data: mcqResources } = await db
    .from('library_resources')
    .select('id, subject_id, chapter_id')
    .in('subject_id', subjectIds)
    .in('chapter_id',scopedChapterIds)
    .eq('grade_level',profile.grade_level)
    .or(`board.eq.${profile.board},board.is.null`)
    .eq('content_section', 'mcq');
  const resourceById = new Map<string, any>((mcqResources || []).map((r: any) => [r.id, r]));
  const chapterIds = [...new Set((mcqResources || []).map((r: any) => r.chapter_id).filter(Boolean))];
  const { data: chapterRows } = chapterIds.length
    ? await db.from('chapters').select('id, name').in('id', chapterIds)
    : { data: [] };
  const chapterNameById = new Map((chapterRows || []).map((c: any) => [c.id, c.name]));
  const resourceIds = [...resourceById.keys()];
  const { data: resourceBanks } = resourceIds.length
    ? await questionBank
        .from('resource_mcq_sets')
        .select('resource_id, questions, status')
        .eq('resource_kind', 'library')
        .eq('status', 'ready')
        .in('resource_id', resourceIds)
    : { data: [] };
  const resourceQuestions = (resourceBanks || []).flatMap((bank: any) => {
    const resource = resourceById.get(bank.resource_id);
    if (!resource) return [];
    return (bank.questions || []).map((raw: any, index: number) => ({
      id: `resource:${bank.resource_id}:${index}`,
      text: String(raw?.q || ''),
      options: Array.isArray(raw?.opts) ? raw.opts : [],
      subject_id: resource.subject_id,
      chapter_id: resource.chapter_id,
      is_verified: false,
      correct_answer: raw?.correct,
      subjects: { name: subjectNameById.get(resource.subject_id) },
      chapters: { name: chapterNameById.get(resource.chapter_id) },
    }));
  });
  const resourceQuestionsBySubject = new Map<string, any[]>();
  for (const q of resourceQuestions) {
    const list = resourceQuestionsBySubject.get(q.subject_id) || [];
    list.push(q);
    resourceQuestionsBySubject.set(q.subject_id, list);
  }

  // Diagnostic questions come from the saved, curriculum-linked question bank
  // (manually entered `questions` rows plus seeded resource MCQ sets).
  // Each subject that has enough valid MCQs contributes five random questions.
  const shortages: Array<{ subjectId: string; available: number; requested: number }> = [];
  const questions = subjectIds.flatMap((subjectId: string) => {
    const result = questionResults[subjectIds.indexOf(subjectId)];
    const fromQuestionsTable = (result?.data || []) as any[];
    const fromResources = resourceQuestionsBySubject.get(subjectId) || [];
    const validQuestions = [...fromQuestionsTable, ...fromResources].filter(
      (row: any) => validDiagnosticMcq(row.options, row.correct_answer)
    );
    const distinctQuestions = uniqueByQuestion(validQuestions.map((row: any) => ({ ...row, q: row.text })));
    if (distinctQuestions.length < QUESTIONS_PER_SUBJECT) shortages.push({ subjectId, available: distinctQuestions.length, requested: QUESTIONS_PER_SUBJECT });
    return shuffle(distinctQuestions).slice(0, QUESTIONS_PER_SUBJECT);
  });
  if (questions.length < 5)
    return NextResponse.json(
      { status: 'error', error: 'At least five saved MCQs are required before a diagnostic can start.' },
      { status: 404 }
    );
  return NextResponse.json({
    status: 'success',
    data: {
      questions: questions.map((row: any) => ({
        id: row.id,
        text: row.text,
        options: normalizeQuestionOptions(row.options),
        subjectId: row.subject_id,
        subjectName: Array.isArray(row.subjects) ? row.subjects[0]?.name : row.subjects?.name,
        chapterId: row.chapter_id,
        chapterName: Array.isArray(row.chapters) ? row.chapters[0]?.name : row.chapters?.name,
      })),
      questionsPerSubject: QUESTIONS_PER_SUBJECT,
      shortages,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!(await legacyQuestionAccessAllowed())) return NextResponse.json({error:syllabusRequiredMessage},{status:409});
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json(
      { status: 'error', error: 'Please sign in to submit the diagnostic test.' },
      { status: 401 }
    );
  const body = await req.json().catch(() => ({}));
  const answers = Array.isArray(body.answers) ? body.answers : [];
  if (answers.length < 5 || answers.length > 100) {
    return diagnosticError('Submit between five and 100 unique diagnostic answers.', 400);
  }
  const answerPattern = /^(?:0|1|2|3)$/;
  if (!answers.every((item: any) => item && typeof item.questionId === 'string' && item.questionId.trim() &&
      ((typeof item.answer === 'number' && Number.isInteger(item.answer)) || typeof item.answer === 'string') &&
      answerPattern.test(String(item.answer)))) {
    return diagnosticError('Invalid diagnostic answer.', 400);
  }
  const questionIds = answers.map((item: any) => item.questionId as string);
  if (new Set(questionIds).size !== questionIds.length) return diagnosticError('Duplicate diagnostic answers are not allowed.', 400);

  const db = createServiceClient() as any;
  const scope = await loadDiagnosticScope(supabase, user.id, db);
  if (!scope.ok) return scope.response;
  const { profile, subjectIds, scopedChapterIds } = scope;
  const questionBank = createServiceClient() as any;

  // The GET handler above pools two question sources into one list: real rows from the
  // `questions` table, and MCQs seeded against library resources (resource_mcq_sets), which it
  // gives synthetic ids like `resource:<resourceId>:<index>` since they have no row of their own
  // in `questions`. Looking every answered id up against `questions` alone — as this used to do —
  // silently drops every resource-sourced question, and returns nothing (this exact "answer key
  // could not be loaded" error) whenever a diagnostic run happened to include only those.
  const realQuestionIds: string[] = [];
  const resourceRefs: Array<{ id: string; resourceId: string; index: number }> = [];
  const uuid = '[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}';
  const resourcePattern = new RegExp('^resource:(' + uuid + '):(\\d+)$', 'i');
  const realPattern = new RegExp('^' + uuid + '$', 'i');
  for (const id of questionIds) {
    const match = resourcePattern.exec(id);
    if (match) {
      const index = Number(match[2]);
      if (!Number.isSafeInteger(index) || index < 0) return diagnosticError('Invalid resource question ID.', 400);
      resourceRefs.push({ id, resourceId: match[1]!, index });
    } else {
      if (!realPattern.test(id)) return diagnosticError('Invalid question ID.', 400);
      realQuestionIds.push(id);
    }
  }

  const [questionsTableResult, resolvedResourceQuestions] = await Promise.all([
    realQuestionIds.length
      ? questionBank
          .from('questions')
          .select('id, text, subject_id, chapter_id, concept_id, options, correct_answer, explanation')
          .in('id', realQuestionIds)
          .in('subject_id', subjectIds).in('chapter_id', scopedChapterIds)
          .eq('type', 'MCQ').eq('is_verified', true).is('metadata->>duplicate_of', null)
      : { data: [], error: null },
    (async () => {
      if (!resourceRefs.length) return [];
      const resourceIds = [...new Set(resourceRefs.map((ref) => ref.resourceId))];
      const [{ data: sets }, { data: resourceMeta }] = await Promise.all([
        questionBank
          .from('resource_mcq_sets')
          .select('resource_id, questions')
          .eq('resource_kind', 'library').eq('status', 'ready')
          .in('resource_id', resourceIds),
        db.from('library_resources').select('id, subject_id, chapter_id').in('id', resourceIds)
          .in('subject_id', subjectIds).in('chapter_id', scopedChapterIds)
          .eq('grade_level', profile.grade_level).or(`board.eq.${profile.board},board.is.null`)
          .eq('content_section', 'mcq'),
      ]);
      const metaById = new Map<string, any>((resourceMeta || []).map((r: any) => [r.id, r]));
      const questionsByResource = new Map<string, any[]>(
        (sets || []).map((s: any) => [s.resource_id, s.questions || []]),
      );
      return resourceRefs
        .map((ref) => {
          const raw = questionsByResource.get(ref.resourceId)?.[ref.index];
          const meta = metaById.get(ref.resourceId);
          if (!raw || !meta) return null;
          return {
            id: ref.id,
            text: String(raw.q || ''),
            subject_id: meta?.subject_id ?? null,
            chapter_id: meta?.chapter_id ?? null,
            concept_id: null,
            options: Array.isArray(raw.opts) ? raw.opts : [],
            correct_answer: raw.correct,
            explanation: raw.exp || '',
          };
        })
        .filter((q): q is NonNullable<typeof q> => q !== null);
    })(),
  ]);
  if (questionsTableResult.error) return diagnosticError('The diagnostic answer key could not be loaded.', 503);
  const questions = [...(questionsTableResult.data || []), ...resolvedResourceQuestions];
  if (questions.length !== questionIds.length || questions.some(question => !validDiagnosticMcq(question.options, question.correct_answer))) {
    return diagnosticError('Some questions are unavailable for your selected class and board. Restart the diagnostic test.', 409, 'DIAGNOSTIC_SCOPE_CHANGED');
  }
  const answerMap = new Map(answers.map((item: any) => [String(item.questionId), item.answer]));
  const chapterScores = new Map<string, { correct: number; total: number }>();
  const reviews: Array<Record<string, unknown>> = [];
  let correct = 0;
  for (const question of questions) {
    const selected = answerMap.get(question.id);
    const expected = getCorrectOptionIndex(question.options, question.correct_answer);
    const isCorrect = expected !== null && Number(selected) === expected;
    if (isCorrect) correct += 1;
    reviews.push({
      questionId: question.id,
      text: question.text,
      options: normalizeQuestionOptions(question.options),
      selected: selected == null ? null : Number(selected),
      correct: expected,
      isCorrect,
      explanation:
        question.explanation?.trim() === 'The saved answer key identifies the correct option shown above.'
          ? ''
          : question.explanation || '',
    });
    if (question.chapter_id) {
      const current = chapterScores.get(question.chapter_id) || { correct: 0, total: 0 };
      current.total += 1;
      if (isCorrect) current.correct += 1;
      chapterScores.set(question.chapter_id, current);
    }
    if (!isCorrect) {
      await recordMistakeWithRevision(db, {
        studentId: user.id,
        questionId: question.id,
        subjectId: question.subject_id,
        chapterId: question.chapter_id,
        conceptId: question.concept_id,
        source: 'diagnostic',
        questionText: question.text || 'Diagnostic question',
        selectedAnswer: selected == null ? null : String(selected),
        correctAnswer: expected == null ? String(question.correct_answer || '') : String(expected),
        explanation: question.explanation || null,
      });
    }
  }
  const score = Math.round((correct / questions.length) * 100);
  await db
    .from('diagnostic_attempts')
    .insert({ student_id: user.id, question_ids: questionIds, answers: Object.fromEntries(answerMap), score });
  for (const [chapterId, result] of chapterScores) {
    await updateChapterMastery(db, {
      studentId: user.id,
      chapterId,
      correct: result.correct,
      incorrect: result.total - result.correct,
      source: 'diagnostic',
    });
  }
  return NextResponse.json({
    status: 'success',
    data: {
      score,
      correct,
      total: questions.length,
      mastery: Array.from(chapterScores, ([chapterId, result]) => ({
        chapterId,
        mastery: Math.round((result.correct / result.total) * 100),
      })),
      reviews,
    },
  });
}
