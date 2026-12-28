'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function LiveClassRefresh({ classIds }: { classIds: string[] }) {
  const router = useRouter();
  const ids = classIds.join(',');
  useEffect(() => {
    if (!ids) return;
    // RLS also enforces membership; subscribe only to the current student's
    // own enrolled classes. Manual refresh and tab focus cover dropped events.
    const supabase = createClient();
    const refresh = () => router.refresh();
    const channel = supabase.channel('my-live-classes');
    for (const classId of ids.split(',')) {
      channel.on('postgres_changes', {
        event: '*', schema: 'public', table: 'class_live_sessions', filter: 'class_id=eq.' + classId,
      }, refresh);
    }
    channel.subscribe();
    window.addEventListener('focus', refresh);
    return () => { window.removeEventListener('focus', refresh); void supabase.removeChannel(channel); };
  }, [ids, router]);
  return <button type="button" onClick={() => router.refresh()} className="text-sm text-primary underline">Refresh</button>;
}
