import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { FlashcardDeckGrid } from '@/components/features/study/FlashcardDeck/DeckGrid';
import { SmartAdCard } from '@/components/features/ads/SmartAdCard';
export const metadata: Metadata = { title: 'Flashcards' };

export default async function FlashcardsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: decks } = await supabase.from('flashcard_decks').select('*').eq('user_id', user!.id).order('updated_at', { ascending: false });
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Flashcards</h1><p className="text-muted-foreground">Learn faster with spaced repetition.</p></div>
      </div>
      <SmartAdCard slot="store_products" googleAdSlot="1339708149" fluidFormat={false} />
      <FlashcardDeckGrid decks={decks || []} />
    </div>
  );
}
