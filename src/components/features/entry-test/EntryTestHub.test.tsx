import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
const nav=vi.hoisted(()=>({tab:null as string|null,replace:vi.fn()}));
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(nav.tab?'tab='+nav.tab:''),useRouter:()=>({replace:nav.replace})}));
import {EntryTestHub} from './EntryTestHub';
import { ECAT_SUBJECTS } from '@/lib/entry-test/official';
const counts=Object.fromEntries(ECAT_SUBJECTS.map(s=>[s,40]));
const question={subject:'math',grade:11,chapter:'Algebra',stem:'What is 2 + 2?',options:['1','4','3','2']};
const baseAttempt={id:'fixture',mode:'practice',subject:'math',combination:null,topic:null,version:'uet-ecat-2026',
 status:'in_progress',revision:0,started_at:new Date().toISOString(),deadline_at:null,completed_at:null,serverNow:new Date().toISOString(),
 questions:Array.from({length:5},(_,i)=>({...question,stem:i===0?question.stem:'Question '+i})),answers:{},maxMarks:5,score:null,correct_count:null,incorrect_count:null,skipped_count:null};
let dashboard:any, attempt:any;
function response(value:unknown){return Promise.resolve({ok:true,json:async()=>value} as Response)}
beforeEach(()=>{
 nav.tab=null;nav.replace.mockClear();
 dashboard={catalogue:{counts,topics:[{subject:'math',grade:11,id:'algebra',label:'Algebra',count:40}],textbookBankEnabled:true,englishPassageGroups:1},attempt:null,history:[],progress:{completed:0,mocks:0,correct:0,incorrect:0,skipped:0,elapsedSeconds:0,subjects:[],chapters:[],streams:[],recentMocks:[]}};
 attempt=structuredClone(baseAttempt);
 vi.stubGlobal('fetch',vi.fn((url:string,init?:RequestInit)=>{
  if(!init?.body) return response(url.includes('action=attempt')?{attempt}:dashboard);
  const body=JSON.parse(String(init.body));
  if(body.action==='answer'){attempt={...attempt,revision:attempt.revision+1,answers:{...attempt.answers,[body.index]:body.option}};}
  if(body.action==='submit'){attempt={...attempt,status:'completed',score:1,correct_count:1,incorrect_count:0,skipped_count:4,questions:attempt.questions.map((q:any)=>({...q,correctIndex:1,explanation:'2 + 2 equals 4.',source:'Fixture'}))};}
  return response({attempt});
 }));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('entry prep UI',()=>{
 it('shows separate entry hub and progress with actual quantities',async()=>{
  render(<EntryTestHub/>);
  expect(await screen.findByText('Subject & chapter practice')).toBeTruthy();
  expect(screen.getByRole('button',{name:'Start 100-minute mock'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'My entry progress'}));
  expect(screen.getByText('Readiness evidence by combination')).toBeTruthy();
  expect(nav.replace).toHaveBeenCalledWith('/entry-test?tab=progress',{scroll:false});
  expect(screen.getByText('No attempts yet.')).toBeTruthy();
 });
 it('direct progress navigation keeps an unfinished attempt saved instead of exposing question keys',async()=>{
  nav.tab='progress';dashboard.attempt=baseAttempt;
  render(<EntryTestHub/>);
  expect(await screen.findByText('Readiness evidence by combination')).toBeTruthy();
  expect(screen.getByRole('button',{name:'Resume attempt'})).toBeTruthy();
  expect(screen.queryByText('Answer review')).toBeNull();
 });
 it('starts, answers, and only reviews the key after submit',async()=>{
  render(<EntryTestHub/>); await screen.findByText('Subject & chapter practice');
  fireEvent.click(screen.getByRole('button',{name:'Start practice'}));
  expect(await screen.findByText('What is 2 + 2?')).toBeTruthy();
  expect(screen.queryByText('Answer review')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/B\. 4/}));
  expect(await screen.findByRole('heading',{name:/Question 2 of 5: Question 1/})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Previous'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:/B\. 4/})).toHaveAttribute('aria-pressed','true'));
  const buttons=screen.getAllByRole('button',{name:/submit/i});fireEvent.click(buttons[0]!);
  const confirm=await screen.findByRole('button',{name:/submit/i});fireEvent.click(confirm);
  expect(await screen.findByText('Answer review')).toBeTruthy();
  expect(screen.getByText('2 + 2 equals 4.')).toBeTruthy();
 });
 it('renders a shared paragraph without displaying solution fields during the test',async()=>{
  const passage='Synthetic fixture paragraph for rendering only. '.repeat(3);
  dashboard.attempt={...baseAttempt,mode:'mock',combination:'math-physics-chemistry',subject:null,questions:[{...question,subject:'english',chapter:'Fixture comprehension',passageText:passage}],maxMarks:400};
  render(<EntryTestHub/>);
  expect(await screen.findByText('English comprehension passage')).toBeTruthy();
  expect(screen.getByText(passage.trim())).toBeTruthy();
  expect(screen.queryByText('Answer review')).toBeNull();
 });
 it('disables an incomplete mock rather than making partial paper',async()=>{
  dashboard.catalogue={...dashboard.catalogue,englishPassageGroups:0};
  render(<EntryTestHub/>);expect(await screen.findByRole('button',{name:'Start 100-minute mock'})).toBeDisabled();
 });
});
describe('mock timing choices',()=>{
 it.each([45,180])('submits custom %s minutes',async(minutes)=>{
  render(<EntryTestHub/>);await screen.findByText('Subject & chapter practice');
  fireEvent.change(screen.getByLabelText('Mock timing'),{target:{value:'custom'}});
  fireEvent.change(screen.getByLabelText(/Custom minutes/),{target:{value:String(minutes)}});
  fireEvent.click(screen.getByRole('button',{name:'Start '+minutes+'-minute mock'}));
  await waitFor(()=>expect(vi.mocked(fetch).mock.calls.some(([,init])=>init?.body&&JSON.parse(String(init.body)).durationMinutes===minutes)).toBe(true));
 });
 it('keeps official default and submits untimed explicitly, rejecting invalid custom',async()=>{
  render(<EntryTestHub/>);await screen.findByText('Subject & chapter practice');
  expect(screen.getByRole('button',{name:'Start 100-minute mock'})).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Mock timing'),{target:{value:'custom'}});
  fireEvent.change(screen.getByLabelText(/Custom minutes/),{target:{value:'0'}});
  expect(screen.getByRole('button',{name:'Enter valid custom minutes'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Mock timing'),{target:{value:'untimed'}});
  fireEvent.click(screen.getByRole('button',{name:'Start untimed mock'}));
  await waitFor(()=>expect(vi.mocked(fetch).mock.calls.some(([,init])=>init?.body&&JSON.parse(String(init.body)).durationMinutes===null)).toBe(true));
 });
 it.each([45,180,100,null])('shows persisted duration %s for resumed attempts',async(minutes)=>{
  const now=Date.now();
  dashboard.attempt={...baseAttempt,mode:'mock',subject:null,combination:'math-physics-chemistry',started_at:new Date(now-1000).toISOString(),deadline_at:minutes===null?null:new Date(now-1000+minutes*60000).toISOString(),serverNow:new Date(now).toISOString()};
  render(<EntryTestHub/>);
  expect(await screen.findByText(minutes===null?'Untimed':minutes===100?'Official timing · 100 minutes':'Custom timing · '+minutes+' minutes')).toBeTruthy();
 });
});
