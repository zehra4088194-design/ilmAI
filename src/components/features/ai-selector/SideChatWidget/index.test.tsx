// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {SideChatWidget} from './index';
const io=vi.hoisted(()=>({save:vi.fn(async()=>({error:null}))}));
vi.mock('next/navigation',()=>({usePathname:()=>'/dashboard'}));
vi.mock('@/hooks/auth/useAuth',()=>({useAuth:()=>({user:{id:'owner',role:'teacher',subscriptionTier:'PRO',gradeLevel:'9'}})}));
vi.mock('@/lib/supabase/client',()=>({createClient:()=>({from:()=>{const q:any={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,maybeSingle:async()=>({data:{id:'fixture-conversation',messages:[]},error:null}),upsert:io.save};return q;}})}));
vi.mock('@/components/features/ai-selector/AIProviderSelector',()=>({AIProviderSelector:()=>null}));
vi.mock('@/components/features/ocr/ScanUpload',()=>({ScanUpload:()=>null}));
vi.mock('@/components/features/ai/AiAnswerRenderer',()=>({AiAnswerRenderer:({content}:{content:string})=><div>{content}</div>}));
vi.mock('@/components/features/ai/QuickHelpAnswer/StreamingText',()=>({QuickHelpStreamingText:({content}:{content:string})=><div>{content}</div>}));
beforeEach(()=>{io.save.mockClear();});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
async function openAndSend(){
 render(<SideChatWidget/>);
 fireEvent.click(screen.getByRole('button',{name:'Open quick help chat'}));
 const input=await screen.findByPlaceholderText('Type a quick question...');
 fireEvent.change(input,{target:{value:'Explain chemistry'}});
 fireEvent.keyDown(input,{key:'Enter'});
 await waitFor(()=>expect(io.save).toHaveBeenCalledTimes(1));
 return input;
}
describe('Quick Help usage display refresh',()=>{
 it('emits once only after non-empty successful stream completes',async()=>{
  const usage=vi.fn();window.addEventListener('ilm-ai-credits-changed',usage);
  let controller!:ReadableStreamDefaultController<Uint8Array>;
  try{
   const body=new ReadableStream<Uint8Array>({start(c){controller=c;}});
   vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(body,{headers:{'content-type':'text/plain; charset=utf-8'}})));
   await openAndSend();await act(async()=>controller.enqueue(new TextEncoder().encode('Chemistry reply')));
   expect(usage).not.toHaveBeenCalled();
   await act(async()=>controller.close());await waitFor(()=>expect(usage).toHaveBeenCalledTimes(1));await waitFor(()=>expect(io.save).toHaveBeenCalledTimes(2));
  }finally{window.removeEventListener('ilm-ai-credits-changed',usage);}
 });
 it('does not emit for a failed response',async()=>{
  const usage=vi.fn();window.addEventListener('ilm-ai-credits-changed',usage);
  try{
   vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({error:'Unavailable'}),{status:503,headers:{'content-type':'application/json'}})));
   await openAndSend();await waitFor(()=>expect(io.save).toHaveBeenCalledTimes(2));expect(usage).not.toHaveBeenCalled();
  }finally{window.removeEventListener('ilm-ai-credits-changed',usage);}
 });
});
