import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ParticipantInfo_State } from 'livekit-server-sdk';
import { getLiveSessionForViewer } from '@/lib/live-classes/access';
import { getLiveClassRoomServiceClient } from '@/lib/live-classes/livekit';

export const runtime = 'nodejs';

/** Student-side join/leave attendance log for a live class session. */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const sessionId = String(body?.sessionId || '');
  const event = body?.event;
  if (event !== 'join' && event !== 'leave') return NextResponse.json({ error: 'Invalid attendance event.' }, { status: 400 });
  if (!sessionId) return NextResponse.json({ error: 'sessionId is required.' }, { status: 400 });

  const context = await getLiveSessionForViewer(supabase, sessionId, user.id);
  if (!context || context.role !== 'student') return NextResponse.json({error:'Student enrollment required.'},{status:403});
  const db = supabase as any;
  if (event === 'join') {
    if (context.session.status !== 'live') return NextResponse.json({error:'This class has ended.'},{status:410});
    try {
      const participant = await getLiveClassRoomServiceClient().getParticipant(context.session.livekit_room_name, user.id);
      if (participant.state !== ParticipantInfo_State.ACTIVE) return NextResponse.json({error:'Live media connection not confirmed.'},{status:409});
    } catch {
      return NextResponse.json({error:'Live media connection not confirmed.'},{status:409});
    }
    const { error } = await db
      .from('class_live_attendance')
      .upsert(
        { session_id: sessionId, student_id: user.id, joined_at: new Date().toISOString(), left_at: null },
        { onConflict: 'session_id,student_id' }
      );
    if (error) return NextResponse.json({ error: 'Could not record attendance.' }, { status: 400 });
  } else {
    const { error } = await db
      .from('class_live_attendance')
      .update({ left_at: new Date().toISOString() })
      .eq('session_id', sessionId)
      .eq('student_id', user.id);
    if (error) return NextResponse.json({ error: 'Could not record attendance.' }, { status: 400 });
  }

  return NextResponse.json({ status: 'success' });
}
