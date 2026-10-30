'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CircleAlert, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { saveCollegeStaffAttendance } from '@/lib/college-erp/actions';
import { INITIAL_COLLEGE_ACTION_STATE } from '@/lib/college-erp/types';

const STATUSES = ['present', 'absent', 'late', 'remote', 'leave'];

export function CollegeStaffAttendanceRegister({
  members,
  records,
  date,
}: {
  members: any[];
  records: any[];
  date: string;
}) {
  const initial = useMemo(
    () => Object.fromEntries(records.map((record) => [record.membership_id, record.status])),
    [records]
  );
  const [statuses, setStatuses] = useState<Record<string, string>>(initial);
  useEffect(() => setStatuses(initial), [initial]);
  const [state, action, pending] = useActionState(saveCollegeStaffAttendance, INITIAL_COLLEGE_ACTION_STATE);
  const entries = members.map((member) => ({
    membershipId: member.id,
    status: statuses[member.id] || 'present',
  }));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="attendance_date" value={date} />
      <input type="hidden" name="entries" value={JSON.stringify(entries)} />
      <div className="border-border divide-border divide-y overflow-hidden rounded-lg border">
        {members.map((member) => {
          const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
          return (
            <div key={member.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_180px] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{profile?.full_name || 'Staff member'}</p>
                <p className="text-muted-foreground text-xs capitalize">
                  {member.member_role}
                  {member.employee_code ? ` — ${member.employee_code}` : ''}
                </p>
              </div>
              <select
                value={statuses[member.id] || 'present'}
                onChange={(event) =>
                  setStatuses((current) => ({ ...current, [member.id]: event.target.value }))
                }
                className="border-input bg-background h-9 rounded-lg border px-3 text-sm"
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
        {!members.length && (
          <p className="text-muted-foreground p-6 text-center text-sm">No active staff members to mark.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || !members.length}>
          <Save className="h-4 w-4" />
          {pending ? 'Saving...' : 'Save staff attendance'}
        </Button>
        {state.message && (
          <span className={`flex items-center gap-1.5 text-xs ${state.success ? 'text-emerald-600' : 'text-destructive'}`}>
            {state.success ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleAlert className="h-3.5 w-3.5" />}
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
