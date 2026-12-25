// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as buddy } from '@/app/api/study-buddy/route';
import { GET as inbox } from '@/app/api/student-applications/inbox/route';
import { GET as chat } from '@/app/api/student-chat/requests/route';
import { getCompetitionDetail } from '@/lib/competitions/queries';
import { getApprovedStudents } from '@/lib/college/queries';

const f=vi.hoisted(()=>({auth:vi.fn(),from:vi.fn(),adminFrom:vi.fn(),chatsFrom:vi.fn(),admin:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:f.auth},from:f.from}),createAdminClient:f.admin}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:f.chatsFrom})}));
vi.mock('@/lib/notifications/preferences',()=>({createNotificationIfEnabled:vi.fn()}));
vi.mock('@/lib/storage/chat-archive',()=>({deleteChatArchive:vi.fn()}));

const self='10000000-0000-4000-8000-000000000001', peer='10000000-0000-4000-8000-000000000002', stranger='10000000-0000-4000-8000-000000000003';
const user={id:self};
function query(data:any) {
 const q:any={select:vi.fn(()=>q),eq:vi.fn(()=>q),or:vi.fn(()=>q),in:vi.fn(()=>q),order:vi.fn(()=>q),limit:vi.fn(()=>q),not:vi.fn(()=>q),maybeSingle:vi.fn(async()=>({data,error:null})),then:(resolve:any)=>Promise.resolve({data,error:null}).then(resolve)};
 return q;
}
beforeEach(()=>{
 vi.resetAllMocks();
 f.auth.mockResolvedValue({data:{user}});
 f.admin.mockResolvedValue({from:f.adminFrom});
});

describe('scoped profile display after profile RLS closure',()=>{
 it('rejects non-student buddy lists before any peer lookup',async()=>{
  f.from.mockImplementation(()=>query({role:'teacher'}));
  const response=await buddy();
  expect(response.status).toBe(403);
  expect(f.from).toHaveBeenCalledExactlyOnceWith('profiles');
  expect(f.admin).not.toHaveBeenCalled();
 });
 it('decorates only server-verified accepted buddy links, not historical forged or pending rows',async()=>{
  f.from.mockImplementation((table:string)=>table==='profiles'?query({role:'student'}):query([
   {id:'valid',requester_id:self,buddy_id:peer,status:'accepted',verified_at:'2026-12-25'},
   {id:'forged',requester_id:self,buddy_id:stranger,status:'accepted',verified_at:null},
   {id:'pending',requester_id:self,buddy_id:null,status:'pending',invite_code:'INVITE'}
  ]));
  f.adminFrom.mockImplementation(()=>query([{id:peer,full_name:'Peer',avatar_url:null,streak:4,email:'private@invalid'}]));
  const response=await buddy();const body=await response.json();
  expect(body.data.buddies).toEqual([{linkId:'valid',buddyId:peer,fullName:'Peer',avatarUrl:null,streak:4}]);
  expect(body.data.pendingInvite.code).toBe('INVITE');
  expect(f.adminFrom.mock.results[0].value.in).toHaveBeenCalledWith('id',[peer]);
  expect(JSON.stringify(body)).not.toContain('private@');
 });
 it('inbox profiles are decorated only after recipient-scoped application query and no email',async()=>{
  f.from.mockImplementation((table:string)=>query(table==='student_applications'?[{id:'app',student_id:peer,institution_type:'school',institution_id:'school'}]:[]));
  f.adminFrom.mockImplementation(()=>query([{id:peer,full_name:'Student display',email:'private@invalid'}]));
  const response=await inbox();const body=await response.json();
  expect(f.from.mock.results[0].value.eq).toHaveBeenCalledWith('recipient_id',self);
  expect(f.adminFrom.mock.results[0].value.in).toHaveBeenCalledWith('id',[peer]);
  expect(f.adminFrom.mock.results[0].value.select).toHaveBeenCalledWith('id,full_name');
  expect(body.applications[0].studentName).toBe('Student display');
  expect(JSON.stringify(body)).not.toContain('private@');
 });
 it('student peer request responses omit personal data even if returned by service',async()=>{
  f.chatsFrom.mockImplementation(()=>query([{id:'req',requester_id:self,recipient_id:peer,status:'approved'}]));
  f.adminFrom.mockReturnValueOnce(query({role:'student'})).mockReturnValueOnce(query([{id:peer,username:'peer',full_name:'Peer',avatar_url:null,email:'private@invalid',gender:'girl',subscription_tier:'PRO'}]));
  const body=await (await chat()).json();
  expect(f.chatsFrom.mock.results[0].value.or).toHaveBeenCalledWith(`requester_id.eq.${self},recipient_id.eq.${self}`);
  expect(body.requests[0].recipient).toEqual({id:peer,username:'peer',full_name:'Peer',avatar_url:null});
 });
 it('teacher cannot use competition display to resolve student rankings',async()=>{
  f.from.mockImplementation(()=>query({role:'teacher'}));
  expect(await getCompetitionDetail({auth:{getUser:f.auth},from:f.from},'competition')).toBeNull();
  expect(f.from).toHaveBeenCalledExactlyOnceWith('profiles');
  expect(f.admin).not.toHaveBeenCalled();
 });
 it('college roster cannot use privileged profiles without matching active admin assignment',async()=>{
  f.from.mockImplementation((table:string)=>query(table==='college_admins'?{college_id:'own',profile_id:self}:{id:'own',is_active:true}));
  expect(await getApprovedStudents({auth:{getUser:f.auth},from:f.from} as any,'different')).toEqual([]);
  expect(f.admin).not.toHaveBeenCalled();
 });
});
