// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only',()=>({}));
import {buildParentAnalytics, studyWindow} from './mobile-parent-analytics';
const now=new Date('2026-12-31T10:00:00Z');
describe('bounded family analytics',()=>{
  it('uses 90 calendar days, accurate seconds-to-minutes, real scores and attempted-answer denominators',()=>{
    expect(studyWindow(now)).toEqual({start:'2026-10-03',end:'2026-12-31'});
    const result=buildParentAnalytics(
      [{subject_id:'a',score:80,correct_count:8,incorrect_count:2},{subject_id:'a',score:null,correct_count:0,incorrect_count:0},{subject_id:'b',score:0,correct_count:0,incorrect_count:5}],
      [{subject_id:'a',date:'2026-12-31',duration:600},{subject_id:'b',date:'2026-10-03',duration:900},{subject_id:'a',date:'2026-10-02',duration:9999},{subject_id:'a',date:'2027-01-01',duration:9999}],
      [{status:'completed',score:80},{status:'completed',score:null},{status:'upcoming',score:null},{status:'missed',score:null},{status:'unknown',score:99}],
      [{id:'a',name:'Maths'},{id:'b',name:'Physics'}],now);
    expect(result).toMatchObject({averageScore:40,accuracy:53,studyMinutes:25,studyRecords:2,studyTruncated:false,
      subjects:[{name:'Maths',quizCount:2,averageScore:80,accuracy:80,studyMinutes:10},{name:'Physics',quizCount:1,averageScore:0,accuracy:0,studyMinutes:15}],
      dailyStudy:[{date:'2026-10-03',studyMinutes:15},{date:'2026-12-31',studyMinutes:10}],
      routineSummary:{scheduled:5,completed:2,pending:1,missed:1,other:1,averageScore:80,limit:100,truncated:false}});
    expect(result.subjects.every(s=>!('id' in s))).toBe(true);
  });
  it('distinguishes empty/no grade from genuine zero',()=>{
    const empty=buildParentAnalytics([],[],[],[],now);
    expect(empty.averageScore).toBeNull();expect(empty.accuracy).toBeNull();expect(empty.routineSummary.averageScore).toBeNull();
    const malformed=buildParentAnalytics([{score:'99',correct_count:-1,incorrect_count:0}], [{date:'2026-12-31',duration:-30}], [{status:'completed',score:101}],[],now);
    expect(malformed.averageScore).toBeNull();expect(malformed.studyMinutes).toBe(0);expect(malformed.routineSummary.averageScore).toBeNull();
  });
  it('caps all rows and labels study/routine truncation',()=>{
    const result=buildParentAnalytics(Array.from({length:101},()=>({score:100,correct_count:1,incorrect_count:0})),Array.from({length:501},()=>({date:'2026-12-31',duration:60})),Array.from({length:101},()=>({status:'completed',score:90})),[],now);
    expect(result).toMatchObject({studyRecords:500,studyMinutes:500,studyTruncated:true,subjects:[{name:'Other / unspecified',quizCount:100,studyMinutes:500}],routineSummary:{scheduled:100,completed:100,truncated:true}});
  });
});

