import {describe,it,expect} from 'vitest';
import {NAT_COMBINATIONS,NAT_VARIANTS,NAT_SUBJECTS,getCombination,COMMON_REQUIREMENTS,type NATSubject,type EntryQuestion} from './official';
import {makeMock,makePractice,publicAttempt,normalizeBankQuestion,catalogueFromCounts,completePassageGroups} from './selection';
import {validateImportItems} from './admin-validation';
export const fixtureFor=(id:string):EntryQuestion[]=>{
 const c=getCombination(id)!;
 return c.requirements.flatMap(r=>Array.from({length:r.quota},(_,i)=>({id:r.subject+':'+r.chapter+':'+i,subject:r.subject,chapter:r.chapter||'Fixture',topicId:'11:'+(r.chapter||'Fixture').toLowerCase(),grade:11 as const,stem:r.subject+' '+r.chapter+' unique fixture '+i,options:['one','two','three','four'],correctIndex:0,explanation:'Fixture only',source:'Synthetic fixture',difficulty:'easy' as const,...(r.chapter==='Comprehension'?{passageId:'original-passage',passageText:'A synthetic original paragraph for test verification only. '.repeat(2),passagePosition:i+1}:{})})));
};
describe('NAT-I exact official variants',()=>{
 it('six published variants, two exclusive NAT-IA choices, 16 subject keys',()=>{
  expect(NAT_VARIANTS).toHaveLength(6);expect(NAT_COMBINATIONS).toHaveLength(7);expect(NAT_SUBJECTS).toHaveLength(16);expect(getCombination('nat-ia')).toBeUndefined();
  expect(COMMON_REQUIREMENTS.map(r=>r.quota)).toEqual([5,3,4,5,3,12,8,13,4,3]);expect(getCombination('nat-ics')!.requirements.filter(r=>r.subject==='computer-science').map(r=>r.quota)).toEqual([4,3,3]);
 });
 it.each(NAT_COMBINATIONS.map(c=>c.id))('selects exact quotas for %s without invented difficulty quota',id=>{
  const pool=fixtureFor(id),result=makeMock(pool,id,()=>0.3);expect(result).toHaveLength(90);expect(result.every(q=>q.difficulty==='easy')).toBe(true);
  for(const r of getCombination(id)!.requirements)expect(result.filter(q=>q.subject===r.subject&&(!r.chapter||q.chapter===r.chapter))).toHaveLength(r.quota);
  const passage=result.filter(q=>q.passageId);expect(passage.map(q=>q.passagePosition)).toEqual([1,2,3,4,5]);
  expect(new Set(passage.map(q=>q.passageId)).size).toBe(1);
 });
 it('does not make partial or mixed passage mock, excludes passages from standalone drills',()=>{
  const pool=fixtureFor('nat-ie');expect(()=>makeMock(pool.filter(q=>q.passagePosition!==5),'nat-ie')).toThrow();
  const alternate=pool.map(q=>q.passagePosition===5?{...q,passageId:'mixed'}:q);
  expect(()=>makeMock(alternate,'nat-ie')).toThrow();
  expect(makePractice(pool,'english',null,5).every(q=>!q.passageId)).toBe(true);
  expect(makePractice(pool,'english','11:comprehension',5).map(q=>q.passagePosition)).toEqual([1,2,3,4,5]);
  expect(()=>makePractice(pool,'english','11:comprehension',10)).toThrow();
 });
 it('uses exact chapter counts for readiness, not subject total',()=>{
  const pool=fixtureFor('nat-ie');const countRows=pool.map(q=>({subject:q.subject,chapter:q.chapter,topic_id:q.topicId,grade:q.grade,count:1}));
  // Aggregate as SQL catalogue returns grouped metadata.
  const map=new Map<string,typeof countRows[number]>();for(const r of countRows){const k=r.subject+':'+r.topic_id;const prev=map.get(k);if(prev)prev.count++;else map.set(k,{...r});}
  const result=catalogueFromCounts([...map.values()],1);expect(result.mockReady['nat-ie']).toBe(true);expect(result.mockReady['nat-im']).toBe(false);
  expect(catalogueFromCounts([...map.values()],0).mockReady['nat-ie']).toBe(false);
 });
 it('redacts keys and explanations until completed',()=>{
  const question=fixtureFor('nat-ie')[0]!;
  const a={id:'attempt',mode:'practice' as const,combination:null,subject:'english' as const,topic:null,version:'nts-nat-i',status:'in_progress' as const,revision:0,started_at:'2026-01-01',deadline_at:null,completed_at:null,questions:[question],answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null};
  expect(publicAttempt(a).questions[0]).not.toHaveProperty('correctIndex');expect(publicAttempt({...a,status:'completed'}).questions[0]).toHaveProperty('correctIndex',0);
 });
 it('strict admin validation requires original five-linked comprehension and exact chapter keys',()=>{
  const group=fixtureFor('nat-ie').filter(q=>q.passageId).map(({id,topicId,...q})=>({...q,rights:'original',rightsEvidence:'Original disposable fixture'}));
  expect(validateImportItems(group).errors).toHaveLength(0);
  expect(validateImportItems(group.slice(0,4)).errors.length).toBeGreaterThan(0);
  expect(validateImportItems([...group.slice(0,4),{...group[4],passagePosition:1}]).errors.length).toBeGreaterThan(0);
  expect(validateImportItems([{...group[0],subject:'physics'}]).errors.length).toBeGreaterThan(0);
  expect(validateImportItems([{...group[0],rights:'licensed'}]).errors.length).toBeGreaterThan(0);
  expect(completePassageGroups(fixtureFor('nat-ie'))).toHaveLength(1);
 });
});
