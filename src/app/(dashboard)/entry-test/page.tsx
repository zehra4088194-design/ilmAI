import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { eligibleEntryLearner } from '@/lib/entry-test/official';
import { entryPortalAccess } from '@/lib/entry-test/access.server';
import { EntryTestHub } from '@/components/features/entry-test/EntryTestHub';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Entry Test Preparation' };
export default async function EntryTestPage() {
  const db = await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/login?redirect=%2Fentry-test');
  const {data}=await db.from('profiles').select('role,grade_level,education_level,is_profile_complete').eq('id',user.id).maybeSingle();
  const access=eligibleEntryLearner(data)?await entryPortalAccess(user.id):'denied';
  if(access!=='eligible')return <div className="mx-auto max-w-lg rounded-xl border bg-card p-8 text-center"><h1 className="text-2xl font-semibold">Entry Test Preparation</h1><p className="my-4 text-muted-foreground">{access==='unavailable'?'Entry Test Preparation is temporarily unavailable. Please try again shortly.':'This study tool is available to completed student profiles only.'}</p><Link className="text-primary underline" href="/entry-test/student">Student</Link></div>;
  return <EntryTestHub />;
}
