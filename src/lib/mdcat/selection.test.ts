import {describe,it,expect} from 'vitest';
import {makeMock,catalogueFor,catalogueFromCounts,makePractice,publicAttempt} from './selection';
import {MDCAT_SUBJECTS,QUOTAS,DIFFICULTIES,DIFFICULTY_QUOTAS,type EntryQuestion,type EntryAttempt} from './official';
import {validateImportItems} from './admin-validation';
const fixtures=()=>MDCAT_SUBJECTS.flatMap(subject=>DIFFICULTIES.flatMap(difficulty=>Array.from({length:QUOTAS[subject]},(_,i):EntryQuestion=>({id:subject+difficulty+i,subject,difficulty,grade:i%2===0?11:12,chapter:'Fixture '+i%3,topicId:(i%2===0?11:12)+':'+i%3,stem:subject+' '+difficulty+' '+i,options:['a','b','c','d'],correctIndex:0,source:'Synthetic only',explanation:'Synthetic only'}))));
describe('MDCAT selection',()=>{
 it('enforces both sets of quotas and unique keys',()=>{
  const qs=makeMock(fixtures(),'mdcat');
  expect(qs).toHaveLength(180);expect(new Set(qs.map(q=>q.stem)).size).toBe(180);
  for(const s of MDCAT_SUBJECTS)expect(qs.filter(q=>q.subject===s)).toHaveLength(QUOTAS[s]);
  for(const d of DIFFICULTIES)expect(qs.filter(q=>q.difficulty===d)).toHaveLength(DIFFICULTY_QUOTAS[d]);
 });
 it('fails closed on missing difficulty even when every subject has sufficient questions',()=>{
  const pool=fixtures().filter(q=>q.difficulty==='moderate');expect(catalogueFor(pool).mockReady).toBe(false);expect(()=>makeMock(pool,'mdcat')).toThrow();
  expect(catalogueFor([]).mockReady).toBe(false);
 });
 it('rejects impossible allocation despite adequate overall and per-subject counts',()=>{
  const counts=[{subject:'biology',difficulty:'moderate',count:81},{subject:'biology',difficulty:'difficult',count:27},
   {subject:'chemistry',difficulty:'moderate',count:45},{subject:'physics',difficulty:'moderate',count:36},
   {subject:'english',difficulty:'easy',count:27},{subject:'logical-reasoning',difficulty:'easy',count:27}] as const;
  const result=catalogueFromCounts(counts.map(r=>({...r,chapter:'Fixture',topic_id:'11:fixture',grade:11})));
  for(const s of MDCAT_SUBJECTS)expect(result.counts[s]).toBeGreaterThanOrEqual(QUOTAS[s]);
  expect(result.mockReady).toBe(false); // easy stock restricted to subjects offering only 18 seats
 });
 it('holds conflicting cross-subject duplicate stems and keeps practice scoped',()=>{
  const pool=fixtures();pool.push({...pool[0]!,subject:'physics'});expect(catalogueFor(pool).counts.biology).toBe(242);
  expect(makePractice(pool,'logical-reasoning','11:2',5).every(q=>q.subject==='logical-reasoning'&&q.topicId==='11:2')).toBe(true);
 });
 it('projects no keys or source before submission and marks at one per item',()=>{
  const row={id:'test',mode:'mock',version:'pmdc-mdcat-2026',status:'in_progress',questions:makeMock(fixtures(),'mdcat'),answers:{},score:null} as EntryAttempt;
  expect(publicAttempt(row).maxMarks).toBe(180);expect(publicAttempt(row).questions[0]).not.toHaveProperty('correctIndex');expect(publicAttempt(row).questions[0]).not.toHaveProperty('source');
  expect(publicAttempt({...row,status:'completed'}).questions[0]).toHaveProperty('correctIndex');
 });
 it('requires valid MDCAT difficulty and provenance in drafts',()=>{
  const {id,topicId,...q}=fixtures()[0]!;void id;void topicId;
  const input={...q,rights:'original',rightsEvidence:'Synthetic fixture'};
  expect(validateImportItems([input]).errors).toHaveLength(0);
  expect(validateImportItems([{...input,difficulty:'unknown'}]).errors).toHaveLength(1);
  expect(validateImportItems([{...input,subject:'math'}]).errors).toHaveLength(1);
 });
});
