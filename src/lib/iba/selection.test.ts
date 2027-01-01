import {describe,it,expect} from 'vitest';
import {IBA_CHAPTERS,IBA_COMBINATIONS,mockRequirements,IBA_BLUEPRINT,type EntryQuestion,type IBASubject} from './official';
import {makeMock,makePractice,normalizeBankQuestion,publicAttempt} from './selection';
import {validateImportItems} from './admin-validation';
const mk=(subject:IBASubject,chapter:string,i:number,caseGroupId?:string):EntryQuestion=>({id:subject+chapter+i,subject,chapter,topicId:'11:'+chapter,grade:11,stem:subject+' '+chapter+' independently worded fixture '+i,options:['a','b','c','d'],correctIndex:0,explanation:'Test explanation',source:'Disposable fixture',difficulty:'easy',...(caseGroupId?{caseGroupId}:{})});
const subjects=[...new Set(IBA_COMBINATIONS.flatMap(c=>c.requirements.map(r=>r.subject)))];
const rows=IBA_COMBINATIONS[0].requirements.flatMap(r=>Array.from({length:70},(_,i)=>mk(r.subject,r.chapter!,i,i<6?'iba-'+r.subject+'-'+r.chapter+'-case-'+Math.floor(i/2):undefined)));
const importRow=(fixture:EntryQuestion)=>{const {id,topicId,...item}=fixture;return {...item,rights:'original',rightsEvidence:'Disposable fixture'};};
describe('IBA distinct editorial practice variants',()=>{
 it('uses one editorial common UG variant, no official timing or score claim',()=>{expect(IBA_BLUEPRINT).toMatchObject({durationSeconds:0,editorial:true,officialTiming:false,marksCorrect:1,marksIncorrect:0,essaySeparate:false});expect(IBA_COMBINATIONS).toHaveLength(1);expect(mockRequirements('iba-unknown',100)).toBeNull();expect(mockRequirements('iba-undergraduate',80)).toBeNull();});
 it('samples exact eight editorial chapter quotas and no duplicated cases',()=>{for(const c of IBA_COMBINATIONS)for(let i=0;i<30;i++){const picked=makeMock(rows,c.id,c.defaultCount);expect(picked).toHaveLength(c.defaultCount);for(const r of c.requirements)expect(picked.filter(q=>q.subject===r.subject&&q.chapter===r.chapter)).toHaveLength(r.quota);const groups=picked.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(groups).size).toBe(groups.length);}});
 it('fails closed if a required pool is missing',()=>{expect(()=>makeMock(rows.filter(q=>q.chapter!=='Algebra'),'iba-undergraduate')).toThrow(/not enough/i);});
 it('keeps shared case siblings out of scored practice',()=>{const questions=makePractice(rows,'mathematics',null,30);const groups=questions.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(groups).size).toBe(groups.length);});
 it('accepts only declared subject chapters and standalone English vocabulary',()=>{const fixture={...mk('english','Synonyms',1),stem:'Which word is closest to concise?'};expect(validateImportItems([importRow(fixture)]).errors).toEqual([]);expect(validateImportItems([importRow({...fixture,chapter:'Vocabulary'})]).errors).not.toEqual([]);expect(normalizeBankQuestion({...fixture,correctAnswer:0})).toBeTruthy();});
 it('accepts exact official domain labels and only editorial grades 11/12',()=>{const fixture=mk('mathematics','Algebra',1);expect(validateImportItems([importRow(fixture)]).errors).toEqual([]);expect(validateImportItems([importRow({...fixture,grade:9 as any})]).errors).not.toEqual([]);expect(validateImportItems([importRow({...fixture,chapter:'Unsupported topic'})]).errors).not.toEqual([]);});
 it('validates embedded reading shape, consistent grouping and no external dependencies',()=>{
 const base=mk('english','Reading Comprehension',1,'iba-eng-p001'),passage='Read the passage: An original self-contained reading passage with enough words and data to test this validated, independent comprehension format.';
 const a={...base,stem:passage+'\n\nQuestion: What does the passage say about the topic?'};
 const b={...base,id:'other',stem:passage+'\n\nQuestion: What theme is emphasized?'};
 expect(validateImportItems([importRow(a),importRow(b)]).errors).toEqual([]);
 expect(validateImportItems([importRow(a),importRow({...b,caseGroupId:'iba-eng-p002'})]).errors).not.toEqual([]);
 expect(validateImportItems([importRow({...a,stem:'According to the uploaded passage?'})]).errors).not.toEqual([]);
 });
 it('does not expose keys before submission',()=>{const q=rows[0]!;const a={id:'a',mode:'mock',combination:'iba-undergraduate',subject:null,topic:null,version:'iba-2027-practice',status:'in_progress',revision:0,started_at:'2027-01-01',deadline_at:null,completed_at:null,questions:[q],answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null} as const;const pub=publicAttempt({...a,questions:[q]});expect(pub.questions[0]).not.toHaveProperty('correctIndex');expect(pub.questions[0]).not.toHaveProperty('explanation');});
});
