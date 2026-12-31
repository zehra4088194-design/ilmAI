/** PMDC stated the 2025 syllabus applies to MDCAT 2026. No claim for 2027. */
export { ENTRY_MAX_CUSTOM_MINUTES } from '@/lib/entry-test/official';
export const MDCAT_VERSION='pmdc-mdcat-2026';
export const MDCAT_SOURCE='https://pmdc.pk/Documents/Syllabus/Uniform%20Curriculum%20MDCAT-2025%20%20Final%20%2826-05-2025%29.pdf';
export const MDCAT_SUBJECTS=['biology','chemistry','physics','english','logical-reasoning'] as const;
export type MDCATSubject=typeof MDCAT_SUBJECTS[number];
export const SUBJECT_LABELS:Record<MDCATSubject,string>={biology:'Biology',chemistry:'Chemistry',physics:'Physics',english:'English','logical-reasoning':'Logical Reasoning'};
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export const QUOTAS:Record<MDCATSubject,number>={biology:81,chemistry:45,physics:36,english:9,'logical-reasoning':9};
export const DIFFICULTY_QUOTAS:Record<Difficulty,number>={easy:27,moderate:126,difficult:27};
export const MDCAT_BLUEPRINT={version:MDCAT_VERSION,examCode:'mdcat',durationSeconds:10800,questions:180,marksCorrect:1,marksIncorrect:0,marksBlank:0,quotas:QUOTAS,difficultyQuotas:DIFFICULTY_QUOTAS,source:MDCAT_SOURCE} as const;
export const MDCAT_COMBINATIONS=[{id:'mdcat',label:'Medical & Dental',subjects:MDCAT_SUBJECTS}] as const;
export function getCombination(id:unknown){return id==='mdcat'?MDCAT_COMBINATIONS[0]:undefined;}
export function mockQuota(s:MDCATSubject){return QUOTAS[s];}
export type EntryQuestion = {
  id: string; subject: MDCATSubject; chapter: string; topicId: string; grade: 11 | 12;
  stem: string; options: string[]; correctIndex: number; explanation: string; source: string;
  difficulty: Difficulty;
};
export type EntryMode = 'mock' | 'practice';
export type EntryAttempt = {
  id: string; mode: EntryMode; combination: string | null; subject: MDCATSubject | null; topic: string | null;
  version: string; status: 'in_progress' | 'completed'; revision: number; started_at: string; deadline_at: string | null;
  completed_at: string | null; questions: EntryQuestion[]; answers: Record<string, number>;
  score: number | null; correct_count: number | null; incorrect_count: number | null; skipped_count: number | null;
};
export type EntryAttemptPublic = Omit<EntryAttempt, 'questions' | 'answers'> & {
  questions: (Pick<EntryQuestion, 'subject' | 'chapter' | 'grade' | 'stem' | 'options'> & { correctIndex?: number; explanation?: string; source?: string; difficulty?:Difficulty })[];
  answers: Record<string, number>; maxMarks: number; serverNow: string;
};
export type EntryTopic = { id: string; subject: MDCATSubject; label: string; grade: 11 | 12; count: number };
export type EntryCatalogue = { topics: EntryTopic[]; counts: Record<MDCATSubject, number>; textbookBankEnabled: boolean; mockReady:boolean; difficultyCounts:Record<MDCATSubject,Record<Difficulty,number>> };
