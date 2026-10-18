import { createClient } from '@/lib/supabase/server';
import { McqDeck } from '@/components/features/kids/McqDeck';
import { KidsPageHeader } from '@/components/features/kids/kidsUI';

export const metadata = { title: 'General Knowledge | ilm AI Kids' };

export default async function KidsGkPage() {
  const supabase = await createClient();
  const { data: facts } = await supabase
    .from('kids_gk_facts')
    .select('id, question, options, correct_index, fun_fact, emoji, xp_reward')
    .order('created_at', { ascending: true });

  const items = (facts || []).map((row) => ({
    id: row.id,
    question: row.question,
    options: row.options as string[],
    correctIndex: row.correct_index,
    emoji: row.emoji,
    xpReward: row.xp_reward,
    funFact: row.fun_fact,
  }));

  return (
    <div className="space-y-5">
      <KidsPageHeader title="General Knowledge" emoji="🌍" subtitle="Fun facts about our world!" />
      <McqDeck items={items} category="gk" />
    </div>
  );
}
