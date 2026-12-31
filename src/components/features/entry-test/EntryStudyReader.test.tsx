import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {EntryStudyReader} from './EntryStudyReader';
const question={id:'q',stem:'Example question',options:['wrong','correct','wrong 2','wrong 3'],correctIndex:1,explanation:'Because it is correct',chapter:'Algebra',grade:11};
let urls:string[];
beforeEach(()=>{
 urls=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  urls.push(url);const p=new URL(url,'https://study.invalid').searchParams;
  if(p.get('action')==='catalogue')return {ok:true,json:async()=>({topics:[{id:'11:algebra',label:'Algebra',subject:'math',grade:11,count:41},{id:'11:bio',label:'Biology',subject:'biology',grade:11,count:20}],englishPassageGroups:2})};
  const part=Number(p.get('part'));
  return {ok:true,json:async()=>({part,parts:3,total:41,questions:[{...question,stem:'Example question '+part}],passage:p.get('kind')==='passage'?'Example passage':null})};
 }));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('notes-like MCQ reader',()=>{
 it('browses chapter Part 1/2/3 with correct answer and explanation, read-only API',async()=>{
  render(<EntryStudyReader exam="ecat"/>);await screen.findByText('Grade 11 · Algebra (41)');
  fireEvent.change(screen.getByLabelText('Chapter / topic'),{target:{value:'11:algebra'}});
  expect(await screen.findByRole('heading',{name:'Part 1 of 3'})).toBeTruthy();
  expect(screen.getByText('Example question 1')).toBeTruthy();expect(screen.getByText('Because it is correct')).toBeTruthy();
  expect(screen.getAllByText(/Correct answer:/)).toHaveLength(1);
  fireEvent.click(screen.getAllByRole('button',{name:'Part 2'})[0]!);
  expect(await screen.findByRole('heading',{name:'Part 2 of 3'})).toBeTruthy();
  expect(screen.getByText('Example question 2')).toBeTruthy();
  expect(urls.every(u=>u.startsWith('/api/entry-test/study?')&&u.includes('exam=ecat'))).toBe(true);
  expect(screen.queryByRole('button',{name:/submit/i})).toBeNull();
 });
 it('keeps ECAT English passage available as a single reading part',async()=>{
  render(<EntryStudyReader exam="ecat"/>);await screen.findByText('Grade 11 · Algebra (41)');
  fireEvent.change(screen.getByLabelText('Subject'),{target:{value:'english'}});
  fireEvent.change(screen.getByLabelText('Chapter / topic'),{target:{value:'__english_passages__'}});
  expect(await screen.findByText('Example passage')).toBeTruthy();expect(urls.at(-1)).toContain('kind=passage');
 });
 it('MDCAT reads separate catalogue, no ECAT math or passage options',async()=>{
  render(<EntryStudyReader exam="mdcat"/>);await screen.findByText('Grade 11 · Biology (20)');
  expect(screen.queryByRole('option',{name:'Mathematics'})).toBeNull();expect(screen.queryByText(/English comprehension passages/)).toBeNull();
  expect(urls[0]).toContain('exam=mdcat');
 });
});
