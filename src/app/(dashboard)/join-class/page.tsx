import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { joinTeacherClass } from '../teacher/actions';
import { LiveClassRefresh } from '@/components/features/live-classes/LiveClassRefresh';

export const metadata: Metadata = { title: 'Join Class' };

const errors: Record<string,string> = { 'not-found':'This join code is invalid or no longer available.', 'student-only':'Only student accounts can join a class.', 'rate-limit':'Too many attempts today. Please try again tomorrow.', 'class-capacity':'This class has reached its student limit.', 'unavailable':'Joining is temporarily unavailable. Please try again.' };

export default async function JoinClassPage({ searchParams }: { searchParams: Promise<{ error?: string; joined?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=%2Fjoin-class');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();
  if (profile?.role !== 'student') redirect('/dashboard');
  const db = supabase as any;
  const { data: enrollments, error: enrollmentError } = await db.from('class_enrollments')
    .select('class_id,teacher_classes(id,name)').eq('student_id',user.id).order('enrolled_at',{ascending:false});
  const classIds=(enrollments||[]).map((row:any)=>row.class_id);
  const {data: liveSessions,error:liveError}=classIds.length
    ? await db.from('class_live_sessions').select('id,class_id,title,started_at').in('class_id',classIds)
        .eq('status','live').order('started_at',{ascending:false})
    : {data:[],error:null};
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-bold">Join a class</h1>
      {params.joined === '1' && <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">Class joined successfully. You can join an active live session from My Classes below. Your assigned teacher also appears in approved Messages contacts. <Link className="font-semibold text-primary underline" href="/messages">Open Messages</Link></div>}
      {params.error && errors[params.error] && <p role="alert" className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{errors[params.error]}</p>}
      <p className="text-sm text-muted-foreground">Enter the six-character code shared by your teacher.</p>
      <form action={joinTeacherClass} className="glass space-y-4 rounded-xl p-5">
        <Input name="join_code" placeholder="Six-character join code" maxLength={6} autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="uppercase font-mono tracking-widest" required />
        <Button variant="gradient">Join</Button>
      </form>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">My Classes</h2>
          <LiveClassRefresh classIds={classIds}/>
        </div>
        {(enrollmentError||liveError) && <p role="alert" className="text-muted-foreground text-sm">Class details could not be loaded. Refresh and try again.</p>}
        {!enrollmentError && !classIds.length && <p className="text-muted-foreground text-sm">You have not joined any classes yet. Enter the code above.</p>}
        {(enrollments||[]).map((row:any)=>{
          const klass=Array.isArray(row.teacher_classes)?row.teacher_classes[0]:row.teacher_classes;
          const live=(liveSessions||[]).find((session:any)=>session.class_id===row.class_id);
          return <article key={row.class_id} className="rounded-xl border bg-card p-4 space-y-3">
            <p className="font-semibold">{klass?.name||'Class'}</p>
            {live?<><p className="text-sm text-muted-foreground">{live.title}</p><Button asChild variant="gradient" className="w-full"><Link href={`/live-class/${live.id}`}>🔴 Join Live Class</Link></Button></>:
              <p className="text-sm text-muted-foreground">No active live session. Refresh when your teacher starts one.</p>}
          </article>;
        })}
      </section>
    </div>
  );
}
