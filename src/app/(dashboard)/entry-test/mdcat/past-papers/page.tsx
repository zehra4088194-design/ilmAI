import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { entryPortalAccess } from '@/lib/entry-test/access.server';
import { PastPapers } from '@/components/features/entry-test/PastPapers';
export const dynamic='force-dynamic';
export const metadata={title:'MDCAT Past Papers'};
export default async function Page(){
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/login?redirect=%2Fentry-test%2Fmdcat%2Fpast-papers');
  const access=await entryPortalAccess(user.id);
  if(access!=='eligible')return <main className="mx-auto max-w-lg rounded-xl border bg-card p-8"><h1 className="text-2xl font-semibold">Past Papers</h1><p className="my-4">{access==='unavailable'?'Past papers are temporarily unavailable.':'This study tool is available to completed student profiles only.'}</p><Link href="/entry-test/student" className="underline">Student</Link></main>;
  return <PastPapers exam="mdcat"/>;
}
