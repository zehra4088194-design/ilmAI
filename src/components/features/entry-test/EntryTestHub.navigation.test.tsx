// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {EntryTestHub} from './EntryTestHub';
import type {EntryAttemptPublic} from '@/lib/entry-test/official';

vi.mock('next/navigation',()=>({
  useRouter:()=>({replace:vi.fn()}),
  useSearchParams:()=>new URLSearchParams(),
}));
vi.mock('./EntryText',()=>({EntryText:({text}:{text:string})=>text}));

const questions=Array.from({length:3},(_,i)=>({subject:'math' as const,grade:11 as const,chapter:'Practice',stem:'Stem '+(i+1),options:['One','Two','Three','Four']}));
function fixture():EntryAttemptPublic{
 const now=new Date().toISOString();
 return {id:'attempt',mode:'practice',combination:null,subject:'math',topic:null,version:'uet-ecat-2026',status:'in_progress',revision:1,started_at:now,deadline_at:null,completed_at:null,questions,answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null,maxMarks:12,serverNow:now};
}
function response(value:unknown,ok=true){return {ok,json:async()=>value} as Response;}
function deferred(){let resolve!:()=>void;const promise=new Promise<void>(r=>{resolve=r;});return {promise,resolve};}

describe('Entry Test answer navigation',()=>{
 let attempt:EntryAttemptPublic;
 let requests:Record<string,unknown>[];
 let failAnswer:boolean;
 let pending:ReturnType<typeof deferred>|null;
 beforeEach(()=>{
  attempt=fixture();requests=[];failAnswer=false;pending=null;
  vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
    if(url.includes('action=dashboard'))return response({attempt,catalogue:{topics:[],counts:{},textbookBankEnabled:false,englishPassageGroups:0},history:[],progress:{}});
    if(url.includes('action=attempt'))return response({attempt});
    const body=JSON.parse(String(init?.body));requests.push(body);
    if(pending)await pending.promise;
    if(failAnswer){failAnswer=false;return response({error:'Save failed'},false);}
    if(body.revision!==attempt.revision)return response({error:'Stale revision'},false);
    if(body.action==='answer'){
      const answers={...attempt.answers};
      if(body.option===null)delete answers[String(body.index)];
      else answers[String(body.index)]=body.option;
      attempt={...attempt,answers,revision:attempt.revision+1};
    }
    return response({attempt});
  }));
 });
 afterEach(()=>{cleanup();vi.unstubAllGlobals();});
 const heading=(n:number)=>screen.findByRole('heading',{name:new RegExp('Question '+n+' of 3: Stem '+n)});
 const option=(letter:string)=>screen.getByRole('button',{name:new RegExp('^'+letter+'\\.')});
 it('advances only after persisted save, prevents rapid duplicate requests, focuses next question, and never auto-submits',async()=>{
   render(<EntryTestHub/>);await heading(1);
   pending=deferred();
   fireEvent.click(option('A'));fireEvent.click(option('B'));
   expect(requests).toEqual([{action:'answer',id:'attempt',revision:1,index:0,option:0}]);
   await heading(1);
   await act(async()=>{pending!.resolve();pending=null;});
   const next=await heading(2);await waitFor(()=>expect(document.activeElement).toBe(next));
   fireEvent.click(option('A'),{detail:2});
   expect(requests).toHaveLength(1);
   fireEvent.click(option('B'));await heading(3);
   fireEvent.click(option('C'));await waitFor(()=>expect(option('C').getAttribute('aria-pressed')).toBe('true'));
   await heading(3);
   expect(requests.map(r=>[r.action,r.revision,r.index,r.option])).toEqual([['answer',1,0,0],['answer',2,1,1],['answer',3,2,2]]);
   expect(screen.getByRole('button',{name:'Submit test'})).toBeTruthy();
   expect(screen.queryByRole('button',{name:'Confirm submit'})).toBeNull();
 });
 it('Previous allows replacing an earlier saved answer using newest revision; Clear and manual Next still work',async()=>{
   render(<EntryTestHub/>);await heading(1);
   fireEvent.click(option('A'));await heading(2);
   fireEvent.click(screen.getByRole('button',{name:'Previous'}));await heading(1);
   expect(option('A').getAttribute('aria-pressed')).toBe('true');
   fireEvent.click(option('D'));await heading(2);
   expect(requests[1]).toMatchObject({revision:2,index:0,option:3});
   fireEvent.click(screen.getByRole('button',{name:'Previous'}));await heading(1);
   fireEvent.click(screen.getByRole('button',{name:'Clear answer'}));
   await waitFor(()=>expect(option('D').getAttribute('aria-pressed')).toBe('false'));
   await heading(1);
   expect(requests[2]).toMatchObject({revision:3,index:0,option:null});
   fireEvent.click(screen.getByRole('button',{name:'Next'}));await heading(2);
   fireEvent.click(screen.getByRole('button',{name:'Next'}));await heading(3);
   expect(requests).toHaveLength(3);
 });
 it('keeps failed answer on the same question after reloading authoritative state, then can retry',async()=>{
   render(<EntryTestHub/>);await heading(1);failAnswer=true;
   fireEvent.click(option('A'));await screen.findByRole('alert');
   await waitFor(()=>expect((option('A') as HTMLButtonElement).disabled).toBe(false));
   await heading(1);
   expect(option('A').getAttribute('aria-pressed')).toBe('false');
   fireEvent.click(option('B'));await heading(2);
   expect(requests.map(r=>r.revision)).toEqual([1,1]);
 });
 it('supports keyboard selection and persisted answer when revisiting via map',async()=>{
   render(<EntryTestHub/>);await heading(1);
   option('B').focus();
   await userEvent.keyboard('{Enter}');
   await heading(2);
   fireEvent.click(screen.getByRole('button',{name:'Question 1'}));await heading(1);
   expect(option('B').getAttribute('aria-pressed')).toBe('true');
 });
});
