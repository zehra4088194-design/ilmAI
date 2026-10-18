import { createClient } from '@/lib/supabase/server';
import { LessonReader } from '@/components/features/kids/LessonReader';
import { KidsPageHeader } from '@/components/features/kids/kidsUI';

export const metadata = { title: 'Islamic Learning | ilm AI Kids' };

export default async function KidsIslamicPage() {
  const supabase = await createClient();
  const { data: lessons } = await supabase
    .from('kids_islamic_lessons')
    .select('id, title, category, content, emoji, xp_reward')
    .order('created_at', { ascending: true });

  return (
    <div className="space-y-5">
      <KidsPageHeader title="Islamic Learning" emoji="🕌" subtitle="Duas, stories, and good values!" />
      <LessonReader lessons={lessons || []} category="islamic" />
    </div>
  );
}
