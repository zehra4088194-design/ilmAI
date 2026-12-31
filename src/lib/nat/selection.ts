import { NAT_SUBJECTS, DIFFICULTIES, NAT_COMBINATIONS, getCombination, validChapter, type Requirement, type Difficulty, type EntryQuestion, type NATSubject, type EntryAttempt, type EntryAttemptPublic, type EntryCatalogue } from './official';
import { validDiagnosticMcq, getCorrectOptionIndex, normalizeQuestionOptions } from '@/lib/diagnostic/questions';
import { hasMetaSourceWording } from '@/lib/resources/source-fallback';

const visible = (value: unknown): value is string => typeof value === 'string' && !!value.trim() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(value);
const canonical = (s: string) => s.normalize('NFC').replace(/\s+/gu, ' ').trim();
const identity=(s:string)=>canonical(s).toLowerCase().replace(/[?؟]+$/u,'').trim();
export function normalizeBankQuestion(raw: { id: string; subject: NATSubject; chapter: string; topicId: string; grade: 11 | 12; stem: unknown; options: unknown; correctAnswer: unknown; explanation?: unknown; source: string; difficulty:Difficulty;passageId?:string;passageText?:string;passagePosition?:number }): EntryQuestion | null {
  const passage=raw.subject==='english'&&raw.chapter==='Comprehension';
  if(passage?(!visible(raw.passageId)||!visible(raw.passageText)||raw.passageText.length<80||raw.passageText.length>4000||!Number.isInteger(raw.passagePosition)||raw.passagePosition!<1||raw.passagePosition!>5):raw.passageId!==undefined||raw.passageText!==undefined||raw.passagePosition!==undefined)return null;
  if(!validChapter(raw.subject,raw.chapter)||!visible(raw.stem)||raw.stem.length>2200||hasMetaSourceWording(passage?raw.stem.replace(/\b(?:the )?(passage|text)\b/gi,'paragraph').replace(/\bwhich (?:option|statement) is (?:correct|supported) (?:by|according to)\b/gi,'which statement'):raw.stem)||!validDiagnosticMcq(raw.options,raw.correctAnswer)||!DIFFICULTIES.includes(raw.difficulty)||!NAT_SUBJECTS.includes(raw.subject))return null;
  const options = normalizeQuestionOptions(raw.options).map(s => s.trim());
  if (options.some(s => !visible(s) || s.length > 1000)) return null;
  const correctIndex = getCorrectOptionIndex(raw.options, raw.correctAnswer);
  if (correctIndex === null||!visible(raw.explanation)||!visible(raw.source)||!visible(raw.chapter)||![11,12].includes(raw.grade)) return null;
  return { id: raw.id, subject: raw.subject, chapter: raw.chapter, topicId: raw.topicId, grade: raw.grade, stem: raw.stem,
    options, correctIndex, explanation: visible(raw.explanation) ? raw.explanation.slice(0, 4000) : '', source: raw.source,difficulty:raw.difficulty,...(passage?{passageId:raw.passageId,passageText:raw.passageText,passagePosition:raw.passagePosition}:{}) };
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
    const fingerprint = (q: EntryQuestion) => JSON.stringify([q.subject,q.chapter,q.passageId,q.passagePosition,q.passageText,q.difficulty,q.options.map(canonical).sort(), canonical(q.options[q.correctIndex] ?? '')]);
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

export function completePassageGroups(pool:EntryQuestion[]):EntryQuestion[][]{
 const groups=new Map<string,EntryQuestion[]>();
 for(const q of pool)if(q.passageId){if(!groups.has(q.passageId))groups.set(q.passageId,[]);groups.get(q.passageId)!.push(q);}
 return [...groups.values()].flatMap(g=>{
  const rows=[...g].sort((a,b)=>(a.passagePosition??0)-(b.passagePosition??0)),first=rows[0];
  return first&&rows.length===5&&new Set(rows.map(q=>q.id)).size===5&&new Set(rows.map(q=>identity(q.stem))).size===5&&rows.every((q,i)=>q.subject==='english'&&q.chapter==='Comprehension'&&q.passageText===first.passageText&&q.grade===first.grade&&q.passagePosition===i+1)?[rows]:[];
 });
}
const matching=(q:EntryQuestion,r:Requirement)=>q.subject===r.subject&&(r.chapter===null||q.chapter===r.chapter);
export function makeMock(pool:EntryQuestion[],combination:string,random=Math.random){
 const c=getCombination(combination);if(!c)throw Error('Invalid NAT-I variant.');
 const safe=deduplicateBank(pool),seen=new Set<string>(),result:EntryQuestion[]=[];
 for(const r of c.requirements){
  if(r.subject==='english'&&r.chapter==='Comprehension'){
   const groups=completePassageGroups(safe).filter(g=>g.every(q=>!seen.has(identity(q.stem))));
   const group=shuffle(groups,random)[0];if(!group)throw Error('Full NAT-I mock requires a complete English passage with five linked questions.');
   group.forEach(q=>seen.add(identity(q.stem)));result.push(...group);
  }else{
   const selected=distributedQuestions(safe.filter(q=>!q.passageId&&matching(q,r)),r.quota,seen,random);
   if(selected.length!==r.quota)throw Error('Not enough reviewed questions for '+r.subject+(r.chapter?' · '+r.chapter:'')+'.');
   result.push(...selected);
  }
 }
 if(result.length!==90)throw Error('Invalid NAT-I mock quotas.');return result;
}
export function makePractice(pool:EntryQuestion[],subject:NATSubject,topic:string|null,count:number,random=Math.random){
 const rows=deduplicateBank(pool).filter(q=>q.subject===subject&&(!topic||q.topicId===topic));
 if(subject==='english'&&topic?.endsWith(':comprehension')){
  if(count!==5)throw Error('Comprehension practice requires five linked questions.');
  const group=shuffle(completePassageGroups(rows),random)[0];if(!group)throw Error('No complete reviewed passage.');return group;
 }
 const selected=distributedQuestions(rows.filter(q=>!q.passageId),count,new Set(),random);
 if(selected.length!==count)throw Error('Not enough reviewed questions.');return selected;
}
export type BankCount={subject:NATSubject;chapter:string;topic_id:string;grade:11|12;count:number};
export function catalogueFromCounts(rows:BankCount[],passageGroups:number):EntryCatalogue{
 const counts=Object.fromEntries(NAT_SUBJECTS.map(s=>[s,0])) as EntryCatalogue['counts'],topics:EntryCatalogue['topics']=[];
 for(const r of rows){
  if(!NAT_SUBJECTS.includes(r.subject)||![11,12].includes(r.grade)||!Number.isSafeInteger(r.count)||r.count<1||!r.topic_id||!r.chapter||!validChapter(r.subject,r.chapter))throw Error('Invalid NAT-I catalogue count.');
  counts[r.subject]+=r.count;topics.push({id:r.topic_id,subject:r.subject,label:r.chapter,grade:r.grade,count:r.count});
 }
 const requirements=Object.fromEntries(NAT_COMBINATIONS.map(c=>[c.id,c.requirements.map(r=>({...r,count:r.chapter==='Comprehension'&&r.subject==='english'?passageGroups*5:rows.filter(q=>q.subject===r.subject&&(r.chapter===null||q.chapter===r.chapter)).reduce((n,q)=>n+q.count,0)}))]));
 const mockReady=Object.fromEntries(Object.entries(requirements).map(([id,r])=>[id,r.every(v=>v.count>=v.quota)]));
 return {counts,topics:topics.sort((a,b)=>a.grade-b.grade||a.label.localeCompare(b.label)),requirements,mockReady,passageGroups};
}
export function publicAttempt(row:EntryAttempt,serverNow=new Date().toISOString()):EntryAttemptPublic{
 const completed=row.status==='completed';
 return {id:row.id,mode:row.mode,combination:row.combination,subject:row.subject,topic:row.topic,version:row.version,status:row.status,revision:row.revision,started_at:row.started_at,deadline_at:row.deadline_at,completed_at:row.completed_at,questions:row.questions.map(q=>({subject:q.subject,chapter:q.chapter,grade:q.grade,stem:q.stem,options:q.options,...(q.passageId?{passageId:q.passageId,passageText:q.passageText,passagePosition:q.passagePosition}:{}),...(completed?{correctIndex:q.correctIndex,explanation:q.explanation,source:q.source,difficulty:q.difficulty}:{})})),answers:row.answers,score:completed?row.score:null,correct_count:completed?row.correct_count:null,incorrect_count:completed?row.incorrect_count:null,skipped_count:completed?row.skipped_count:null,maxMarks:row.questions.length,serverNow};
}
