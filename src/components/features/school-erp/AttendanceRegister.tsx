'use client';

import { useActionState, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, CircleAlert, Save, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PersonSearchInput } from './PersonSearchInput';
import { useNameSearch } from '@/lib/hooks/useNameSearch';
import { saveAttendance } from '@/lib/school-erp/actions';
import { INITIAL_SCHOOL_ACTION_STATE } from '@/lib/school-erp/types';
import { enqueueOfflineItem } from '@/lib/offline/sync-queue';

const STATUSES = [
  {
    value: 'present',
    label: 'P',
    title: 'Present',
    active: 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  {
    value: 'absent',
    label: 'A',
    title: 'Absent',
    active: 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  {
    value: 'late',
    label: 'L',
    title: 'Late',
    active: 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  {
    value: 'excused',
    label: 'E',
    title: 'Excused',
    active: 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
] as const;

type Enrollment = {
  section_id: string;
  student_id: string;
  roll_number: string | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

type AttendanceRecord = {
  section_id: string;
  student_id: string;
  status: string;
  remarks: string | null;
};

export function AttendanceRegister({
  sections,
  enrollments,
  records,
  date,
  canManage,
  editableSectionIds,
}: {
  sections: any[];
  enrollments: Enrollment[];
  records: AttendanceRecord[];
  date: string;
  canManage: boolean;
  /** null = every section this user canManage is editable (owner/admin/staff). An array scopes
   * editing to those section ids only — everything else renders read-only (view). Used for the
   * teacher-portal split: a teacher sees every section's attendance but can only mark the section
   * they're the incharge/homeroom teacher of. */
  editableSectionIds?: string[] | null;
}) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState(String(sections[0]?.id || ''));
  const [attendanceDate, setAttendanceDate] = useState(date);
  const canEditThisSection =
    canManage && (editableSectionIds == null || editableSectionIds.includes(sectionId));
  const initial = useMemo(
    () => Object.fromEntries(records.map((record) => [record.student_id, record.status])),
    [records]
  );
  const [answers, setAnswers] = useState<Record<string, string>>(initial);
  useEffect(() => setAttendanceDate(date), [date]);
  // The server refetches records whenever the date changes — reset local marks so a stale
  // status from the previous date can never be submitted for the new one.
  useEffect(() => setAnswers(initial), [initial]);
  const [state, action, pending] = useActionState(saveAttendance, INITIAL_SCHOOL_ACTION_STATE);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const students = enrollments.filter((enrollment) => enrollment.section_id === sectionId);
  // Submitted regardless of the search box below — search only narrows what's displayed, marking
  // stays possible for the whole section so a filtered-out student's status isn't silently dropped.
  const entries = students.map((student) => ({
    studentId: student.student_id,
    status: answers[student.student_id] || 'present',
  }));
  const getSearchableText = useCallback((item: Enrollment) => {
    const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
    return `${profile?.full_name || ''} ${item.roll_number || ''}`;
  }, []);
  const { query, setQuery, filtered: visibleStudents } = useNameSearch(students, getSearchableText);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium">
          Section
          <select
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
          >
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.school_classes?.name || 'Class'} - {section.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium">
          Date
          <input
            type="date"
            value={attendanceDate}
            onChange={(event) => {
              const next = event.target.value;
              setAttendanceDate(next);
              if (next) router.push(`/school-admin/attendance?date=${next}`);
            }}
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
          />
        </label>
      </div>

      <PersonSearchInput value={query} onChange={setQuery} placeholder="Search this section by name or roll no..." />

      {canManage && !canEditThisSection && (
        <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          View only — you can mark attendance for the class you are the incharge teacher of.
        </p>
      )}

      <div className="border-border overflow-hidden rounded-lg border">
        <div className="bg-muted/50 grid grid-cols-[minmax(150px,1fr)_150px] gap-2 px-3 py-2 text-xs font-semibold">
          <span>Student</span>
          <span>Attendance</span>
        </div>
        <div className="divide-border divide-y">
          {visibleStudents.map((student) => {
            const profile = Array.isArray(student.profiles) ? student.profiles[0] : student.profiles;
            return (
              <div
                key={student.student_id}
                className="grid min-h-14 grid-cols-[minmax(150px,1fr)_150px] items-center gap-2 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{profile?.full_name || 'Student'}</p>
                  <p className="text-muted-foreground text-xs">{student.roll_number || 'No roll number'}</p>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {STATUSES.map((status) => (
                    <button
                      key={status.value}
                      type="button"
                      title={status.title}
                      disabled={!canEditThisSection}
                      onClick={() => setAnswers((current) => ({ ...current, [student.student_id]: status.value }))}
                      className={`h-8 w-8 rounded-md border text-xs font-bold transition ${
                        (answers[student.student_id] || 'present') === status.value
                          ? status.active
                          : 'border-border text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      {status.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {!students.length && (
            <p className="text-muted-foreground p-6 text-center text-sm">No active students in this section.</p>
          )}
          {students.length > 0 && !visibleStudents.length && (
            <p className="text-muted-foreground p-6 text-center text-sm">No students match &quot;{query}&quot;.</p>
          )}
        </div>
      </div>

      {canEditThisSection && students.length > 0 && (
        <form
          action={action}
          // Offline-first (Phase 1b): a form action is a network request under the hood, so it
          // fails outright with no connection. When the browser reports it's offline, this queues
          // the same {sectionId, attendanceDate, entries} payload saveAttendance() would receive
          // (see src/lib/offline/sync-queue.ts + /api/offline/sync) instead of letting the action
          // fail, and skips submitting — the queued item replays automatically once back online.
          onSubmit={(event) => {
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
              event.preventDefault();
              enqueueOfflineItem('attendance', { sectionId, attendanceDate, entries }).then(() => {
                setOfflineSaved(true);
              });
            } else {
              setOfflineSaved(false);
            }
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <input type="hidden" name="section_id" value={sectionId} />
          <input type="hidden" name="attendance_date" value={attendanceDate} />
          <input type="hidden" name="entries" value={JSON.stringify(entries)} />
          <Button type="submit" disabled={pending}>
            <Save className="h-4 w-4" />
            {pending ? 'Saving...' : 'Save attendance'}
          </Button>
          {offlineSaved && (
            <span className="flex items-center gap-1.5 text-xs text-amber-600">
              <WifiOff className="h-3.5 w-3.5" />
              Saved offline — will sync automatically once you&apos;re back online.
            </span>
          )}
          {!offlineSaved && state.message && (
            <span
              className={`flex items-center gap-1.5 text-xs ${state.success ? 'text-emerald-600' : 'text-destructive'}`}
            >
              {state.success ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleAlert className="h-3.5 w-3.5" />}
              {state.message}
            </span>
          )}
        </form>
      )}
    </div>
  );
}
