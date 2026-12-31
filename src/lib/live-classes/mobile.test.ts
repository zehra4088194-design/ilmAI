// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const m=vi.hoisted(()=>({uid:'teacher',db:null as any,context:null as any,configured:true,deleteRoom:vi.fn(),notify:vi.fn(),admin:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>m.db,createAdminClient:async()=>m.admin()}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(data:unknown,status=200)=>Response.json(data,{status})}));
vi.mock('./access',()=>({getLiveSessionForViewer:async()=>m.context}));
vi.mock('./livekit',()=>({isLiveClassConfigured:()=>m.configured,getLiveClassRoomServiceClient:()=>({deleteRoom:m.deleteRoom})}));
vi.mock('@/lib/notifications/preferences',()=>({createNotificationsIfEnabled:m.notify}));
import { mobileLiveSession, mobileLiveState } from './mobile';

const classId='11111111-1111-4111-8111-111111111111', sessionId='22222222-2222-4222-8222-222222222222';
const req=(method:string,path:string,body?:unknown)=>new NextRequest('https://study.invalid/api/mobile/action/'+path,{method,...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
function chain(data:any,error:any=null){
  const result={data,error};
  const c:any={select:vi.fn(),eq:vi.fn(),order:vi.fn(),limit:vi.fn(),in:vi.fn(),maybeSingle:vi.fn(async()=>result),single:vi.fn(async()=>result),
    insert:vi.fn(),update:vi.fn(),then:(resolve:(v:any)=>void)=>Promise.resolve(result).then(resolve)};
  for(const k of ['select','eq','order','limit','in','insert','update'])c[k].mockReturnValue(c);
  return c;
}
afterEach(()=>vi.unstubAllEnvs());
beforeEach(()=>{vi.stubEnv('STUDY_NATIVE_LIVE_STARTS_ENABLED','');vi.clearAllMocks();m.context=null;m.configured=true;m.uid='teacher';m.db={auth:{getUser:async()=>({data:{user:m.uid?{id:m.uid}:null}})},from:vi.fn()};});
describe('native live sessions',()=>{
  it('denies unauthenticated routes and foreign session state',async()=>{
    m.uid=''; expect((await mobileLiveSession(req('GET','live-session?classId='+classId))).status).toBe(401);
    m.uid='outsider'; expect((await mobileLiveState(req('GET','live-state?sessionId='+sessionId))).status).toBe(403);
    expect(m.admin).not.toHaveBeenCalled();
  });
  it('does not create a room for another teacher or an unconfigured provider',async()=>{
    const foreign=chain(null);
    m.db.from.mockReturnValue(foreign);
    expect((await mobileLiveSession(req('POST','live-session',{action:'start',classId,title:'Math'}))).status).toBe(403);
    expect(foreign.insert).not.toHaveBeenCalled();
    m.db.from.mockReturnValue(chain({id:classId,teacher_id:'teacher',name:'Math'}));m.configured=false;
    expect((await mobileLiveSession(req('POST','live-session',{action:'start',classId,title:'Math'}))).status).toBe(503);
  });
  it('reuses the current room without inserting or notifying',async()=>{
    const klass=chain({id:classId,teacher_id:'teacher',name:'Math'}),active=chain({id:sessionId,title:'Math',status:'live'});
    m.db.from.mockImplementation((t:string)=>t==='teacher_classes'?klass:active);
    const r=await mobileLiveSession(req('POST','live-session',{action:'start',classId,title:'Math'}));
    expect(await r.json()).toEqual({sessionId});expect(active.insert).not.toHaveBeenCalled();expect(m.notify).not.toHaveBeenCalled();
  });
  it('fails closed on a new native room until the reviewed UNIQUE constraint is enabled',async()=>{
    const klass=chain({id:classId,teacher_id:'teacher',name:'Math'}),active=chain(null);
    m.db.from.mockImplementation((t:string)=>t==='teacher_classes'?klass:active);
    const response=await mobileLiveSession(req('POST','live-session',{action:'start',classId,title:'Math'}));
    expect(response.status).toBe(503);
    expect(active.insert).not.toHaveBeenCalled();
    expect(m.notify).not.toHaveBeenCalled();
  });
  it('reuses a concurrently created room after the database unique constraint rejects a duplicate',async()=>{
    vi.stubEnv('STUDY_NATIVE_LIVE_STARTS_ENABLED','true');
    const klass=chain({id:classId,teacher_id:'teacher',name:'Math'}),none=chain(null),conflict=chain(null,{code:'23505'}),winner=chain({id:sessionId,title:'Math',status:'live'});
    let lookup=0;
    m.db.from.mockImplementation((t:string)=>t==='teacher_classes'?klass:[none,conflict,winner][lookup++]);
    const response=await mobileLiveSession(req('POST','live-session',{action:'start',classId,title:'Math'}));
    expect(await response.json()).toEqual({sessionId});
    expect(conflict.insert).toHaveBeenCalledOnce();
    expect(m.notify).not.toHaveBeenCalled();
  });
  it('advertises native creation only for the class teacher after the explicit gate',async()=>{
    const klass=chain({id:classId,teacher_id:'teacher'}),active=chain(null),enrolled=chain({id:'member'});
    m.db.from.mockImplementation((t:string)=>t==='teacher_classes'?klass:t==='class_enrollments'?enrolled:active);
    expect(await(await mobileLiveSession(req('GET','live-session?classId='+classId))).json()).toEqual({session:null,canStart:false});
    vi.stubEnv('STUDY_NATIVE_LIVE_STARTS_ENABLED','true');
    expect(await(await mobileLiveSession(req('GET','live-session?classId='+classId))).json()).toEqual({session:null,canStart:true});
    m.uid='student';
    expect(await(await mobileLiveSession(req('GET','live-session?classId='+classId))).json()).toEqual({session:null,canStart:false});
    m.uid='teacher';m.configured=false;
    expect(await(await mobileLiveSession(req('GET','live-session?classId='+classId))).json()).toEqual({session:null,canStart:false});
  });
  it('does not misreport an unavailable query as no active class',async()=>{
    const klass=chain({id:classId,teacher_id:'teacher'}),active=chain(null,{message:'offline'});
    m.db.from.mockImplementation((t:string)=>t==='teacher_classes'?klass:active);
    expect((await mobileLiveSession(req('GET','live-session?classId='+classId))).status).toBe(503);
  });
  it('restricts ending to owner; distinguishes database end and unconfirmed room closure',async()=>{
    m.context={role:'student'};expect((await mobileLiveSession(req('POST','live-session',{action:'end',sessionId}))).status).toBe(403);
    m.context={role:'teacher',session:{livekit_room_name:'room'}};
    const update=chain(null);m.db.from.mockReturnValue(update);m.deleteRoom.mockRejectedValueOnce(new Error('offline'));
    expect(await(await mobileLiveSession(req('POST','live-session',{action:'end',sessionId}))).json()).toEqual({ended:true,mediaClosed:false});
    expect(update.eq).toHaveBeenCalledWith('id',sessionId);
  });
});
