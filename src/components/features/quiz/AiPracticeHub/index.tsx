'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { BookOpen, Camera, CheckCircle2, FileQuestion, ListChecks, Loader2, X, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScanUpload } from '@/components/features/ocr/ScanUpload';
import { AiAnswerRenderer } from '@/components/features/ai/AiAnswerRenderer';
import { useAuthStore } from '@/store/auth.store';
import { cn } from '@/lib/utils/cn';
import { ChapterQuizQuotaNotice, useChapterQuizQuota, useChapterQuizRequest } from '@/components/features/quiz/ChapterQuizQuota';

type Subject = {
  id: string;
  name: string;
  color: string;
  content_profile?: 'language' | 'stem' | 'general' | null;
};

type Chapter = {
  id: string;
  name: string;
};

type ChapterResource = {
  id: string;
  title: string;
};

type PracticeMode = 'mcq' | 'short' | 'long' | 'letter' | 'vocab' | 'grammar' | 'numerical';

type SubjectiveQuestion = {
  id: string;
  q: string;
  marks: number;
  keyPoints: string[];
  modelAnswer: string;
  guide?: string;
  subtype?: string;
  difficulty?: string | null;
};

type Evaluation = {
  score: number;
  maxScore: number;
  feedback: string;
  improvements: string[];
};

interface AiPracticeHubProps {
  subjects: Subject[];
  chaptersBySubject: Record<string, Chapter[]>;
  resourcesByChapter: Record<string, ChapterResource[]>;
}

const MCQ_COUNTS = [5, 10, 15, 20];
const SHORT_COUNTS = [3, 5, 8, 10];
const LONG_COUNTS = [1, 2, 3, 5];

const EXTRA_MODE_COUNTS: Record<'letter' | 'vocab' | 'grammar' | 'numerical', number[]> = {
  letter: [1, 2, 3, 5],
  vocab: [3, 5, 8, 10],
  grammar: [3, 5, 8, 10],
  numerical: [3, 5, 8, 10],
};

const EXTRA_MODES_BY_PROFILE: Record<'language' | 'stem' | 'general', ('letter' | 'vocab' | 'grammar' | 'numerical')[]> = {
  language: ['letter', 'vocab', 'grammar'],
  stem: ['numerical'],
  general: [],
};

const EXTRA_MODE_LABELS: Record<'letter' | 'vocab' | 'grammar' | 'numerical', string> = {
  letter: 'Letters',
  vocab: 'Vocabulary',
  grammar: 'Grammar',
  numerical: 'Numericals',
};

