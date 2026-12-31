import 'server-only';

export const QUIZ_LIMIT = 100;
export const STUDY_LIMIT = 500;
export const ROUTINE_LIMIT = 100;
export const STUDY_WINDOW_DAYS = 90;
type Quiz = {subject_id?: string | null; score?: unknown; correct_count?: unknown; incorrect_count?: unknown; skipped_count?: unknown};
type Study = {subject_id?: string | null; date?: unknown; duration?: unknown};
type Routine = {status?: unknown; score?: unknown};
type Subject = {id: string; name: string};

const integer = (value: unknown): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 2147483647 ? value : 0;
const percent = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
const mean = (values: number[]): number | null =>
  values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;
const accuracy = (correct: number, incorrect: number): number | null =>
  correct + incorrect > 0 ? Math.round(100 * correct / (correct + incorrect)) : null;
const minutes = (seconds: number) => Math.round(seconds / 60 * 10) / 10;
const dateKey = (date: unknown): date is string =>
  typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));

export function studyWindow(now: Date) {
  const end = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime());
  start.setUTCDate(start.getUTCDate() - (STUDY_WINDOW_DAYS - 1));
  return {start: start.toISOString().slice(0, 10), end};
}

/** Numeric projections only. Raw records, identifiers, titles, answers and AI
 * predictions are never returned. Missing grades are excluded, not scored zero.
 * Time is seconds in the quiz/planner writers and weekly snapshot job. */
export function buildParentAnalytics(quizzes: Quiz[], studies: Study[], routines: Routine[], subjects: Subject[], now: Date) {
  const window = studyWindow(now);
  const quizRows = quizzes.slice(0, QUIZ_LIMIT);
  const studyRows = studies.slice(0, STUDY_LIMIT).filter(s => dateKey(s.date) && s.date >= window.start && s.date <= window.end);
  const routineRows = routines.slice(0, ROUTINE_LIMIT);
  const names = new Map(subjects.map(s => [s.id, s.name]));
  type Group = {name: string; quizCount: number; scores: number[]; correct: number; incorrect: number; seconds: number};
  const bySubject = new Map<string, Group>();
  const daily = new Map<string, number>();
  const group = (id?: string|null) => {
    const key = id && names.has(id) ? id : '';
    const existing = bySubject.get(key);
    if (existing) return existing;
    const value = {name: names.get(key) || 'Other / unspecified', quizCount:0, scores:[], correct:0, incorrect:0, seconds:0} satisfies Group;
    bySubject.set(key, value);
    return value as Group;
  };
  const scores: number[] = [];
  let correct = 0, incorrect = 0, seconds = 0;
  for (const q of quizRows) {
    const g = group(q.subject_id);
    g.quizCount++;
    const score = percent(q.score);
    if (score !== null) { scores.push(score); g.scores.push(score); }
    const c = integer(q.correct_count), i = integer(q.incorrect_count);
    correct += c; incorrect += i; g.correct += c; g.incorrect += i;
  }
  for (const s of studyRows) {
    const duration = integer(s.duration);
    seconds += duration;
    group(s.subject_id).seconds += duration;
    const date = s.date as string;
    daily.set(date, (daily.get(date) ?? 0) + duration);
  }
  const routineScores: number[] = [];
  let completed=0, pending=0, missed=0, other=0;
  for (const r of routineRows) {
    if (r.status === 'completed') { completed++; const score=percent(r.score); if(score !== null) routineScores.push(score); }
    else if (r.status === 'upcoming') pending++;
    else if (r.status === 'missed') missed++;
    else other++;
  }
  return {
    averageScore:mean(scores), accuracy:accuracy(correct,incorrect),
    studyMinutes:minutes(seconds), studyRecords:studyRows.length, studyTruncated:studies.length > STUDY_LIMIT,
    quizLimit:QUIZ_LIMIT, studyLimit:STUDY_LIMIT, studyWindowDays:STUDY_WINDOW_DAYS,
    subjects:[...bySubject.values()].map(g=>({name:g.name,quizCount:g.quizCount,averageScore:mean(g.scores),accuracy:accuracy(g.correct,g.incorrect),studyMinutes:minutes(g.seconds)})).sort((a,b)=>a.name.localeCompare(b.name)),
    dailyStudy:[...daily.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([date,seconds])=>({date,studyMinutes:minutes(seconds)})),
    routineSummary:{scheduled:routineRows.length,completed,pending,missed,other,averageScore:mean(routineScores),limit:ROUTINE_LIMIT,truncated:routines.length>ROUTINE_LIMIT},
  };
}

