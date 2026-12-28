import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { ParticipantInfo_State } from 'livekit-server-sdk';
const m=vi.hoisted(()=>({ getUser:vi.fn(), getContext:vi.fn(), participant:vi.fn(), upsert:vi.fn(), update:vi.fn(), eq:vi.fn() }));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:m.getUser},from:()=>({upsert:m.upsert,update:m.update})})}));
vi.mock('@/lib/live-classes/access',()=>({getLiveSessionForViewer:m.getContext}));
vi.mock('@/lib/live-classes/livekit',()=>({getLiveClassRoomServiceClient:()=>({getParticipant:m.participant})}));
import { POST } from './route';
function request(event:string){return new NextRequest('https://ilmai.study/api/live-class/attendance',{method:'POST',body:JSON.stringify({sessionId:'session',event}),headers:{'Content-Type':'application/json'}})}
describe('attendance needs enrolled student and real room connection',()=>{
  beforeEach(()=>{
    vi.clearAllMocks();
    m.getUser.mockResolvedValue({data:{user:{id:'student'}}});
    m.getContext.mockResolvedValue({role:'student',session:{status:'live',livekit_room_name:'room'}});
    m.participant.mockResolvedValue({state:ParticipantInfo_State.ACTIVE});
    m.upsert.mockResolvedValue({error:null});
    m.update.mockReturnValue({eq:()=>({eq:m.eq})});
    m.eq.mockResolvedValue({error:null});
  });
  it('does not record attendance from a token alone',async()=>{
    m.participant.mockResolvedValue({state:ParticipantInfo_State.JOINING});
    expect((await POST(request('join'))).status).toBe(409);
    expect(m.upsert).not.toHaveBeenCalled();
  });
  it('does not record when the room lookup fails',async()=>{
    m.participant.mockRejectedValue(new Error('test'));
    expect((await POST(request('join'))).status).toBe(409);
    expect(m.upsert).not.toHaveBeenCalled();
  });
  it('accepts actual connected student and clears previous leave on rejoin',async()=>{
    expect((await POST(request('join'))).status).toBe(200);
    expect(m.participant).toHaveBeenCalledWith('room','student');
    expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({session_id:'session',student_id:'student',left_at:null}),{onConflict:'session_id,student_id'});
  });
  it('rejects nonstudent and ended session before a room call',async()=>{
    m.getContext.mockResolvedValueOnce({role:'teacher',session:{status:'live'}});
    expect((await POST(request('join'))).status).toBe(403);
    m.getContext.mockResolvedValueOnce({role:'student',session:{status:'ended'}});
    expect((await POST(request('join'))).status).toBe(410);
    expect(m.participant).not.toHaveBeenCalled();
  });
  it('accepts leave for enrolled student even after the session ended',async()=>{
    m.getContext.mockResolvedValueOnce({role:'student',session:{status:'ended'}});
    expect((await POST(request('leave'))).status).toBe(200);
    expect(m.eq).toHaveBeenCalledWith('student_id','student');
    expect(m.participant).not.toHaveBeenCalled();
  });
  it('rejects unknown event instead of silently joining',async()=>{
    expect((await POST(request('weird'))).status).toBe(400);
    expect(m.upsert).not.toHaveBeenCalled();
  });
});
