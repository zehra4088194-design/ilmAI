import { Metadata } from 'next';
import { VerifiedCompetitionPlayClient } from '@/components/features/competitions/VerifiedCompetitionPlayClient';

export const metadata: Metadata = { title: 'Competition' };

export default async function CompetitionPlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-3xl">
      <VerifiedCompetitionPlayClient id={id}/>
    </div>
  );
}
