type DbClient = any;

type MasterySignal = {
  studentId: string;
  subjectId?: string | null;
  chapterId?: string | null;
  conceptId?: string | null;
  correct: number;
  incorrect: number;
  source: string;
};

type MistakeInput = {
  studentId: string;
  questionId?: string | null;
  subjectId?: string | null;
  chapterId?: string | null;
  conceptId?: string | null;
  source: string;
  questionText: string;
  selectedAnswer?: string | null;
  correctAnswer?: string | null;
  explanation?: string | null;
};

export async function updateChapterMastery(db: DbClient, signal: MasterySignal) {
  if (!signal.chapterId) return;
  await db.rpc('upsert_chapter_mastery', {
    p_student_id: signal.studentId,
    p_chapter_id: signal.chapterId,
    p_correct: Math.max(0, signal.correct),
    p_incorrect: Math.max(0, signal.incorrect),
    p_source: signal.source,
    p_concept_id: signal.conceptId || null,
  });
}

export async function recordMistakeWithRevision(db: DbClient, input: MistakeInput) {
  if (!input.questionText.trim()) return;
  const { data: mistake, error } = await db
    .from('student_mistakes')
    .insert({
      student_id: input.studentId,
      question_id: input.questionId || null,
      subject_id: input.subjectId || null,
      chapter_id: input.chapterId || null,
      concept_id: input.conceptId || null,
      source: input.source,
      question_text: input.questionText.slice(0, 4000),
      selected_answer: input.selectedAnswer || null,
      correct_answer: input.correctAnswer || null,
      explanation: input.explanation || null,
      status: 'scheduled',
    })
    .select('id')
    .single();
  if (error || !mistake?.id) return;

  const now = Date.now();
  const intervals = [1, 3, 7, 21];
  await db.from('student_revision_items').insert(
    intervals.map((days) => ({
      student_id: input.studentId,
      mistake_id: mistake.id,
      subject_id: input.subjectId || null,
      chapter_id: input.chapterId || null,
      concept_id: input.conceptId || null,
      title: `Review mistake after ${days} day${days === 1 ? '' : 's'}`,
      prompt: input.questionText.slice(0, 1000),
      due_at: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
      interval_days: days,
      status: 'due',
    }))
  );
}
