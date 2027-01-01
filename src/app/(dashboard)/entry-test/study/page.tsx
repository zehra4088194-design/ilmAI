import {redirect} from 'next/navigation';
import Link from 'next/link';
import {createClient} from '@/lib/supabase/server';
import {entryPortalAccess} from '@/lib/entry-test/access.server';
import {resolveEntryExam} from '@/lib/entry-test/exam-registry';
import {EntryStudyReader} from '@/components/features/entry-test/EntryStudyReader';
export const dynamic='force-dynamic';
export const metadata={title:'Entry Test Study Notes'};
export default async function EntryStudyPage({searchParams}:{searchParams:Promise<{exam?:string}>}){
 const {exam}=await searchParams;
 const db=await createClient(),{data:{user}}=await db.auth.getUser();
 const mode=resolveEntryExam(exam);
 if(!user)redirect('/login?redirect='+encodeURIComponent('/entry-test/study?exam='+mode));
 const access=await entryPortalAccess(user.id);
 if(access!=='eligible')return <div className="mx-auto max-w-lg rounded-xl border bg-card p-8 text-center"><h1 className="text-2xl font-semibold">Entry Test Study Notes</h1><p className="my-4 text-muted-foreground">{access==='unavailable'?'Study notes are temporarily unavailable.':'This study tool is available to completed student profiles only.'}</p><Link className="text-primary underline" href="/entry-test/student">Student</Link></div>;
 return <EntryStudyReader key={mode} exam={mode}/>;
}
