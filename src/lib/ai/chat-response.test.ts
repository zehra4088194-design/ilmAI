import { describe, expect, it } from 'vitest';
import { requireChatStream } from './chat-response';
describe('chat response validation',()=>{
  it('handles unexpected HTML proxy errors without JSON syntax errors',async()=>{
    await expect(requireChatStream(new Response('<!DOCTYPE html><h1>Gateway timeout</h1>',{status:502,headers:{'content-type':'text/html'}}))).rejects.toThrow('AI is temporarily unavailable');
  });
  it('blocks HTML returned with a mistaken success status',async()=>{
    await expect(requireChatStream(new Response('<html>Login</html>',{status:200,headers:{'content-type':'text/html'}}))).rejects.toThrow('AI is temporarily unavailable');
  });
  it('preserves a bounded safe JSON error',async()=>{
    await expect(requireChatStream(Response.json({error:'Not enough available AI credits.'},{status:402}))).rejects.toThrow('Not enough available AI credits.');
  });
  it('handles JSON errors sent with a plain-text content type',async()=>{
    await expect(requireChatStream(new Response(JSON.stringify({error:'Billing not configured'}),{status:503,headers:{'content-type':'text/plain'}}))).rejects.toThrow('Billing not configured');
  });
  it('accepts normal streaming plain text without consuming it',async()=>{
    const response=new Response('hello',{headers:{'content-type':'text/plain; charset=utf-8'}});
    await requireChatStream(response);expect(await response.text()).toBe('hello');
  });
});
