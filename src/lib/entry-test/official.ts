/** UET Lahore’s published 2026 ECAT practice blueprint. This is not a claim about a future intake. */
export const ECAT_SOURCE = 'https://ecat.uet.edu.pk/General/Ecat';
export const ECAT_VERSION = 'uet-ecat-2026';
export const ECAT_DURATION_SECONDS = 100 * 60;
export const ECAT_SUBJECTS = ['math', 'physics', 'chemistry', 'computer-science', 'biology', 'statistics', 'english'] as const;
export type EntrySubject = typeof ECAT_SUBJECTS[number];
export const SUBJECT_LABELS: Record<EntrySubject, string> = {
  math: 'Mathematics', physics: 'Physics', chemistry: 'Chemistry', 'computer-science': 'Computer Science',
  biology: 'Biology', statistics: 'Statistics', english: 'English Language',
};
export const ECAT_COMBINATIONS = [
  { id: 'math-physics-chemistry', label: 'Pre-engineering', subjects: ['math', 'physics', 'chemistry', 'english'] },
  { id: 'math-physics-computer', label: 'ICS: Physics & Computer Science', subjects: ['math', 'physics', 'computer-science', 'english'] },
  { id: 'math-statistics-computer', label: 'ICS: Statistics & Computer Science', subjects: ['math', 'statistics', 'computer-science', 'english'] },
  { id: 'biology-physics-chemistry', label: 'Pre-medical', subjects: ['biology', 'physics', 'chemistry', 'english'] },
  { id: 'math-statistics-physics', label: 'General Science', subjects: ['math', 'statistics', 'physics', 'english'] },
] as const satisfies readonly { id: string; label: string; subjects: readonly EntrySubject[] }[];
export function getCombination(id: unknown) { return ECAT_COMBINATIONS.find(c => c.id === id); }
export function mockQuota(subject: EntrySubject) { return subject === 'english' ? 10 : 30; }
export function eligibleEntryLearner(profile: { role?: unknown; grade_level?: unknown; education_level?: unknown; is_profile_complete?: unknown } | null | undefined) {
  return profile?.role === 'student' && (profile.grade_level === 'GRADE_11' || profile.grade_level === 'GRADE_12') &&
    profile.education_level !== 'university' && profile.is_profile_complete === true;
}
export type EntryQuestion = {
  id: string; subject: EntrySubject; chapter: string; topicId: string; grade: 11 | 12;
  stem: string; options: string[]; correctIndex: number; explanation: string; source: string;
};
export type EntryMode = 'mock' | 'practice';
export type EntryAttempt = {
  id: string; mode: EntryMode; combination: string | null; subject: EntrySubject | null; topic: string | null;
  version: string; status: 'in_progress' | 'completed'; revision: number; started_at: string; deadline_at: string | null;
  completed_at: string | null; questions: EntryQuestion[]; answers: Record<string, number>;
  score: number | null; correct_count: number | null; incorrect_count: number | null; skipped_count: number | null;
};
export type EntryAttemptPublic = Omit<EntryAttempt, 'questions' | 'answers'> & {
  questions: (Pick<EntryQuestion, 'subject' | 'chapter' | 'grade' | 'stem' | 'options'> & { correctIndex?: number; explanation?: string; source?: string })[];
  answers: Record<string, number>; maxMarks: number; serverNow: string;
};
export type EntryTopic = { id: string; subject: EntrySubject; label: string; grade: 11 | 12; count: number };
export type EntryCatalogue = { topics: EntryTopic[]; counts: Record<EntrySubject, number>; textbookBankEnabled: boolean };
