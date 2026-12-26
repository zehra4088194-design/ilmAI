import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getPublicPortfolio } from '@/lib/profiles/public-portfolio';

export const dynamic = 'force-dynamic';

export default async function PublicPortfolioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  // The additive RPC is not in the generated Supabase types until migration 037 ships.
  const portfolio = await getPublicPortfolio(supabase as any,slug);
  if (!portfolio) notFound();
  return (
    <main className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="glass rounded-xl p-6">
          <p className="text-sm font-semibold text-violet-400">ilm AI Portfolio</p>
          <h1 className="mt-2 text-3xl font-bold">{portfolio.fullName}</h1>
          <p className="mt-2 text-xl">{portfolio.headline}</p>
          <p className="mt-3 text-muted-foreground">{portfolio.bio}</p>
        </section>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Level" value={portfolio.level} />
          <Stat label="XP" value={portfolio.xp} />
          <Stat label="Streak" value={portfolio.streak} />
        </div>
        <section className="glass rounded-xl p-6">
          <h2 className="mb-4 font-bold">Achievements</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {portfolio.achievements.map((row, index) => <div key={index} className="rounded-lg border p-3">{row.icon_url} {row.name}</div>)}
          </div>
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="glass rounded-xl p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold">{value}</p></div>;
}
