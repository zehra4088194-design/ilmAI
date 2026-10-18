import { createClient } from '@/lib/supabase/server';
import { StoryReader } from '@/components/features/kids/StoryReader';
import { KidsPageHeader } from '@/components/features/kids/kidsUI';

export const metadata = { title: 'Stories | ilm AI Kids' };

export default async function KidsStoriesPage() {
  const supabase = await createClient();
  const { data: stories } = await supabase
    .from('kids_stories')
    .select('id, title, cover_emoji, pages, xp_reward')
    .order('created_at', { ascending: true });

  const items = (stories || []).map((s) => ({ ...s, pages: s.pages as unknown as { emoji: string; text: string }[] }));

  return (
    <div className="space-y-5">
      <KidsPageHeader title="Stories" emoji="📖" subtitle="Tap a story to read it!" />
      <StoryReader stories={items} />
    </div>
  );
}
