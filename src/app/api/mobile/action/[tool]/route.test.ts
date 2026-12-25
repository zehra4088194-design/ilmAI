// @vitest-environment node
import {NextRequest} from 'next/server';
import {describe,it,expect,vi} from 'vitest';
import {GET,POST} from './route';
import {currentMobileClient} from '@/lib/supabase/mobile-context';

vi.mock('server-only',()=>({}));
vi.mock('@supabase/supabase-js',()=>({
  createClient:(_url:string,_key:string,options:{global:{headers:{Authorization:string}}})=>{
    const owner=options.global.headers.Authorization.slice(7);
    return {
      auth:{getUser:async(id:string)=>({
        data:{user:id==='expired'?null:{id,is_anonymous:id==='guest'}},error:null
      })},
      from:(table:string)=>({select:()=>{
        if(table==='profiles')return {eq:()=>({maybeSingle:async()=>owner==='unavailable'?{data:null,error:{message:'offline'}}:{data:{role:'student',grade_level:'GRADE_9',gender:owner==='incomplete'?null:'girl',education_level:'school'},error:null}})};
        if(table==='school_memberships'||table==='college_memberships')return {eq:()=>({eq:async()=>({data:[],error:null})})};
        if(table==='linked_accounts')return (async()=>{await new Promise(resolve=>setTimeout(resolve,owner==='first'?10:1));return {data:[{id:'link',owner_profile_id:owner,linked_full_name:'linked to '+owner}]};})();
        throw Error('Unexpected query');
      }})
    };
  }
}));
vi.mock('@/app/api/admin/users/route',()=>({
  GET:async()=>Response.json({error:'Forbidden'},{status:403})
}));

function read(tool:string,id:string,cookie=false){
  const headers=new Headers({Authorization:'Bearer '+id});
  if(cookie)headers.set('cookie','other=session');
  return GET(new NextRequest('https://study.invalid/api/mobile/action/'+tool,{headers}),{params:Promise.resolve({tool})});
}

describe('Native account and class actions',()=>{
  it('keeps two linked profile requests separate and uncached',async()=>{
    const results=await Promise.all(['first','second','first'].map(id=>read('linked-accounts',id)));
    for(const result of results)expect(result.headers.get('Cache-Control')).toContain('no-store');
    expect(await Promise.all(results.map(async r=>(await r.json()).data.linkedAccounts[0].fullName))).toEqual(['linked to first','linked to second','linked to first']);
    expect(currentMobileClient()).toBeUndefined();
  });
  it('rejects an ambiguous cookie session, expired users and guests',async()=>{
    expect((await read('linked-accounts','first',true)).status).toBe(400);
    expect((await read('competitions','expired')).status).toBe(401);
    expect((await read('quran-groups','guest')).status).toBe(401);
  });
  it('preserves admin authorization and rejects unknown actions',async()=>{
    expect((await read('admin-users','student')).status).toBe(403);
    expect((await read('admin-unknown','student')).status).toBe(404);
  });
  it('requires setup for protected native actions while allowing the completion status and account access',async()=>{
    const incomplete=await read('competitions','incomplete');
    expect(incomplete.status).toBe(403);
    expect(await incomplete.json()).toMatchObject({status:'profile_completion_required'});
    const unavailable=await read('competitions','unavailable');
    expect(unavailable.status).toBe(503);
    const setup=await read('profile-completion','incomplete');
    expect(setup.status).toBe(200);
    expect(await setup.json()).toMatchObject({status:'required',needsClass:false,needsGender:true});
    expect((await read('profile-completion','expired')).status).toBe(401);
    expect((await read('linked-accounts','incomplete')).status).toBe(200);
  });
  it('requires JSON for class tokens',async()=>{
    const req=new NextRequest('https://study.invalid/api/mobile/action/quran-token',{method:'POST',headers:{Authorization:'Bearer student'},body:'text'});
    expect((await POST(req,{params:Promise.resolve({tool:'quran-token'})})).status).toBe(415);
  });
});
