import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {PastPapers} from './PastPapers';
const row={exam:'mdcat',body:'UHS',year:2026,version:'A',source_group:'uhs-2026',question_count:180,expected_count:180,distinct_group_count:180,pages:18,paper_url:'https://www.uhs.edu.pk/images/A.pdf',key_url:'https://www.uhs.edu.pk/images/mdcat2026akey-code-A.jpg',key_status:'verified',source_type:'official',syllabus:'current',verification_note:'Official'};
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('past papers student screen',()=>{
 it('groups MDCAT 2026 variants and links original sources safely',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({papers:['A','B','C','D'].map(version=>({...row,version}))})})));
  render(<PastPapers exam="mdcat"/>);
  expect(await screen.findByText('180 distinct questions across 4 versions')).toBeTruthy();
  const links=screen.getAllByRole('link',{name:'Open source ↗'});
  expect(links).toHaveLength(4);expect(links[0]?.getAttribute('target')).toBe('_blank');expect(links[0]?.getAttribute('rel')).toContain('noopener');
  expect(screen.getAllByRole('link',{name:'Official answer key ↗'})).toHaveLength(4);
  expect(screen.queryByRole('button',{name:/start mock/i})).toBeNull();
 });
 it('keeps ECAT demo as reference, not a past paper with a question count',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({papers:[{...row,exam:'ecat',body:'UET',source_group:'demo',source_type:'official_demo',version:'Mock demo',question_count:null,expected_count:null,pages:null,distinct_group_count:null,key_url:null,key_status:'unavailable',paper_url:'https://www.youtube.com/watch?v=dA9OjXeAtkE'}]})})));
  render(<PastPapers exam="ecat"/>);
  expect(await screen.findByText('Official mock demonstration')).toBeTruthy();
  expect(screen.getByText('Reference only; question count not verified')).toBeTruthy();
  expect(screen.queryByRole('link',{name:'Official answer key ↗'})).toBeNull();
 });
});
