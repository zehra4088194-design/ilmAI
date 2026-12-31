import { describe, expect, it } from 'vitest';
import { ECAT_COMBINATIONS, ECAT_SUBJECTS, eligibleEntryLearner, type EntryQuestion, type EntryAttempt } from './official';
import { catalogueFor, completePassageGroups, deduplicateBank, makeMock, makePractice, normalizeBankQuestion, publicAttempt } from './selection';

const pool:EntryQuestion[]=ECAT_SUBJECTS.flatMap(subject=>Array.from({length:40},(_,i)=>({
 id:subject+'-'+i,subject,topicId:subject+'-'+(i%4),chapter:'Unit '+(i%4),grade:i<20?11:12,stem:subject+' question '+i,
 options:['A','B','C','D'],correctIndex:i%4,explanation:'Explanation',source:'Fixture source',
})));

const groups=['alpha','beta'].map(group=>Array.from({length:10},(_,i):EntryQuestion=>({
 id:group+'-'+i,subject:'english',topicId:'fixture-group',chapter:'Fixture passage',grade:11,stem:'Synthetic '+group+' question '+i,
 options:['Fixture A','Fixture B','Fixture C','Fixture D'],correctIndex:i%4,explanation:'Fixture explanation',source:'Fixture question source',
 passageId:group,passageText:('Synthetic placeholder paragraph '+group+' for group selection only. ').repeat(3),passageSource:'Private fixture source '+group,passagePosition:i+1
})));
describe('Entry test selection, privacy and eligibility',()=>{
 it.each(ECAT_COMBINATIONS)('constructs exact official quota $id',combination=>{
   const selected=makeMock(pool,combination.id,groups);
   expect(selected).toHaveLength(100);expect(new Set(selected.map(q=>q.id)).size).toBe(100);
   for(const subject of combination.subjects)expect(selected.filter(q=>q.subject===subject)).toHaveLength(subject==='english'?10:30);
    const english=selected.filter(q=>q.subject==='english');expect(new Set(english.map(q=>q.passageId)).size).toBe(1);expect(english.map(q=>q.passagePosition)).toEqual([1,2,3,4,5,6,7,8,9,10]);
   expect(new Set(selected.filter(q=>q.subject===combination.subjects[0]).map(q=>q.grade)).size).toBe(2);
 });
 it('standalone English stock cannot satisfy full mock',()=>expect(()=>makeMock(pool,ECAT_COMBINATIONS[0].id,[])).toThrow('comprehension passage'));
 it('fails closed if a group is incomplete or mixed',()=>{
  expect(completePassageGroups(groups[0]!.slice(0,9))).toHaveLength(0);
  expect(completePassageGroups([...groups[0]!.slice(0,9),groups[1]![9]!])).toHaveLength(0);
  expect(completePassageGroups([...groups[0]!.slice(0,9),{...groups[0]![9]!,passageText:'tampered'}])).toHaveLength(0);
  expect(()=>makeMock(pool.filter(q=>q.subject!=='physics'),ECAT_COMBINATIONS[0].id,groups)).toThrow('Not enough');
 });
 it('standalone English drills never draw linked items',()=>{
  expect(makePractice([...pool,...groups.flat()],'english',null,10).every(q=>!q.passageId)).toBe(true);
 });
 it('limits practice to selected subject and chapter',()=>{
   const questions=makePractice(pool,'physics','physics-0',10);expect(questions).toHaveLength(10);
   expect(questions.every(q=>q.subject==='physics'&&q.topicId==='physics-0')).toBe(true);
   expect(()=>makePractice(pool,'physics','physics-0',20)).toThrow();
 });
 it('does not admit duplicates or conflicting keys',()=>{
   const q=pool[0]!;expect(deduplicateBank([q,{...q,id:'new'}])).toHaveLength(1);
   expect(deduplicateBank([q,{...q,id:'new',correctIndex:3}])).toHaveLength(0);
 });
 it('rejects malformed MCQ',()=>expect(normalizeBankQuestion({...pool[0]!,options:['x','x','y','z'],correctAnswer:0})).toBeNull());
 it('has real availability counts',()=>{const catalogue=catalogueFor(pool,true);expect(catalogue.counts.physics).toBe(40);expect(catalogue.topics.length).toBe(28)});
 it('does not leak private question material until completed',()=>{
   const row:EntryAttempt={id:'a',mode:'mock',combination:ECAT_COMBINATIONS[0].id,subject:null,topic:null,version:'uet-ecat-2026',
   status:'in_progress',revision:0,started_at:'now',deadline_at:'later',completed_at:null,questions:makeMock(pool,ECAT_COMBINATIONS[0].id,groups),answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null};
   const current=publicAttempt(row);expect(current.maxMarks).toBe(400);expect(current.questions[0]).not.toHaveProperty('correctIndex');expect(current.questions[0]).not.toHaveProperty('id');
   expect(current.questions[0]).not.toHaveProperty('source');expect(current.questions[0]).not.toHaveProperty('explanation');
   expect(publicAttempt({...row,status:'completed'}).questions[0]).toHaveProperty('correctIndex');
   const english=current.questions[90]!;expect(english.passageText).toContain('Synthetic placeholder');
   expect(english).not.toHaveProperty('passageId');expect(english).not.toHaveProperty('passageSource');
   expect(english).not.toHaveProperty('correctIndex');
   expect(publicAttempt({...row,status:'completed'}).questions[90]).toHaveProperty('passageSource');
 });
 it('strictly limits eligible learners',()=>{
   const profile={role:'student',grade_level:'GRADE_11',education_level:'college',is_profile_complete:true};expect(eligibleEntryLearner(profile)).toBe(true);
   expect(eligibleEntryLearner({...profile,role:'teacher'})).toBe(false);expect(eligibleEntryLearner({...profile,grade_level:'GRADE_10'})).toBe(true);
   expect(eligibleEntryLearner({...profile,education_level:'university',grade_level:null})).toBe(true);
   expect(eligibleEntryLearner({...profile,grade_level:'GRADE_1'})).toBe(true);expect(eligibleEntryLearner({...profile,role:'admin'})).toBe(false);expect(eligibleEntryLearner({...profile,role:'parent'})).toBe(false);expect(eligibleEntryLearner({...profile,is_profile_complete:false})).toBe(false);
 });
});
