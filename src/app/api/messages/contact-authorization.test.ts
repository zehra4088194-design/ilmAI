// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const mocks = vi.hoisted(() => ({ createClient: vi.fn(), admin: vi.fn(), rpc: vi.fn(), from: vi.fn(), auth: vi.fn(), school: vi.fn(), upload: vi.fn(), signed: vi.fn(), notify: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient, createAdminClient: mocks.admin }));
vi.mock('@/lib/school-erp/access', () => ({ getSchoolContext: mocks.school }));
vi.mock('@/lib/storage/chat-attachments', () => ({ uploadChatAttachment: mocks.upload, resolveAttachmentSignedUrl: mocks.signed }));
vi.mock('@/lib/notifications/preferences', () => ({ createNotificationIfEnabled: mocks.notify }));
import { GET as contacts } from './contacts/route';
import { POST as open } from './conversation/route';
import { POST as genericOpen } from './route';
import { GET as messages, POST as send, DELETE as deleteThread, PATCH as changeMessage } from './[conversationId]/route';
import { GET as schoolContacts } from '../school-communication/contacts/route';
import { POST as schoolOpen } from '../school-communication/conversation/route';

const teacher='10000000-0000-4000-8000-000000000001';
const student='20000000-0000-4000-8000-000000000001';
const guardian='30000000-0000-4000-8000-000000000001';
const organization='40000000-0000-4000-8000-000000000001';
const thread='50000000-0000-4000-8000-000000000001';
const context = { params: Promise.resolve({conversationId:thread}) };
const request=(path:string,body?:unknown)=>new NextRequest('https://ilmai.study'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const approved={id:student,name:'Enrolled student',avatar_url:null,role:'student',kind:'direct',request_id:null,email:'must-not-leak@example.invalid'};
function chain(data: unknown, error: unknown = null) {
  const q: any = { select: vi.fn(()=>q), eq: vi.fn(()=>q), neq: vi.fn(()=>q), in: vi.fn(()=>q), is: vi.fn(()=>q), order: vi.fn(()=>q), insert: vi.fn(()=>q), update: vi.fn(()=>q), maybeSingle: vi.fn(async()=>({data,error})), single:vi.fn(async()=>({data,error})), limit:vi.fn(async()=>({data,error})), then:(yes:any)=>Promise.resolve({data,error}).then(yes) };
  return q;
}
beforeEach(()=>{
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({data:{user:{id:teacher}}});
  mocks.createClient.mockResolvedValue({auth:{getUser:mocks.auth},rpc:mocks.rpc,from:mocks.from});
  mocks.admin.mockResolvedValue({});
  mocks.rpc.mockResolvedValue({data:[],error:null});
  mocks.school.mockResolvedValue({organization:{id:organization,name:'Example school'},membership:{member_role:'teacher'}});
  mocks.from.mockImplementation((table:string)=>chain(table==='profiles'?{role:'teacher'}:null));
  mocks.signed.mockResolvedValue(null); mocks.notify.mockResolvedValue(undefined);
});

describe('approved message contact discovery and creation',()=>{
  it('lists only RPC-approved teacher contacts, never scans profiles or returns private email',async()=>{
    mocks.rpc.mockResolvedValue({data:[approved,{id:guardian,name:'Approved parent',role:'parent',avatar_url:null,kind:'direct',request_id:null}],error:null});
    const result=await contacts(request('/api/messages/contacts'));
    expect(result.status).toBe(200);
    const body=await result.json(); expect(body.currentRole).toBe('teacher'); expect(body.people.map((p:any)=>p.id)).toEqual([student,guardian]);
    expect(body.people[0]).not.toHaveProperty('email');
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('list_direct_message_contacts',{p_context:'consumer',p_org:null,p_relationship:'consumer_peer'});
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('profiles');
    const selfQuery=mocks.from.mock.results[0].value;expect(selfQuery.select).toHaveBeenCalledWith('role');expect(selfQuery.eq).toHaveBeenCalledWith('id',teacher);
    expect(result.headers.get('cache-control')).toContain('no-store');
  });
  it('independent teacher with no enrollment sees empty approved contacts',async()=>{
    const result=await contacts(request('/api/messages/contacts'));
    expect(await result.json()).toEqual({people:[],currentRole:'teacher'});
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it('handles an approved study buddy as an existing moderated request, not a direct thread',async()=>{
    mocks.rpc.mockResolvedValue({data:[{...approved,kind:'study_buddy',request_id:thread}],error:null});
    expect((await (await contacts(request('/api/messages/contacts'))).json()).people[0]).toMatchObject({kind:'study_buddy',requestId:thread});
    expect(mocks.rpc).not.toHaveBeenCalledWith('get_or_create_direct_conversation',expect.anything());
  });
  it('does not look up profiles or contacts when unauthenticated or scope malformed',async()=>{
    mocks.auth.mockResolvedValueOnce({data:{user:null}});
    expect((await contacts(request('/api/messages/contacts'))).status).toBe(401);
    expect((await contacts(request('/api/messages/contacts?context=college&organizationId=invalid'))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
  });
  it('college contacts are explicitly scoped, never a global directory',async()=>{
    await contacts(request('/api/messages/contacts?context=college&organizationId='+organization));
    expect(mocks.rpc).toHaveBeenCalledWith('list_direct_message_contacts',{p_context:'college',p_org:organization,p_relationship:'college_member'});
  });
  it('creates an approved consumer conversation using the exact checked relation',async()=>{
    mocks.rpc.mockResolvedValue({data:{id:thread},error:null});
    const res=await open(request('/api/messages/conversation',{otherProfileId:student}));
    expect(res.status).toBe(200);expect(await res.json()).toEqual({conversation:{id:thread}});
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('get_or_create_direct_conversation',{p_context_type:'consumer',p_organization_id:null,p_relationship_type:'consumer_peer',p_other_profile_id:student});
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('hides arbitrary-user existence and raw constraint errors',async()=>{
    mocks.rpc.mockResolvedValueOnce({data:null,error:{code:'42501',message:'private student ID'} });
    const denied=await open(request('/api/messages/conversation',{otherProfileId:student}));
    expect(denied.status).toBe(403);expect((await denied.text())).not.toContain('private student');
    mocks.rpc.mockResolvedValueOnce({data:null,error:{code:'23514',message:'direct_conversations_relationship_type_check'} });
    const unavailable=await open(request('/api/messages/conversation',{otherProfileId:student}));
    expect(unavailable.status).toBe(503);expect((await unavailable.text())).not.toContain('constraint');
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('rejects malformed or self IDs and caller-supplied wrong relationship scope before RPC',async()=>{
    expect((await open(request('/api/messages/conversation',{otherProfileId:'not-a-uuid'}))).status).toBe(400);
    expect((await open(request('/api/messages/conversation',{otherProfileId:teacher}))).status).toBe(400);
    expect((await open(request('/api/messages/conversation',{otherProfileId:student,contextType:'school',organizationId:organization}))).status).toBe(400);
    expect((await genericOpen(request('/api/messages',{otherProfileId:student,contextType:'consumer',relationshipType:'school_member'}))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('school contact list and create use current server membership and approved RPC',async()=>{
    mocks.rpc.mockResolvedValueOnce({data:[approved],error:null}).mockResolvedValueOnce({data:{id:thread},error:null});
    const list=await schoolContacts(); const body=await list.json(); expect(body.contacts[0]).toEqual({id:student,name:'Enrolled student',avatarUrl:null,role:'student'});
    expect(mocks.rpc).toHaveBeenNthCalledWith(1,'list_direct_message_contacts',{p_context:'school',p_org:organization,p_relationship:'school_member'});
    const created=await schoolOpen(request('/api/school-communication/conversation',{otherProfileId:student,organizationId:student}));
    expect(created.status).toBe(200);
    expect(mocks.rpc).toHaveBeenNthCalledWith(2,'get_or_create_direct_conversation',{p_context_type:'school',p_organization_id:organization,p_relationship_type:'school_member',p_other_profile_id:student});
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

describe('revoked direct access cannot read/send/upload/delete',()=>{
  it('returns 404 on a known but now unauthorized conversation before reading messages',async()=>{
    expect((await messages(request('/api/messages/'+thread),context)).status).toBe(404);
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('direct_conversations');
    expect(mocks.signed).not.toHaveBeenCalled();
  });
  it('does not write, upload or notify if relationship revoked',async()=>{
    const form=new FormData();form.set('file',new File(['fixture'],'test.txt',{type:'text/plain'}));
    const res=await send(new NextRequest('https://ilmai.study/api/messages/'+thread,{method:'POST',body:form}),context);
    expect(res.status).toBe(404);expect(mocks.from).toHaveBeenCalledExactlyOnceWith('direct_conversations');expect(mocks.upload).not.toHaveBeenCalled();expect(mocks.notify).not.toHaveBeenCalled();
    expect((await deleteThread(request('/api/messages/'+thread),context)).status).toBe(404);expect(mocks.admin).not.toHaveBeenCalled();
  });
  it('still reads an authorized conversation and marks only incoming messages read',async()=>{
    const row={id:'fixture',sender_id:student,content:'synthetic',attachment_url:null};
    mocks.from.mockImplementation((table:string)=>table==='direct_conversations'?chain({id:thread}):chain([row]));
    const res=await messages(request('/api/messages/'+thread),context);
    expect(res.status).toBe(200);expect((await res.json()).messages[0]).toMatchObject(row);
    expect(mocks.from).toHaveBeenNthCalledWith(1,'direct_conversations');
    const receipt=mocks.from.mock.results[2].value;expect(receipt.neq).toHaveBeenCalledWith('sender_id',teacher);expect(receipt.update).toHaveBeenCalledWith({read_at:expect.any(String)});
  });
  it('returns the newest 200 of 201 messages in display order and marks only delivered inbound unread IDs',async()=>{
    const rows=Array.from({length:201},(_,i)=>({id:'m'+(i+1),sender_id:i===200?teacher:student,content:'synthetic',read_at:i===199?'already-read':null,attachment_url:null}));
    const query=chain(rows.slice(1).reverse());const receipts=chain(null);
    mocks.from.mockReturnValueOnce(chain({id:thread})).mockReturnValueOnce(query).mockReturnValueOnce(receipts).mockReturnValueOnce(receipts);
    const res=await messages(request('/api/messages/'+thread),context);
    const body=await res.json();expect(res.status).toBe(200);
    expect(query.order).toHaveBeenNthCalledWith(1,'created_at',{ascending:false});
    expect(query.order).toHaveBeenNthCalledWith(2,'id',{ascending:false});expect(query.limit).toHaveBeenCalledWith(200);
    expect(body.messages.map((m:any)=>m.id)).toEqual(rows.slice(1).map(m=>m.id));
    expect(receipts.in).toHaveBeenNthCalledWith(1,'id',rows.slice(1,101).map(m=>m.id));
    expect(receipts.in).toHaveBeenNthCalledWith(2,'id',rows.slice(101,199).map(m=>m.id));
    expect(receipts.eq).toHaveBeenCalledWith('conversation_id',thread);
  });
  it('keeps authorized history readable during reaction relationship metadata reload, without retrying other errors',async()=>{
    const row={id:'fixture',sender_id:teacher,content:'existing'};
    const fallback=chain([row]);mocks.from.mockReturnValueOnce(chain({id:thread})).mockReturnValueOnce(chain(null,{code:'PGRST200'})).mockReturnValueOnce(fallback);
    const res=await messages(request('/api/messages/'+thread),context);
    expect(res.status).toBe(200);expect(await res.json()).toMatchObject({messages:[{...row,direct_message_reactions:[]}],reactionsAvailable:false});
    mocks.from.mockClear();mocks.from.mockReturnValueOnce(chain({id:thread})).mockReturnValueOnce(chain(null,{code:'42501'}));
    expect((await messages(request('/api/messages/'+thread),context)).status).toBe(500);expect(mocks.from).toHaveBeenCalledTimes(2);
  });

});

describe('private direct-message notes and actions',()=>{
  const note='60000000-0000-4000-8000-000000000099', message='70000000-0000-4000-8000-000000000099';
  const patch=(body:unknown)=>new NextRequest('https://ilmai.study/api/messages/'+thread,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  it('lists only caller notes after authorized conversation and does not return bodies',async()=>{
    const own=chain([{id:note,title:'Private title'}]);mocks.from.mockImplementation((table:string)=>table==='direct_conversations'?chain({id:thread}):own);
    const res=await messages(request('/api/messages/'+thread+'?notes=1'),context);
    expect(res.status).toBe(200);expect(await res.json()).toEqual({notes:[{id:note,title:'Private title'}]});expect(own.eq).toHaveBeenCalledWith('user_id',teacher);expect(own.select).toHaveBeenCalledWith('id,title');
    expect(res.headers.get('cache-control')).toContain('private, no-store');
  });
  it('does not read or share notes on a revoked conversation',async()=>{
    expect((await messages(request('/api/messages/'+thread+'?notes=1'),context)).status).toBe(404);
    expect((await send(request('/api/messages/'+thread,{noteId:note}),context)).status).toBe(404);expect(mocks.from).not.toHaveBeenCalledWith('notes');
  });
  it('checks note ownership and shares a snapshot instead of exposing a note link',async()=>{
    const own=chain({title:'Private title',content:'synthetic text'});const inserted=chain({id:message,content:'📄 Note: Private title\nsynthetic text',attachment_url:null});
    mocks.from.mockImplementation((table:string)=>table==='direct_conversations'?chain({id:thread,participant_one_id:teacher,participant_two_id:student}):table==='notes'?own:inserted);
    const res=await send(request('/api/messages/'+thread,{noteId:note}),context);
    expect(res.status).toBe(200);expect(own.eq).toHaveBeenCalledWith('id',note);expect(own.eq).toHaveBeenCalledWith('user_id',teacher);
    expect(inserted.insert).toHaveBeenCalledWith(expect.objectContaining({content:'📄 Note: Private title\nsynthetic text',attachment_url:null,sender_id:teacher}));
    expect(mocks.notify).toHaveBeenCalledWith(expect.anything(),'directMessages',expect.objectContaining({message:'Shared a note'}));
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('rejects another user note or oversized snapshot, never sends truncated private note',async()=>{
    const conversation=chain({id:thread,participant_one_id:teacher,participant_two_id:student});mocks.from.mockImplementation((table:string)=>table==='direct_conversations'?conversation:chain(null));
    expect((await send(request('/api/messages/'+thread,{noteId:note}),context)).status).toBe(404);
    mocks.from.mockImplementation((table:string)=>table==='direct_conversations'?conversation:chain({title:'x',content:'x'.repeat(4001)}));
    expect((await send(request('/api/messages/'+thread,{noteId:note}),context)).status).toBe(400);expect(mocks.notify).not.toHaveBeenCalled();
  });
  it('edits and deletes only via authenticated ownership RPC, never admin',async()=>{
    mocks.rpc.mockResolvedValue({data:true,error:null});
    expect((await changeMessage(patch({messageId:message,action:'edit',content:'updated'}),context)).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('change_own_direct_message',{p_conversation_id:thread,p_message_id:message,p_action:'edit',p_content:'updated'});
    expect((await changeMessage(patch({messageId:message,action:'delete'}),context)).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('change_own_direct_message',{p_conversation_id:thread,p_message_id:message,p_action:'delete',p_content:null});expect(mocks.admin).not.toHaveBeenCalled();
  });
  it('rejects invalid payloads, hides unauthorized and anonymous actions',async()=>{
    expect((await changeMessage(patch({messageId:message,action:'edit',content:' '}),context)).status).toBe(400);
    expect((await changeMessage(patch({messageId:'invalid',action:'delete'}),context)).status).toBe(400);
    mocks.rpc.mockResolvedValueOnce({data:false,error:null});
    expect((await changeMessage(patch({messageId:message,action:'delete'}),context)).status).toBe(404);
    mocks.auth.mockResolvedValueOnce({data:{user:null}});expect((await changeMessage(patch({messageId:message,action:'delete'}),context)).status).toBe(401);expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it('sets and clears only authenticated reaction, rejects malformed or denied actions',async()=>{
    mocks.rpc.mockResolvedValue({data:true,error:null});
    expect((await changeMessage(patch({messageId:message,action:'react',emoji:'👍'}),context)).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('set_direct_message_reaction',{p_conversation_id:thread,p_message_id:message,p_emoji:'👍'});
    expect((await changeMessage(patch({messageId:message,action:'react',emoji:null}),context)).status).toBe(200);
    expect((await changeMessage(patch({messageId:message,action:'react',emoji:'invalid'}),context)).status).toBe(400);
    mocks.rpc.mockResolvedValueOnce({data:false,error:null});
    expect((await changeMessage(patch({messageId:message,action:'react',emoji:'❤️'}),context)).status).toBe(404);expect(mocks.admin).not.toHaveBeenCalled();
  });
});
