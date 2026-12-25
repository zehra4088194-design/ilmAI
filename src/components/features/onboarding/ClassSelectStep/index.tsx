'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GRADE_LEVELS } from '@/lib/constants';
import { EARLY_LEARNING_CLASSES, type StudentGender, validStudentGender } from '@/lib/utils/checkProfileComplete';
import type { CompletionView, StudentCompletionInput } from '@/lib/supabase/student-profile-completion';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ClassSelectStep({ initial, next = '/dashboard' }: { initial: CompletionView; next?: string }) {
  const router = useRouter();
  const required = initial.status === 'required' && 'needsClass' in initial ? initial : null;
  const [grade, setGrade] = useState('');
  const [gender, setGender] = useState<StudentGender | ''>('');
  const [program, setProgram] = useState(required?.program ?? '');
  const [semester, setSemester] = useState(required?.semester ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const university = required?.educationLevel === 'university' || grade === 'university';

  async function recover() {
    setBusy(true); setError('');
    try {
      if (initial.status === 'missing') {
        const response = await fetch('/api/auth/ensure-profile', { method: 'POST' });
        if (!response.ok) throw new Error('Could not recover your profile. Try again or sign out.');
      }
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!required || busy) return;
    const payload: StudentCompletionInput = {};
    if (required.needsGender) {
      if (!validStudentGender(gender)) { setError('Please select your gender.'); return; }
      payload.gender = gender;
    }
    if (required.needsClass) {
      if (university) {
        if (!program.trim() || !semester.trim()) { setError('Enter your degree/program and semester.'); return; }
        payload.study = { mode: 'university', program, semester };
      } else if (grade.startsWith('early:')) payload.study = { mode: 'early', earlyClass: grade.slice(6) };
      else if (grade.startsWith('grade:')) payload.study = { mode: 'grade', grade: grade.slice(6) };
      else { setError('Please choose your class.'); return; }
    }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/profile/completion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save your profile. Try again.');
      window.location.assign(next);
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    try {
      await createClient().auth.signOut();
      window.location.replace('/login');
    } catch { setError('Could not sign out. Try again.'); setBusy(false); }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-lg space-y-6 rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">Complete your student profile</h1>
          <p className="text-sm text-muted-foreground">Choose the missing details to continue. Your existing class, gender and other profile details will not be changed.</p>
        </div>
        {required ? (
          <form onSubmit={submit} className="space-y-5">
            {required.needsClass && (
              <div className="space-y-3">
                {required.educationLevel !== 'university' && (
                  <div>
                    <label htmlFor="study-class" className="mb-2 block font-medium">Your class or study level</label>
                    <select id="study-class" value={grade} onChange={(event) => setGrade(event.target.value)} className="bg-background w-full rounded-lg border px-3 py-3" required disabled={busy}>
                      <option value="">Choose your class</option>
                      <optgroup label="Early learning and lower classes">
                        {EARLY_LEARNING_CLASSES.filter((item) => item.value !== 'NOT_ENROLLED' || required.canSelectNotEnrolled).map((item) => (
                          <option key={item.value} value={'early:' + item.value}>{item.label}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Matric, Intermediate and Cambridge">
                        {GRADE_LEVELS.map((item) => <option key={item.value} value={'grade:' + item.value}>{item.label}</option>)}
                      </optgroup>
                      <option value="university">University / Degree program</option>
                    </select>
                  </div>
                )}
                {university && (
                  <div className="space-y-3">
                    <label className="block font-medium" htmlFor="study-program">Degree / Program</label>
                    <Input id="study-program" value={program} maxLength={120} required readOnly={!!required.program} onChange={(event) => setProgram(event.target.value)} placeholder="e.g. BS Computer Science" />
                    <label className="block font-medium" htmlFor="study-semester">Semester / Year</label>
                    <Input id="study-semester" value={semester} maxLength={120} required readOnly={!!required.semester} onChange={(event) => setSemester(event.target.value)} placeholder="e.g. Semester 3" />
                  </div>
                )}
              </div>
            )}
            {required.needsGender && (
              <fieldset className="space-y-2">
                <legend className="font-medium">Your gender</legend>
                <div className="grid grid-cols-2 gap-3">
                  {([{ value: 'girl', label: 'Girl' }, { value: 'boy', label: 'Boy' }] as const).map((option) => (
                    <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-xl border p-3">
                      <input type="radio" name="gender" required value={option.value} checked={gender === option.value} disabled={busy} onChange={() => setGender(option.value)} /> {option.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</Button>
          </form>
        ) : (
          <div className="space-y-3">
            <p role="status" className="text-sm text-muted-foreground">We could not load your setup yet. Try again before opening your learning tools.</p>
            <Button onClick={recover} className="w-full" disabled={busy}>{busy ? 'Checking…' : 'Retry profile setup'}</Button>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
          <Link href="/settings" className="underline">Account settings</Link>
          <Button variant="outline" onClick={signOut} disabled={busy}>Sign out</Button>
        </div>
      </div>
    </div>
  );
}
