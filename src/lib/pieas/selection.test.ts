import {describe,it,expect} from 'vitest';
import {PIEAS_COMBINATIONS,mockRequirements,PIEAS_BLUEPRINT,type EntryQuestion,type PIEASSubject} from './official';
import {makeMock,makePractice,normalizeBankQuestion,publicAttempt} from './selection';
import {validateImportItems} from './admin-validation';
const mk=(subject:PIEASSubject,chapter:string,i:number,caseGroupId?:string):EntryQuestion=>({id:subject+chapter+i,subject,chapter,topicId:'11:'+chapter,grade:subject.endsWith('-ssc')?9:11,stem:subject+' '+chapter+' independently worded fixture '+i,options:['a','b','c','d'],correctIndex:0,explanation:'Test explanation',source:'Disposable fixture',difficulty:'easy',...(caseGroupId?{caseGroupId}:{})});
const subjects=[...new Set(PIEAS_COMBINATIONS.flatMap(c=>c.requirements.map(r=>r.subject)))];
const rows=subjects.flatMap(s=>Array.from({length:90},(_,i)=>mk(s,s==='english'?'Vocabulary':['Topic A','Topic B','Topic C'][i%3]!,i,i<6?'pieas-'+s+'-case-'+Math.floor(i/2):undefined)));
const importRow=(fixture:EntryQuestion)=>{const {id,topicId,...item}=fixture;return {...item,rights:'original',rightsEvidence:'Disposable fixture'};};
describe('PIEAS distinct editorial practice variants',()=>{
 it('uses official four variants and no negative marking',()=>{expect(PIEAS_BLUEPRINT).toMatchObject({durationSeconds:10800,editorial:false,officialTiming:true,marksCorrect:1,marksIncorrect:0,essaySeparate:false});expect(PIEAS_COMBINATIONS).toHaveLength(4);expect(mockRequirements('pieas-unknown',100)).toBeNull();expect(mockRequirements('pieas-pre-medical',80)).toBeNull();});
 it('samples exact two practice streams and no duplicated cases',()=>{for(const c of PIEAS_COMBINATIONS)for(let i=0;i<30;i++){const picked=makeMock(rows,c.id,c.defaultCount);expect(picked).toHaveLength(c.defaultCount);for(const r of c.requirements)expect(picked.filter(q=>q.subject===r.subject)).toHaveLength(r.quota);const groups=picked.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(groups).size).toBe(groups.length);}});
 it('fails closed if a required pool is missing',()=>{expect(()=>makeMock(rows.filter(q=>q.subject!=='physics-hssc'),'pieas-pre-engineering')).toThrow(/not enough/i);});
 it('keeps shared case siblings out of scored practice',()=>{const questions=makePractice(rows,'mathematics-hssc',null,30);const groups=questions.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(groups).size).toBe(groups.length);});
 it('accepts only declared subject chapters and standalone English vocabulary',()=>{const fixture={...mk('english','Vocabulary',1),stem:'Which word is closest to concise?'};expect(validateImportItems([importRow(fixture)]).errors).toEqual([]);expect(validateImportItems([importRow({...fixture,chapter:'Synonyms'})]).errors).not.toEqual([]);expect(normalizeBankQuestion({...fixture,correctAnswer:0})).toBeTruthy();});
 it('accepts SSC rows only in SSC pools',()=>{const fixture=mk('mathematics-ssc','Arithmetic',1);expect(validateImportItems([importRow(fixture)]).errors).toEqual([]);expect(validateImportItems([importRow({...fixture,grade:11})]).errors).not.toEqual([]);expect(validateImportItems([importRow({...fixture,subject:'mathematics-hssc'})]).errors).not.toEqual([]);});
 it('validates embedded reading shape, consistent grouping and no external dependencies',()=>{
 const base=mk('english','Reading Comprehension',1,'pieas-eng-p001'),passage='Read the passage: An original self-contained reading passage with enough words and data to test this validated, independent comprehension format.';
 const a={...base,stem:passage+'\n\nQuestion: What does the passage say about the topic?'};
 const b={...base,id:'other',stem:passage+'\n\nQuestion: What theme is emphasized?'};
 expect(validateImportItems([importRow(a),importRow(b)]).errors).toEqual([]);
 expect(validateImportItems([importRow(a),importRow({...b,caseGroupId:'pieas-eng-p002'})]).errors).not.toEqual([]);
 expect(validateImportItems([importRow({...a,stem:'According to the uploaded passage?'})]).errors).not.toEqual([]);
 });
 it('does not expose keys before submission',()=>{const q=rows[0]!;const a={id:'a',mode:'mock',combination:'pieas-pre-engineering',subject:null,topic:null,version:'pieas-2026',status:'in_progress',revision:0,started_at:'2027-01-01',deadline_at:null,completed_at:null,questions:[q],answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null} as const;const pub=publicAttempt({...a,questions:[q]});expect(pub.questions[0]).not.toHaveProperty('correctIndex');expect(pub.questions[0]).not.toHaveProperty('explanation');});
});
