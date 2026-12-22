// @vitest-environment node
import {readFileSync} from 'node:fs';
import {NextRequest} from 'next/server';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/mobile-context',()=>({
 authenticateMobile:async()=>null,
 inMobileContext:()=>{throw Error('An anonymous request entered a handler');},
 mobileJson:(body:unknown,status:number)=>Response.json(body,{status})
}));
import * as routes from '@/app/api/mobile/action/[tool]/route';
const source=readFileSync('src/app/api/mobile/action/[tool]/route.ts','utf8');
const actions=[...source.matchAll(/['"](GET|POST|PATCH) ([\w-]+)['"]\s*:/g)].map(m=>[m[1],m[2]]);
it.each(actions)('%s %s rejects anonymous access before touching data',async(method,tool)=>{
 const fn=routes[method as 'GET'|'POST'|'PATCH'];
 const response=await fn(new NextRequest('https://example.test/api/mobile/action/'+tool,{method}),{params:Promise.resolve({tool})});
 expect(response.status).toBe(401);
 expect(await response.json()).toEqual({error:'Login required'});
});
