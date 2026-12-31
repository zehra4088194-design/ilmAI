import { MDCAT_SUBJECTS, DIFFICULTIES, QUOTAS, DIFFICULTY_QUOTAS, type Difficulty, type EntryQuestion, type MDCATSubject, type EntryAttempt, type EntryAttemptPublic, type EntryCatalogue } from './official';
import { validDiagnosticMcq, getCorrectOptionIndex, normalizeQuestionOptions } from '@/lib/diagnostic/questions';
import { hasMetaSourceWording } from '@/lib/resources/source-fallback';

const visible = (value: unknown): value is string => typeof value === 'string' && !!value.trim() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(value);
const canonical = (s: string) => s.normalize('NFC').replace(/\s+/gu, ' ').trim();
const identity=(s:string)=>canonical(s).toLowerCase().replace(/[?؟]+$/u,'').trim();
export function normalizeBankQuestion(raw: { id: string; subject: MDCATSubject; chapter: string; topicId: string; grade: 11 | 12; stem: unknown; options: unknown; correctAnswer: unknown; explanation?: unknown; source: string; difficulty:Difficulty }): EntryQuestion | null {
  if(!visible(raw.stem)||raw.stem.length>2200||hasMetaSourceWording(raw.stem)||!validDiagnosticMcq(raw.options,raw.correctAnswer)||!DIFFICULTIES.includes(raw.difficulty)||!MDCAT_SUBJECTS.includes(raw.subject))return null;
  const options = normalizeQuestionOptions(raw.options).map(s => s.trim());
  if (options.some(s => !visible(s) || s.length > 1000)) return null;
  const correctIndex = getCorrectOptionIndex(raw.options, raw.correctAnswer);
  if (correctIndex === null||!visible(raw.explanation)||!visible(raw.source)||!visible(raw.chapter)||![11,12].includes(raw.grade)) return null;
  return { id: raw.id, subject: raw.subject, chapter: raw.chapter, topicId: raw.topicId, grade: raw.grade, stem: raw.stem,
    options, correctIndex, explanation: visible(raw.explanation) ? raw.explanation.slice(0, 4000) : '', source: raw.source,difficulty:raw.difficulty };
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
    const fingerprint = (q: EntryQuestion) => JSON.stringify([q.subject,q.difficulty,q.options.map(canonical).sort(), canonical(q.options[q.correctIndex] ?? '')]);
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
          const key = identity(q.stem);
          if (!key || seen.has(key)) continue;
          seen.add(key); result.push(q); picked = true; break;
        }
        if (picked) break;
      }
    }
  }
  return result;
}
// Exact bipartite max flow; counts alone cannot guarantee a feasible combination of the
// subject and difficulty requirements. Residual links let choices be reallocated.
export function mockAllocationFromCounts(counts:EntryCatalogue['difficultyCounts']):number[][]|null {
 const n=10, sink=9, cap=Array.from({length:n},()=>Array<number>(n).fill(0));
 MDCAT_SUBJECTS.forEach((subject,i)=>{
  cap[0]![i+1]=QUOTAS[subject];
  DIFFICULTIES.forEach((difficulty,j)=>{
   cap[i+1]![j+6]=counts[subject][difficulty];
  });
 });
 DIFFICULTIES.forEach((d,j)=>{cap[j+6]![sink]=DIFFICULTY_QUOTAS[d];});
 const residual=cap.map(r=>[...r]);let flow=0;
 for(;;){
  const prev=Array<number>(n).fill(-1);prev[0]=0;const queue=[0];
  for(let i=0;i<queue.length&&prev[sink]===-1;i++){
   const u=queue[i]!;
   for(let v=1;v<n;v++)if(prev[v]===-1&&residual[u]![v]!>0){prev[v]=u;queue.push(v);}
  }
  if(prev[sink]===-1)break;
  let add=Infinity;
  for(let v=sink;v!==0;v=prev[v]!)add=Math.min(add,residual[prev[v]!]![v]!);
  for(let v=sink;v!==0;v=prev[v]!){const u=prev[v]!;residual[u]![v]=residual[u]![v]!-add;residual[v]![u]=residual[v]![u]!+add;}
  flow+=add;
 }
 return flow===180?MDCAT_SUBJECTS.map((_,i)=>DIFFICULTIES.map((_,j)=>cap[i+1]![j+6]!-residual[i+1]![j+6]!)):null;
}
const newDifficultyCounts=()=>Object.fromEntries(MDCAT_SUBJECTS.map(s=>[s,{easy:0,moderate:0,difficult:0}])) as EntryCatalogue['difficultyCounts'];
export function mockAllocation(pool:EntryQuestion[]):number[][]|null{
 const counts=newDifficultyCounts();
 for(const q of deduplicateBank(pool))counts[q.subject][q.difficulty]++;
 return mockAllocationFromCounts(counts);
}
export function makeMock(pool:EntryQuestion[],combination:string,random=Math.random) {
 if(combination!=='mdcat')throw Error('Invalid MDCAT mock selection.');
 const safe=deduplicateBank(pool),allocation=mockAllocation(safe);
 if(!allocation)throw Error('Not enough reviewed questions to meet both subject and difficulty quotas.');
 const seen=new Set<string>(),result:EntryQuestion[]=[];
 MDCAT_SUBJECTS.forEach((subject,i)=>{
  const section=DIFFICULTIES.flatMap((difficulty,j)=>distributedQuestions(safe.filter(q=>q.subject===subject&&q.difficulty===difficulty),allocation[i]![j]!,seen,random));
  if(section.length!==QUOTAS[subject])throw Error('Reviewed questions cannot fulfill this section without duplicates.');
  result.push(...shuffle(section,random));
 });
 return result;
}
export function makePractice(pool: EntryQuestion[], subject: MDCATSubject, topic: string | null, count: number, random = Math.random) {
  const questions = distributedQuestions(pool.filter(q => q.subject === subject && (!topic || q.topicId === topic)), count, new Set(), random);
  if (questions.length !== count) throw new Error(`Not enough verified questions in this selection. Need ${count}; available ${questions.length}.`);
  return questions;
}
export type BankCount={subject:MDCATSubject;chapter:string;topic_id:string;grade:11|12;difficulty:Difficulty;count:number};
export function catalogueFromCounts(rows:BankCount[]):EntryCatalogue{
 const counts=Object.fromEntries(MDCAT_SUBJECTS.map(s=>[s,0])) as EntryCatalogue['counts'];
 const difficultyCounts=newDifficultyCounts();
 const topics=new Map<string,EntryCatalogue['topics'][number]>();
 for(const r of rows){
  if(!MDCAT_SUBJECTS.includes(r.subject)||!DIFFICULTIES.includes(r.difficulty)||![11,12].includes(r.grade)||!Number.isSafeInteger(r.count)||r.count<1||!r.topic_id||!r.chapter)throw Error('Invalid MDCAT catalogue count.');
  counts[r.subject]+=r.count;difficultyCounts[r.subject][r.difficulty]+=r.count;
  const key=r.subject+':'+r.topic_id,topic=topics.get(key);
  if(topic){if(topic.grade!==r.grade)throw Error('Conflicting MDCAT topic metadata.');topic.count+=r.count;if(r.chapter.localeCompare(topic.label)<0)topic.label=r.chapter;}
  else topics.set(key,{id:r.topic_id,subject:r.subject,label:r.chapter,grade:r.grade,count:r.count});
 }
 return {topics:[...topics.values()].sort((a,b)=>a.grade-b.grade||a.label.localeCompare(b.label)),counts,difficultyCounts,mockReady:!!mockAllocationFromCounts(difficultyCounts),textbookBankEnabled:false};
}
export function catalogueFor(pool:EntryQuestion[]):EntryCatalogue{
 return catalogueFromCounts(deduplicateBank(pool).map(q=>({subject:q.subject,chapter:q.chapter,topic_id:q.topicId,grade:q.grade,difficulty:q.difficulty,count:1})));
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
    maxMarks: row.questions.length, serverNow,
  };
}
