import { redirect } from 'next/navigation';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getLiveSessionForViewer } from '@/lib/live-classes/access';
import { endLiveSession } from '../../teacher/actions';
import { ClassLiveRoom } from '@/components/features/live-classes/ClassLiveRoom';

export const metadata = { title: 'Live Class | ilm AI' };

export default async function LiveClassPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=%2Flive-class%2F${sessionId}`);

  const context = await getLiveSessionForViewer(supabase, sessionId, user.id);
  if (!context) redirect('/dashboard');

  const db = supabase as any;
  const { data: history } = await db
    .from('class_live_chat_messages')
    .select('id, sender_id, sender_role, message, created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })
    .limit(200);

  const { data: handRows } = await db
    .from('class_live_hand_raises')
    .select('student_id, status')
    .eq('session_id', sessionId)
    .in('status', ['raised', 'granted']);
  const ids = [...new Set<string>([...(history || []).map((row:any) => row.sender_id), ...(handRows || []).map((row:any) => row.student_id)])];
  const { data: profiles } = ids.length
    ? await (await createAdminClient()).from('profiles').select('id,full_name').in('id',ids)
    : { data: [] };
  const names = new Map((profiles || []).map(profile => [profile.id,profile.full_name]));
  const initialMessages = (history || []).map((row:any) => ({
    id: row.id, sender_id: row.sender_id, sender_role: row.sender_role, message: row.message,
    created_at: row.created_at, sender_name: names.get(row.sender_id) || undefined,
  }));
  const initialHandRaises = (handRows || []).map((row: any) => ({
    studentId: row.student_id,
    status: row.status,
    name: names.get(row.student_id) || undefined,
  }));

  return (
    <ClassLiveRoom
      sessionId={sessionId}
      classId={context.session.class_id}
      className={context.className}
      title={context.session.title}
      role={context.role}
      initialMessages={initialMessages}
      initialHandRaises={initialHandRaises}
      onEnd={endLiveSession}
    />
  );
}
