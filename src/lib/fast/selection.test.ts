import {describe,expect,it} from 'vitest';
import {FAST_VARIANTS,FAST_SUBJECTS,mockRequirements,type EntryQuestion,type EntryAttempt} from './official';
import {makeMock,makePractice,publicAttempt} from './selection';
import {validateImportItems} from './admin-validation';
const mk=(subject:EntryQuestion['subject'],n:number,group?:string):EntryQuestion=>({id:subject+n,subject,chapter:'Fixture',topicId:'11:fixture',grade:11,stem:subject+' unique fixture '+n,options:['A choice','B choice','C choice','D choice'],correctIndex:0,explanation:'Fixture explanation',source:'Fixture source',difficulty:'easy',...(group?{caseGroupId:group}:{})});
const pool=FAST_SUBJECTS.flatMap(s=>Array.from({length:120},(_,i)=>mk(s,i,i<8?'fast-'+s+'-case':undefined)));
describe('FAST editorial simulator',()=>{
 it.each(FAST_VARIANTS)('matches $id proportions with each selectable count',v=>{
  for(const n of v.mockCounts){const quotas=mockRequirements(v.id,n)!;expect(quotas.reduce((a,r)=>a+r.quota,0)).toBe(n);const mock=makeMock(pool,v.id,n);expect(mock).toHaveLength(n);for(const r of quotas)expect(mock.filter(q=>q.subject===r.subject)).toHaveLength(r.quota);const g=mock.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(g).size).toBe(g.length);}
 });
 it('fails closed for invalid count and insufficient bank',()=>{expect(()=>makeMock(pool,'fast-business',100)).toThrow();expect(()=>makeMock(pool.slice(0,5),'fast-computing-engineering',40)).toThrow();expect(()=>makePractice(pool.slice(0,5),'english',null,5)).toThrow();});
 it('serializes completed negative mark and hides keys beforehand',()=>{const attempt={id:'a',mode:'mock',combination:'fast-business',subject:null,topic:null,version:'fast-nu-2027-practice',status:'in_progress',revision:0,started_at:'2027-01-01T00:00:00Z',deadline_at:null,completed_at:null,questions:[mk('english',1)],answers:{'0':1},score:-.25,correct_count:0,incorrect_count:1,skipped_count:0} as EntryAttempt;const active=publicAttempt(attempt);expect(active.score).toBeNull();expect(active.marksIncorrect).toBe(-.25);expect(active.questions[0]).not.toHaveProperty('correctIndex');expect(publicAttempt({...attempt,status:'completed'})).toMatchObject({score:-.25,maxMarks:1});});
 it('accepts self-contained reading with correct case ID and blocks external document references',()=>{
 const {id,topicId,...base}=mk('english',1);const reading={...base,chapter:'Reading Comprehension',stem:'Read the passage: A long example of a self-contained original passage with enough detail to independently answer this verified reading question.\n\nAccording to the passage, what is the relevant detail?',caseGroupId:'fast-eng-p001',rights:'original',rightsEvidence:'Original fixture.'};
 expect(validateImportItems([reading]).errors).toEqual([]);expect(validateImportItems([{...reading,stem:reading.stem.replace('According to the passage, what is the relevant detail?','What changed in the revised document?')}]).errors).toEqual([]);expect(validateImportItems([{...reading,caseGroupId:undefined}]).errors.length).toBe(1);expect(validateImportItems([{...reading,stem:'According to the attached document, what is the answer?'}]).errors.length).toBe(1);
 });
});
