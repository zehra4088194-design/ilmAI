import {PIEAS_SUBJECTS,DIFFICULTIES,PIEAS_COMBINATIONS,getCombination,mockRequirements,validCaseGroupId,validChapter,validGrade,type PIEASGrade,type Difficulty,type EntryQuestion,type PIEASSubject,type EntryAttempt,type EntryAttemptPublic,type EntryCatalogue} from './official';
import { validDiagnosticMcq, getCorrectOptionIndex, normalizeQuestionOptions } from '@/lib/diagnostic/questions';
import { hasMetaSourceWording } from '@/lib/resources/source-fallback';

export function isEmbeddedReading(raw:{subject:PIEASSubject;chapter:string;stem:unknown;caseGroupId?:string}){
 if(raw.subject!=='english'||raw.chapter!=='Reading Comprehension'||typeof raw.stem!=='string'||!/^pieas-eng-p[0-9]{3}$/.test(raw.caseGroupId||''))return false;
 const halves=raw.stem.split(/\n\s*\n/);return halves.length===2&&halves[0].startsWith('Read the passage: ')&&halves[0].length>=100&&halves[1].trim().length>=8&&!/\b(?:uploaded|attached)\b/i.test(halves[1]);
}
const visible = (value: unknown): value is string => typeof value === 'string' && !!value.trim() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(value);
const canonical = (s: string) => s.normalize('NFC').replace(/\s+/gu, ' ').trim();
const identity=(s:string)=>canonical(s).toLowerCase().replace(/[?؟]+$/u,'').trim();
export function normalizeBankQuestion(raw: { id: string; subject: PIEASSubject; chapter: string; topicId: string; grade:PIEASGrade; stem: unknown; options: unknown; correctAnswer: unknown; explanation?: unknown; source: string; difficulty:Difficulty;caseGroupId?:string }): EntryQuestion | null {
  if(!validChapter(raw.subject,raw.chapter)||(raw.caseGroupId!==undefined&&!validCaseGroupId(raw.caseGroupId))||!visible(raw.stem)||raw.stem.length>2200||(hasMetaSourceWording(raw.stem)&&!isEmbeddedReading(raw))||(raw.subject==='english'&&raw.chapter==='Reading Comprehension'&&!isEmbeddedReading(raw))||!validDiagnosticMcq(raw.options,raw.correctAnswer)||!DIFFICULTIES.includes(raw.difficulty)||!PIEAS_SUBJECTS.includes(raw.subject))return null;
  const options = normalizeQuestionOptions(raw.options).map(s => s.trim());
  if (options.some(s => !visible(s) || s.length > 1000)) return null;
  const correctIndex = getCorrectOptionIndex(raw.options, raw.correctAnswer);
  if (correctIndex === null||!visible(raw.explanation)||!visible(raw.source)||!visible(raw.chapter)||!validGrade(raw.subject,raw.grade)) return null;
  return { id: raw.id, subject: raw.subject, chapter: raw.chapter, topicId: raw.topicId, grade: raw.grade, stem: raw.stem,
    options, correctIndex, explanation: visible(raw.explanation) ? raw.explanation.slice(0, 4000) : '', source: raw.source,difficulty:raw.difficulty,...(raw.caseGroupId?{caseGroupId:raw.caseGroupId}:{}) };
}
/** Same normalized stem with conflicting options/keys is held, never silently resolved. */
export function deduplicateBank(rows: EntryQuestion[]): EntryQuestion[] {
  const groups = new Map<string, EntryQuestion[]>();
  for (const item of rows) {
    const key = identity(item.stem);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  const result: EntryQuestion[] = [];
  for (const group of groups.values()) {
    const first = group[0]!;
    const fingerprint = (q: EntryQuestion) => JSON.stringify([q.subject,q.chapter,q.grade,q.caseGroupId,q.difficulty,q.options.map(canonical).sort(), canonical(q.options[q.correctIndex] ?? '')]);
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
export function distributedQuestions(pool: EntryQuestion[], count: number, seen = new Set<string>(), random = Math.random, seenCases = new Set<string>()) {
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
          const key = identity(q.stem);
          if (!key || seen.has(key) || (q.caseGroupId && seenCases.has(q.caseGroupId))) continue;
          if(q.caseGroupId)seenCases.add(q.caseGroupId);
          seen.add(key); result.push(q); picked = true; break;
        }
        if (picked) break;
      }
    }
  }
  return result;
}
export function makeMock(pool:EntryQuestion[],combination:string,count?:number,random=Math.random){
 const requirements=mockRequirements(combination,count);if(!requirements)throw Error('Invalid PIEAS variant or official mock count.');
 const safe=deduplicateBank(pool),seen=new Set<string>(),seenCases=new Set<string>(),result:EntryQuestion[]=[];
 for(const r of requirements){
  const items=distributedQuestions(safe.filter(q=>q.subject===r.subject&&(r.chapter===null||q.chapter===r.chapter)),r.quota,seen,random,seenCases);
  if(items.length!==r.quota)throw Error('Not enough independent reviewed questions for '+r.subject+'.');
  result.push(...items);
 }
 if(result.length!==requirements.reduce((n,r)=>n+r.quota,0))throw Error('Invalid PIEAS mock quotas.');return result;
}
export function makePractice(pool:EntryQuestion[],subject:PIEASSubject,topic:string|null,count:number,random=Math.random){
 const selected=distributedQuestions(deduplicateBank(pool).filter(q=>q.subject===subject&&(!topic||q.topicId===topic)),count,new Set(),random);
 if(selected.length!==count)throw Error('Not enough independent reviewed questions.');return selected;
}
export type BankCount={subject:PIEASSubject;chapter:string;topic_id:string;grade:PIEASGrade;count:number;independent_count:number};
export function catalogueFromCounts(rows:BankCount[],subjectCounts:Partial<Record<PIEASSubject,number>>):EntryCatalogue{
 const counts=Object.fromEntries(PIEAS_SUBJECTS.map(s=>[s,0])) as EntryCatalogue['counts'];
 const independentCounts={...counts},topics:EntryCatalogue['topics']=[];
 for(const r of rows){
  if(!PIEAS_SUBJECTS.includes(r.subject)||!validGrade(r.subject,r.grade)||!Number.isSafeInteger(r.count)||r.count<1||!Number.isSafeInteger(r.independent_count)||r.independent_count<1||r.independent_count>r.count||!r.topic_id||!r.chapter||!validChapter(r.subject,r.chapter))throw Error('Invalid PIEAS catalogue.');
  counts[r.subject]+=r.count;
  topics.push({id:r.topic_id,subject:r.subject,label:r.chapter,grade:r.grade,count:r.count,independentCount:r.independent_count});
 }
 for(const subject of PIEAS_SUBJECTS){const n=subjectCounts[subject]??0;if(!Number.isSafeInteger(n)||n<0||n>counts[subject])throw Error("Invalid PIEAS independent count.");independentCounts[subject]=n;}
 const requirements=Object.fromEntries(PIEAS_COMBINATIONS.map(c=>[c.id,c.requirements.map(r=>({...r,count:r.chapter===null?independentCounts[r.subject]:rows.filter(b=>b.subject===r.subject&&b.chapter===r.chapter).reduce((n,b)=>n+b.independent_count,0)}))]));
 const mockReady=Object.fromEntries(Object.entries(requirements).map(([id,r])=>[id,r.every(v=>v.count>=v.quota)]));
 return {counts,independentCounts,topics:topics.sort((a,b)=>a.grade-b.grade||a.label.localeCompare(b.label)),requirements,mockReady};
}
/** Explicit public projection: do not spread database rows or question objects. */
export function publicAttempt(row: EntryAttempt, serverNow = new Date().toISOString()): EntryAttemptPublic {
  const completed = row.status === 'completed';
  return {
    id: row.id, mode: row.mode, combination: row.combination, subject: row.subject, topic: row.topic, version: row.version,
    status: row.status, revision: row.revision, started_at: row.started_at, deadline_at: row.deadline_at, completed_at: row.completed_at,
    questions: row.questions.map(q => ({ subject: q.subject, chapter: q.chapter, grade: q.grade, stem: q.stem, options: q.options,

      ...(completed ? { correctIndex: q.correctIndex, explanation: q.explanation, source: q.source,difficulty:q.difficulty } : {}) })),
    answers: row.answers, score: completed ? row.score : null, correct_count: completed ? row.correct_count : null,
    incorrect_count: completed ? row.incorrect_count : null, skipped_count: completed ? row.skipped_count : null,
    maxMarks: row.questions.length, serverNow,marksIncorrect:0,
  };
}
