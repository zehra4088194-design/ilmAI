import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const f=vi.hoisted(()=>({budget:vi.fn(),fetch:vi.fn()}));
vi.mock('@/lib/rate-limit',()=>({checkProviderDailyLimit:f.budget}));
vi.mock('@/lib/ai/runtime-settings',()=>({getAiRuntimeSettings:async()=>({groq:{mode:'rotation',keyNumber:1},gemini:{mode:'rotation',keyNumber:1},openrouter:{mode:'rotation',keyNumber:1}})}));
import {gatewayChat,isUsableAiResponse} from './gateway';
beforeEach(()=>{vi.resetAllMocks();vi.stubGlobal('fetch',f.fetch);f.budget.mockResolvedValue({success:true});});
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('Study gateway response and routing diagnostics',()=>{
  it('accepts a valid one-character mathematical or MCQ answer',()=>{
    expect(isUsableAiResponse('4')).toBe(true);expect(isUsableAiResponse('A')).toBe(true);
    expect(isUsableAiResponse('ب')).toBe(true);
    for(const text of ['',' ','!','<!DOCTYPE html><div>Error</div>','{"error":"failed"}','Service unavailable'])expect(isUsableAiResponse(text)).toBe(false);
  });
  it('does not waste fallback budget on a valid short primary response',async()=>{
    f.fetch.mockResolvedValue(Response.json({text:'4',providerUsed:'groq',modelUsed:'openai/gpt-oss-20b'}));
    const reply=await gatewayChat({provider:'groq',tier:'mini',messages:[{role:'user',content:'2+2'}]});
    expect(reply.text).toBe('4');expect(reply.fallbackTriggered).toBe(false);expect(f.fetch).toHaveBeenCalledTimes(1);
    expect(f.budget).toHaveBeenCalledExactlyOnceWith('groqFast');
  });
  it('skips an exhausted OpenRouter budget and uses a permitted Groq result',async()=>{
    f.budget.mockImplementation(async(b:string)=>({success:b!=='openRouter'}));
    f.fetch.mockResolvedValue(Response.json({text:'Gravity attracts objects.',providerUsed:'groq',modelUsed:'openai/gpt-oss-20b'}));
    const reply=await gatewayChat({provider:'advanced',tier:'mini',messages:[{role:'user',content:'Synthetic exercise'}]});
    expect(reply.providerUsed).toBe('groq');expect(reply.fallbackTriggered).toBe(true);
    expect(f.fetch).toHaveBeenCalledTimes(1);expect(JSON.parse(f.fetch.mock.calls[0][1].body).provider).toBe('groq');
    expect(f.budget.mock.calls.map(c=>c[0])).toEqual(['openRouter','groqFast']);
  });
  it('does not call an alternate provider for a single-provider scan explanation',async()=>{
    vi.spyOn(console,'warn').mockImplementation(()=>{});
    f.fetch.mockResolvedValue(Response.json({error:'provider unavailable'},{status:503}));
    await expect(gatewayChat({provider:'groq',tier:'medium',allowProviderFallback:false,messages:[{role:'user',content:'synthetic page text'}]})).rejects.toMatchObject({status:503});
    expect(f.fetch).toHaveBeenCalledTimes(1);
    expect(f.budget).toHaveBeenCalledExactlyOnceWith('groqLarge');
  });
  it('distinguishes primary provider HTTP failure from fallback budget exhaustion without logging raw text',async()=>{
    const log=vi.spyOn(console,'warn').mockImplementation(()=>{});
    f.budget.mockImplementation(async(b:string)=>({success:b!=='openRouter'}));
    f.fetch.mockImplementation(async(_url:string,options:any)=>{
      const provider=JSON.parse(options.body).provider;
      if(provider==='groq')return Response.json({error:'untrusted provider text'}, {status:503});
      if(provider==='gemini')return Response.json({text:'<!DOCTYPE html>'});
      throw new Error('sensitive arbitrary error');
    });
    await expect(gatewayChat({provider:'groq',tier:'mini',messages:[{role:'user',content:'synthetic test'}]})).rejects.toMatchObject({status:429});
    expect(log).toHaveBeenCalledWith('[study-ai-routing] exhausted',{
      provider:'groq',tier:'mini',outcomes:[
        {provider:'groq',stage:'gateway',status:503},{provider:'gemini',stage:'response',status:502},
        {provider:'deepseek',stage:'gateway',status:null},{provider:'advanced',stage:'budget',status:429},
      ]});
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/untrusted provider text|sensitive arbitrary error|synthetic test/);
  });
});
