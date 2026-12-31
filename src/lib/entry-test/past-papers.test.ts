import {describe,it,expect} from 'vitest';
import {groupPastPapers,pastPaperSchema,safePastPaperUrl,type PastPaper} from './past-papers';
const row:PastPaper={exam:'mdcat',body:'UHS',year:2026,version:'A',source_group:'uhs-2026',question_count:180,expected_count:180,distinct_group_count:180,pages:18,paper_url:'https://www.uhs.edu.pk/images/A.pdf',key_url:'https://www.uhs.edu.pk/images/mdcat2026akey-code-A.jpg',key_status:'verified',source_type:'official',syllabus:'current',verification_note:'Official'};
describe('past-paper metadata',()=>{
 it('only permits HTTPS exact allowlisted source hosts, not arbitrary links',()=>{
  expect(safePastPaperUrl(row.paper_url)).toBe(true);
  for(const u of ['javascript:alert(1)','http://www.uhs.edu.pk/images/A.pdf','https://www.uhs.edu.pk.evil.test/a','https://www.uhs.edu.pk@evil.test/a','https://evil.test/a','https://www.uhs.edu.pk:444/a','https://www.uhs.edu.pk/a?url=https://evil.test','https://www.uhs.edu.pk/a#fragment'])expect(safePastPaperUrl(u)).toBe(false);
 });
 it('only permits the specific official video and accepts reference rows without question counts',()=>{
  expect(safePastPaperUrl('https://www.youtube.com/watch?v=dA9OjXeAtkE')).toBe(true);
  expect(safePastPaperUrl('https://www.youtube.com/watch?v=not-approved')).toBe(false);
  expect(pastPaperSchema.safeParse({...row,exam:'ecat',source_type:'official_demo',question_count:null,expected_count:null,pages:null,distinct_group_count:null,key_url:null,key_status:'unavailable',paper_url:'https://www.youtube.com/watch?v=dA9OjXeAtkE'}).success).toBe(true);
 });
 it('groups all four official 2026 versions without counting 720 unique questions',()=>{
  const groups=groupPastPapers(['A','B','C','D'].map(version=>({...row,version})));
  expect(groups).toHaveLength(1);expect(groups[0].distinctCount).toBe(180);
  expect(groups[0].versions).toHaveLength(4);
 });
 it('never infers distinct count for unverified variants',()=>{
  expect(groupPastPapers([{...row,distinct_group_count:null}])[0].distinctCount).toBeNull();
 });
 it('preserves legacy and partial status and rejects invalid key claims',()=>{
  expect(pastPaperSchema.safeParse({...row,source_type:'partial_scan'}).success).toBe(false);
  expect(pastPaperSchema.safeParse({...row,key_status:'unavailable'}).success).toBe(false);
  expect(pastPaperSchema.safeParse({...row,key_status:'unavailable',key_url:null,source_type:'partial_scan',question_count:null,syllabus:'legacy',year:2023}).success).toBe(true);
  expect(pastPaperSchema.safeParse({...row,questions:[]}).success).toBe(false);
 });
});
