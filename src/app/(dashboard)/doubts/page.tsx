import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { DoubtBoardClient } from '@/components/features/doubts/DoubtBoardClient';
import { TopDoubtHelpers } from '@/components/features/doubts/TopDoubtHelpers';
import { getTopDoubtHelpers } from '@/lib/doubts/leaderboard';
import { getVisibleDoubts } from '@/lib/doubts/visible';
export const metadata: Metadata = { title: 'Ask a Teacher' };

export default async function DoubtsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const doubts = await getVisibleDoubts(supabase,Boolean(user)).catch(()=>[]);
  const { data: profile } = await supabase.from('profiles').select('board, grade_level').eq('id', user!.id).single();
  let subjectsQuery = supabase.from('subjects').select('id, name').eq('is_active', true).order('name');
  if (profile?.board) subjectsQuery = subjectsQuery.contains('boards', [profile.board]);
  if (profile?.grade_level) subjectsQuery = subjectsQuery.contains('grade_levels', [profile.grade_level]);
  const { data: subjects } = await subjectsQuery;
  const topHelpers = await getTopDoubtHelpers();
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div><h1 className="text-2xl font-bold">Ask a Teacher</h1><p className="text-muted-foreground">Ask an academic question — a teacher (or a classmate!) will respond.</p></div>
      {topHelpers.length > 0 && <TopDoubtHelpers helpers={topHelpers} currentUserId={user!.id} />}
      <DoubtBoardClient doubts={doubts || []} subjects={subjects || []} userId={user!.id} />
    </div>
  );
}
