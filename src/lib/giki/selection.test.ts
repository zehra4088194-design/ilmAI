import {describe,it,expect} from 'vitest';
import {GIKI_COMBINATIONS,GIKI_CHAPTERS,mockRequirements,GIKI_BLUEPRINT,type EntryQuestion,type GIKISubject} from './official';
import {makeMock,makePractice,normalizeBankQuestion,publicAttempt} from './selection';
import {validateImportItems} from './admin-validation';
const mk=(subject:GIKISubject,chapter:string,i:number,caseGroupId?:string):EntryQuestion=>({id:subject+chapter+i,subject,chapter,topicId:'11:'+chapter,grade:11,stem:subject+' '+chapter+' independently worded fixture '+i,options:['a','b','c','d'],correctIndex:0,explanation:'Test explanation',source:'Disposable fixture',difficulty:'easy',...(caseGroupId?{caseGroupId}:{})});
const subjects=[...new Set(GIKI_COMBINATIONS.flatMap(c=>c.requirements.map(r=>r.subject)))];
const rows=subjects.flatMap(s=>Array.from({length:60},(_,i)=>mk(s,s==='english'?'Vocabulary':GIKI_CHAPTERS[s][i%GIKI_CHAPTERS[s].length]!,i,i<6?'giki-'+s+'-case-'+Math.floor(i/2):undefined)));
const importRow=(fixture:EntryQuestion)=>{const {id,topicId,...item}=fixture;return {...item,rights:'original',rightsEvidence:'Disposable fixture'};};
describe('GIKI distinct editorial practice variants',()=>{
 it('does not assert official timing or scoring',()=>{expect(GIKI_BLUEPRINT).toMatchObject({durationSeconds:0,editorial:true,officialTiming:false,marksCorrect:1,marksIncorrect:0,essaySeparate:false});expect(GIKI_COMBINATIONS).toHaveLength(2);expect(mockRequirements('giki-unknown',80)).toBeNull();expect(mockRequirements('giki-management',80)).toBeNull();});
 it('samples exact two practice streams and no duplicated cases',()=>{for(const c of GIKI_COMBINATIONS)for(let i=0;i<30;i++){const picked=makeMock(rows,c.id,c.defaultCount);expect(picked).toHaveLength(c.defaultCount);for(const r of c.requirements)expect(picked.filter(q=>q.subject===r.subject)).toHaveLength(r.quota);const groups=picked.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(groups).size).toBe(groups.length);}});
 it('fails closed if a required pool is missing',()=>{expect(()=>makeMock(rows.filter(q=>q.subject!=='physics'),'giki-engineering-computing')).toThrow(/not enough/i);});
 it('keeps shared case siblings out of scored practice',()=>{const questions=makePractice(rows,'mathematics',null,30);const groups=questions.flatMap(q=>q.caseGroupId?[q.caseGroupId]:[]);expect(new Set(groups).size).toBe(groups.length);});
 it('accepts only declared subject chapters and standalone English vocabulary',()=>{const fixture={...mk('english','Vocabulary',1),stem:'Which word is closest to concise?'};expect(validateImportItems([importRow(fixture)]).errors).toEqual([]);expect(validateImportItems([importRow({...fixture,chapter:'Synonyms'})]).errors).not.toEqual([]);expect(normalizeBankQuestion({...fixture,correctAnswer:0})).toBeTruthy();});
 it('accepts the official Management Miscellaneous category',()=>{const fixture=mk('management-mathematics','Miscellaneous',1);expect(validateImportItems([importRow(fixture)]).errors).toEqual([]);});
 it('validates embedded reading shape, consistent grouping and no external dependencies',()=>{
 const base=mk('english','Reading Comprehension',1,'giki-eng-p001'),passage='Read the passage: An original self-contained reading passage with enough words and data to test this validated, independent comprehension format.';
 const a={...base,stem:passage+'\n\nQuestion: What does the passage say about the topic?'};
 const b={...base,id:'other',stem:passage+'\n\nQuestion: What theme is emphasized?'};
 expect(validateImportItems([importRow(a),importRow(b)]).errors).toEqual([]);
 expect(validateImportItems([importRow(a),importRow({...b,caseGroupId:'giki-eng-p002'})]).errors).not.toEqual([]);
 expect(validateImportItems([importRow({...a,stem:'According to the uploaded passage?'})]).errors).not.toEqual([]);
 });
 it('does not expose keys before submission',()=>{const q=rows[0]!;const a={id:'a',mode:'mock',combination:'giki-engineering-computing',subject:null,topic:null,version:'giki-2027-practice',status:'in_progress',revision:0,started_at:'2027-01-01',deadline_at:null,completed_at:null,questions:[q],answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null} as const;const pub=publicAttempt({...a,questions:[q]});expect(pub.questions[0]).not.toHaveProperty('correctIndex');expect(pub.questions[0]).not.toHaveProperty('explanation');});
});