export function AiPracticeHub({ subjects, chaptersBySubject, resourcesByChapter }: AiPracticeHubProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const updateUser = useAuthStore((state) => state.updateUser);
  const [openSubjectId, setOpenSubjectId] = useState<string | null>(null);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [selectedModes, setSelectedModes] = useState<PracticeMode[]>(['mcq']);
  const [counts, setCounts] = useState<Record<PracticeMode, number>>({ mcq: 10, short: 5, long: 3, letter: 2, vocab: 5, grammar: 5, numerical: 5 });
  const [loading, setLoading] = useState(false);
  const [subjective, setSubjective] = useState<{
    type: 'short' | 'long' | 'letter' | 'vocab' | 'grammar' | 'numerical';
    subjectName: string;
    chapterName: string;
    questions: SubjectiveQuestion[];
  } | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [checking, setChecking] = useState(false);

  const selectedSubject = subjects.find((subject) => subject.id === openSubjectId) ?? null;
  const chapters = openSubjectId ? chaptersBySubject[openSubjectId] || [] : [];
  const selectedChapter = chapters.find((chapter) => chapter.id === chapterId) ?? null;
  const chapterResources = chapterId ? resourcesByChapter[chapterId] || [] : [];
  const extraModes = EXTRA_MODES_BY_PROFILE[selectedSubject?.content_profile || 'general'];
  const currentSubjectiveQuestion = subjective?.questions[questionIndex] ?? null;
  const bankTest = selectedModes.length > 1 || selectedModes[0] === 'mcq';
  const chapterQuota = useChapterQuizQuota(Boolean(openSubjectId && bankTest));
  const chapterRequest = useChapterQuizRequest();

  function setCount(mode: PracticeMode, value: number) {
    setCounts((current) => ({ ...current, [mode]: value }));
  }

  useEffect(() => {
    const subjectId = searchParams.get('subject');
    const nextChapterId = searchParams.get('chapter');
    if (!subjectId || !subjects.some((subject) => subject.id === subjectId)) return;
    setOpenSubjectId(subjectId);
    if ((chaptersBySubject[subjectId] || []).some((chapter) => chapter.id === nextChapterId)) {
      setChapterId(nextChapterId);
    }
  }, [chaptersBySubject, searchParams, subjects]);

  function countOptions(mode: PracticeMode) {
    if (mode === 'short') return SHORT_COUNTS;
    if (mode === 'long') return LONG_COUNTS;
    if (mode in EXTRA_MODE_COUNTS) return EXTRA_MODE_COUNTS[mode as keyof typeof EXTRA_MODE_COUNTS];
    return MCQ_COUNTS;
  }

  function openChapters(subjectId: string) {
    setOpenSubjectId(subjectId);
    setChapterId(null);
    setSelectedModes(['mcq']);
    setCounts({ mcq: 10, short: 5, long: 3, letter: 2, vocab: 5, grammar: 5, numerical: 5 });
  }

  function resetSubjectiveAnswer() {
    setAnswer('');
    setEvaluation(null);
  }

  async function awardXp(amount: number) {
    if (amount <= 0) return;
    const res = await fetch('/api/xp/award', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
    });
    const json = await res.json();
    if (json.status === 'success' && json.data?.xp !== undefined) {
      updateUser({ xp: json.data.xp, level: json.data.level });
    }
  }

  async function startMcq() {
    if (!openSubjectId || !chapterId) return;
    setLoading(true);
    try {
      const { response, json } = await chapterRequest.submit({ subjectId: openSubjectId, chapterId, count: counts.mcq });
      if (!response.ok || json.status === 'error') {
        chapterQuota.noteResponse(json.quota);
        toast.error(json.error || 'The chapter test could not be started.');
        return;
      }
      sessionStorage.setItem('current-quiz', JSON.stringify(json.data.session));
      chapterRequest.finish();
      router.push('/mcq/session');
    } catch {
      toast.error('The saved file MCQs could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  async function startSubjective(nextMode: 'short' | 'long' | 'letter' | 'vocab' | 'grammar' | 'numerical') {
    if (!openSubjectId || !chapterId || !selectedSubject || !selectedChapter) return;
    setLoading(true);
    try {
      const res = await fetch('/api/ai/practice-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: nextMode, subjectId: openSubjectId, chapterId, count: counts[nextMode] }),
      });
      const json = await res.json();
      if (json.status === 'error') {
        toast.error(json.error);
        return;
      }
      setSubjective({
        type: nextMode,
        subjectName: selectedSubject.name,
        chapterName: selectedChapter.name,
        questions: json.data.questions,
      });
      setQuestionIndex(0);
      resetSubjectiveAnswer();
      setOpenSubjectId(null);
    } catch {
      toast.error('Questions could not be generated.');
    } finally {
      setLoading(false);
    }
  }

  async function startPractice() {
    if (selectedModes.length === 1) {
      const selectedMode = selectedModes[0]!;
      if (selectedMode === 'mcq') await startMcq();
      else await startSubjective(selectedMode);
      return;
    }
    if (!openSubjectId || !chapterId) return;
    setLoading(true);
    try {
      const { response, json } = await chapterRequest.submit({
        subjectId: openSubjectId,
        chapterId,
        mcqCount: selectedModes.includes('mcq') ? counts.mcq : 0,
        shortCount: selectedModes.includes('short') ? counts.short : 0,
        longCount: selectedModes.includes('long') ? counts.long : 0,
        letterCount: selectedModes.includes('letter') ? counts.letter : 0,
        vocabCount: selectedModes.includes('vocab') ? counts.vocab : 0,
        grammarCount: selectedModes.includes('grammar') ? counts.grammar : 0,
        numericalCount: selectedModes.includes('numerical') ? counts.numerical : 0,
      });
      if (!response.ok || json.status === 'error') {
        chapterQuota.noteResponse(json.quota);
        toast.error(json.error || 'The chapter test could not be built.');
        return;
      }
      sessionStorage.setItem(
        'ilm-ai-resource-test',
        JSON.stringify({ paper: json.data.paper, resourceTitle: json.data.sourceTitle })
      );
      chapterRequest.finish();
      router.push('/full-test');
    } catch {
      toast.error('The chapter test could not be built.');
    } finally {
      setLoading(false);
    }
  }

  async function checkAnswer() {
    if (!currentSubjectiveQuestion || !answer.trim()) {
      toast.error('Write or scan your answer first.');
      return;
    }
    setChecking(true);
    try {
      const res = await fetch('/api/ai/grade-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: currentSubjectiveQuestion.q,
          studentAnswer: answer,
          modelAnswer: currentSubjectiveQuestion.modelAnswer || currentSubjectiveQuestion.keyPoints.join('; '),
          marks: currentSubjectiveQuestion.marks,
        }),
      });
      const json = await res.json();
      if (json.status === 'error') {
        toast.error(json.error);
        return;
      }
      setEvaluation(json.data);
      const earned = Math.max(0, Math.floor(Number(json.data.score) || 0));
      await awardXp(earned);
      if (earned > 0) toast.success(`+${earned} XP`);
    } catch {
      toast.error('The answer could not be checked.');
    } finally {
      setChecking(false);
    }
  }

  function nextSubjectiveQuestion() {
    if (!subjective) return;
    if (questionIndex >= subjective.questions.length - 1) {
      setSubjective(null);
      return;
    }
    setQuestionIndex((index) => index + 1);
    resetSubjectiveAnswer();
  }

  return (
    <>
      {subjective && currentSubjectiveQuestion ? (
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-wide text-violet-400 uppercase">
                {{ short: 'Short Questions', long: 'Long Questions', letter: 'Letters', vocab: 'Vocabulary', grammar: 'Grammar', numerical: 'Numericals' }[subjective.type]}
              </p>
              <h2 className="text-xl font-bold">
                {subjective.subjectName} - {subjective.chapterName}
              </h2>
              <p className="text-muted-foreground text-sm">
                Question {questionIndex + 1} of {subjective.questions.length}
              </p>
            </div>
            <Button variant="outline" onClick={() => setSubjective(null)}>
              Back to Practice
            </Button>
          </div>

          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{currentSubjectiveQuestion.marks} marks</Badge>
                {currentSubjectiveQuestion.guide && (
                  <Badge variant="secondary">{currentSubjectiveQuestion.guide}</Badge>
                )}
              </div>
              <div className="text-lg leading-relaxed font-semibold">
                <AiAnswerRenderer content={currentSubjectiveQuestion.q} card={false} />
              </div>
              <div className="relative">
                <Textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your answer here..."
                  className={cn('min-h-36 pr-12', subjective.type === 'long' && 'min-h-56')}
                />
                <div className="absolute top-2 right-2">
                  <ScanUpload
                    onTextExtracted={(text) => setAnswer((prev) => (prev ? `${prev}\n\n${text}` : text))}
                    trigger={
                      <Button variant="ghost" size="icon-sm" title="Scan answer">
                        <Camera className="h-4 w-4" />
                      </Button>
                    }
                  />
                </div>
              </div>
              <div className="flex flex-wrap justify-between gap-3">
                <p className="text-muted-foreground text-xs">
                  {answer.trim().split(/\s+/).filter(Boolean).length} words
                </p>
                <Button variant="gradient" disabled={checking || !answer.trim()} onClick={checkAnswer}>
                  {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Check with AI
                </Button>
              </div>
            </CardContent>
          </Card>

          {evaluation && (
            <div className="space-y-4">
              <Card>
                <CardContent className="p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-muted-foreground text-sm">Score</p>
                      <p className="text-3xl font-bold text-violet-400">
                        {evaluation.score}/{evaluation.maxScore || currentSubjectiveQuestion.marks}
                      </p>
                    </div>
                    <Button onClick={nextSubjectiveQuestion}>
                      {questionIndex >= subjective.questions.length - 1 ? 'Finish' : 'Next Question'}
                    </Button>
                  </div>
                  <AiAnswerRenderer content={evaluation.feedback} label="AI Feedback" />
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject, index) => (
            <motion.div
              key={subject.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
            >
              <Card
                className="h-full cursor-pointer transition-colors hover:border-violet-500/30"
                onClick={() => openChapters(subject.id)}
              >
                <CardContent className="p-5">
                  <div
                    className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${subject.color}20` }}
                  >
                    <BookOpen className="h-5 w-5" style={{ color: subject.color }} />
                  </div>
                  <h3 className="mb-1 font-semibold">{subject.name}</h3>
                  <p className="text-muted-foreground mb-4 text-xs">
                    {chaptersBySubject[subject.id]?.length || 0} class chapters
                  </p>
                  <Button
                    variant="gradient"
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      openChapters(subject.id);
                    }}
                  >
                    <FileQuestion className="h-3.5 w-3.5" />
                    Choose chapter
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
          {subjects.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon={BookOpen}
                title="No subjects found for your class"
                description="Subjects appear here based on your profile board and class. Check your profile or ask AI Tutor for topic-specific help."
                primaryHref="/settings"
                primaryLabel="Check Profile"
                secondaryHref="/ai-tutor"
                secondaryLabel="Ask AI Tutor"
              />
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {openSubjectId && selectedSubject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-[1px] sm:items-center"
            onClick={() => setOpenSubjectId(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="border-border bg-background my-auto max-h-[86svh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl shadow-black/70"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">{selectedSubject.name} Chapter Test</h3>
                  <p className="text-muted-foreground text-xs">
                    Each attempt presents a fresh selection from this chapter&apos;s approved question bank.
                  </p>
                </div>
                <button onClick={() => setOpenSubjectId(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-5 md:grid-cols-[1fr_260px]">
                <div>
                  <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">Chapter</p>
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                    {chapters.map((chapter) => (
                      <button
                        key={chapter.id}
                        onClick={() => setChapterId(chapter.id)}
                        className={cn(
                          'w-full rounded-lg border p-3 text-left text-sm transition-colors',
                          chapterId === chapter.id
                            ? 'border-violet-500 bg-violet-500/10 text-violet-300'
                            : 'border-border hover:border-violet-500/40'
                        )}
                      >
                        {chapter.name}
                      </button>
                    ))}
                    {chapters.length === 0 && (
                      <EmptyState
                        icon={ListChecks}
                        title="No chapters for this subject yet"
                        description="Only chapters for your selected board and class are shown. Once chapters are added, MCQ, short-answer, and long-answer tests will be available here."
                        className="py-8"
                      />
                    )}
                  </div>
                  {chapterId && (
                    <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm">
                      <p className="font-medium text-emerald-300">Chapter materials ready</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        MCQs, short questions, and long questions are combined automatically.
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
                      Question types
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {([...(['mcq', 'short', 'long'] as PracticeMode[]), ...extraModes]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setSelectedModes((current) =>
                              current.includes(option)
                                ? current.length === 1
                                  ? current
                                  : current.filter((item) => item !== option)
                                : [...current, option]
                            );
                          }}
                          className={cn(
                            'flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold capitalize transition-colors',
                            selectedModes.includes(option)
                              ? 'border-violet-500 bg-violet-500/10 text-violet-300'
                              : 'border-border text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {selectedModes.includes(option) && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {EXTRA_MODE_LABELS[option as keyof typeof EXTRA_MODE_LABELS] || option}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedModes.map(mode => (
                    <div key={mode}>
                    <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
                      Number of {mode === 'mcq' ? 'MCQs' : (EXTRA_MODE_LABELS[mode as keyof typeof EXTRA_MODE_LABELS] || `${mode} questions`)}
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {countOptions(mode).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setCount(mode, option)}
                          className={cn(
                            'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                            counts[mode] === option
                              ? 'border-violet-500 bg-violet-500/10 text-violet-300'
                              : 'border-border text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                    </div>
                  ))}

                  {bankTest && <ChapterQuizQuotaNotice quota={chapterQuota.quota} />}
                  <Button
                    variant="gradient"
                    size="lg"
                    className="w-full"
                    disabled={!chapterId || loading || (bankTest && chapterQuota.exhausted && !chapterRequest.hasPending)}
                    onClick={startPractice}
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                    {loading
                      ? 'Building from chapter sources...'
                      : bankTest && chapterQuota.exhausted && chapterRequest.hasPending
                        ? 'Retry last chapter test'
                        : selectedModes.length > 1
                        ? 'Start combined chapter test'
                        : `Start random ${selectedModes[0]} test`}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
