import { describe,it,expect,vi,beforeEach } from 'vitest';
const { getUser, generate }=vi.hoisted(()=>({getUser:vi.fn(),generate:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser}})}));
vi.mock('@/app/api/syllabus/route',()=>({POST:generate}));
import {GET,POST} from './route';
import {NextRequest} from 'next/server';
const request=(body:unknown)=>new NextRequest('http://localhost/api/diagnostic',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
beforeEach(()=>{vi.resetAllMocks();});
describe('diagnostic approved-source gateway',()=>{
 it('rejects unauthenticated GET and POST',async()=>{getUser.mockResolvedValue({data:{user:null}});expect((await GET()).status).toBe(401);expect((await POST(request({bookId:'x',counts:{mcq:5}}))).status).toBe(401);expect(generate).not.toHaveBeenCalled();});
 it('refuses legacy input instead of opening the old source',async()=>{getUser.mockResolvedValue({data:{user:{id:'student'}}});expect((await GET()).status).toBe(409);expect((await POST(request({answers:{}}))).status).toBe(409);expect(generate).not.toHaveBeenCalled();});
 it('delegates explicit approved selection',async()=>{getUser.mockResolvedValue({data:{user:{id:'student'}}});generate.mockResolvedValue(new Response(null,{status:200}));expect((await POST(request({bookId:'x',counts:{mcq:5}}))).status).toBe(200);expect(generate).toHaveBeenCalledOnce();});
});
