import { questionIdentity } from '@/lib/tests/question-identity';
import { ECAT_SUBJECTS, getCombination, mockQuota, type EntryQuestion, type EntrySubject, type EntryAttempt, type EntryAttemptPublic, type EntryCatalogue } from './official';
import { validDiagnosticMcq, getCorrectOptionIndex, normalizeQuestionOptions } from '@/lib/diagnostic/questions';
import { hasMetaSourceWording } from '@/lib/resources/source-fallback';

const visible = (value: unknown): value is string => typeof value === 'string' && !!value.trim() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(value);
const canonical = (s: string) => s.normalize('NFC').replace(/\s+/gu, ' ').trim();
export function normalizeBankQuestion(raw: { id: string; subject: EntrySubject; chapter: string; topicId: string; grade: 11 | 12; stem: unknown; options: unknown; correctAnswer: unknown; explanation?: unknown; source: string }): EntryQuestion | null {
  if (!visible(raw.stem) || raw.stem.length > 2200 || hasMetaSourceWording(raw.stem) || !validDiagnosticMcq(raw.options, raw.correctAnswer)) return null;
  const options = normalizeQuestionOptions(raw.options).map(s => s.trim());
  if (options.some(s => !visible(s) || s.length > 1000)) return null;
  const correctIndex = getCorrectOptionIndex(raw.options, raw.correctAnswer);
  if (correctIndex === null) return null;
  return { id: raw.id, subject: raw.subject, chapter: raw.chapter, topicId: raw.topicId, grade: raw.grade, stem: raw.stem,
    options, correctIndex, explanation: visible(raw.explanation) ? raw.explanation.slice(0, 4000) : '', source: raw.source };
}
/** Same normalized stem with conflicting options/keys is held, never silently resolved. */
export function deduplicateBank(rows: EntryQuestion[]): EntryQuestion[] {
  const groups = new Map<string, EntryQuestion[]>();
  for (const item of rows) {
    const key = `${item.subject}:${questionIdentity(item.stem, item.options)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  const result: EntryQuestion[] = [];
  for (const group of groups.values()) {
    const first = group[0]!;
    const fingerprint = (q: EntryQuestion) => JSON.stringify([q.options.map(canonical).sort(), canonical(q.options[q.correctIndex] ?? '')]);
    if (group.every(q => fingerprint(q) === fingerprint(first))) result.push(first);
  }
  return result;
}

function shuffle<T>(values: T[], random = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
/** Distribute over years and chapters where available. Option order is intentionally kept to
 * preserve source MCQs such as 'both A and B', and answers are never exposed before submission. */
export function distributedQuestions(pool: EntryQuestion[], count: number, seen = new Set<string>(), random = Math.random) {
  const grades = new Map<number, Map<string, EntryQuestion[]>>();
  for (const question of pool) {
    if (!grades.has(question.grade)) grades.set(question.grade, new Map());
    const topics = grades.get(question.grade)!;
    if (!topics.has(question.topicId)) topics.set(question.topicId, []);
    topics.get(question.topicId)!.push(question);
  }
  const buckets = shuffle([...grades.values()], random).map(topics => shuffle([...topics.values()].map(items => shuffle(items, random)), random));
  const result: EntryQuestion[] = [];
  const offsets = buckets.map(() => 0);
  while (result.length < count && buckets.some(t => t.some(q => q.length))) {
    for (let g = 0; g < buckets.length && result.length < count; g++) {
      const topics = buckets[g]!;
      for (let n = 0; n < topics.length; n++) {
        const topic = topics[offsets[g]! % topics.length]!;
        offsets[g] = offsets[g]! + 1;
        let picked = false;
        while (topic.length) {
          const q = topic.pop()!;
          const key = questionIdentity(q.stem, q.options);
          if (!key || seen.has(key)) continue;
          seen.add(key); result.push(q); picked = true; break;
        }
        if (picked) break;
      }
    }
  }
  return result;
}
export function makeMock(pool: EntryQuestion[], combinationId: string, random = Math.random) {
  const combination = getCombination(combinationId);
  if (!combination) throw new Error('Select a valid ECAT subject combination.');
  const seen = new Set<string>();
  const selected: EntryQuestion[] = [];
  for (const subject of combination.subjects) {
    const quota = mockQuota(subject);
    const questions = distributedQuestions(pool.filter(q => q.subject === subject), quota, seen, random);
    if (questions.length !== quota) throw new Error(`Not enough verified questions for ${subject}. Need ${quota}; available ${questions.length}.`);
    selected.push(...questions);
  }
  return selected;
}
export function makePractice(pool: EntryQuestion[], subject: EntrySubject, topic: string | null, count: number, random = Math.random) {
  const questions = distributedQuestions(pool.filter(q => q.subject === subject && (!topic || q.topicId === topic)), count, new Set(), random);
  if (questions.length !== count) throw new Error(`Not enough verified questions in this selection. Need ${count}; available ${questions.length}.`);
  return questions;
}
export function catalogueFor(pool: EntryQuestion[], textbookBankEnabled: boolean): EntryCatalogue {
  const counts = Object.fromEntries(ECAT_SUBJECTS.map(s => [s, 0])) as EntryCatalogue['counts'];
  const topics = new Map<string, EntryCatalogue['topics'][number]>();
  for (const q of pool) {
    counts[q.subject]++;
    const key = `${q.subject}:${q.topicId}`;
    const topic = topics.get(key);
    if (topic) topic.count++;
    else topics.set(key, { id: q.topicId, subject: q.subject, label: q.chapter, grade: q.grade, count: 1 });
  }
  return { topics: [...topics.values()].sort((a,b) => a.grade - b.grade || a.label.localeCompare(b.label)), counts, textbookBankEnabled };
}
/** Explicit public projection: do not spread database rows or question objects. */
export function publicAttempt(row: EntryAttempt, serverNow = new Date().toISOString()): EntryAttemptPublic {
  const completed = row.status === 'completed';
  return {
    id: row.id, mode: row.mode, combination: row.combination, subject: row.subject, topic: row.topic, version: row.version,
    status: row.status, revision: row.revision, started_at: row.started_at, deadline_at: row.deadline_at, completed_at: row.completed_at,
    questions: row.questions.map(q => ({ subject: q.subject, chapter: q.chapter, grade: q.grade, stem: q.stem, options: q.options,
      ...(completed ? { correctIndex: q.correctIndex, explanation: q.explanation, source: q.source } : {}) })),
    answers: row.answers, score: completed ? row.score : null, correct_count: completed ? row.correct_count : null,
    incorrect_count: completed ? row.incorrect_count : null, skipped_count: completed ? row.skipped_count : null,
    maxMarks: row.questions.length * (row.mode === 'mock' ? 4 : 1), serverNow,
  };
}
