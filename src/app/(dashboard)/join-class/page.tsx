import { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { joinTeacherClass } from '../teacher/actions';

export const metadata: Metadata = { title: 'Join Class' };

const errors: Record<string,string> = { 'not-found':'This join code is invalid or no longer available.', 'student-only':'Only student accounts can join a class.', 'rate-limit':'Too many attempts today. Please try again tomorrow.', 'class-capacity':'This class has reached its student limit.', 'unavailable':'Joining is temporarily unavailable. Please try again.' };

export default async function JoinClassPage({ searchParams }: { searchParams: Promise<{ error?: string; joined?: string }> }) {
  const params = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-bold">Join a class</h1>
      {params.joined === '1' && <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">Class joined successfully. Your assigned teacher will appear in your approved Messages contacts. <Link className="font-semibold text-primary underline" href="/messages">Open Messages</Link></div>}
      {params.error && errors[params.error] && <p role="alert" className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{errors[params.error]}</p>}
      <p className="text-sm text-muted-foreground">Enter the six-character code shared by your teacher.</p>
      <form action={joinTeacherClass} className="glass space-y-4 rounded-xl p-5">
        <Input name="join_code" placeholder="Join code" maxLength={6} required />
        <Button variant="gradient">Join</Button>
      </form>
    </div>
  );
}
