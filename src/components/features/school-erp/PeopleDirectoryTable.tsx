'use client';

import { useCallback, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { PersonSearchInput } from './PersonSearchInput';
import { useNameSearch } from '@/lib/hooks/useNameSearch';
import { CallButton } from '@/components/features/calling/CallButton';
import type { InstitutionType } from '@/lib/calling/types';

type MembershipRow = {
  id: string;
  member_role: string;
  designation: string | null;
  status: string;
  profiles: {
    id?: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    avatar_url?: string | null;
  } | null;
};

const directoryFilters = [
  { value: 'all', label: 'All' },
  { value: 'student', label: 'Students' },
  { value: 'staff', label: 'Teachers & staff' },
  { value: 'parent', label: 'Guardians' },
] as const;
type DirectoryFilter = (typeof directoryFilters)[number]['value'];
export function matchesDirectoryFilter(role: string, filter: DirectoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'staff')
    return ['owner', 'admin', 'coordinator', 'admissions', 'teacher', 'staff', 'accountant'].includes(role);
  return role === filter;
}

/**
 * Client-side searchable directory table with visible phone numbers. Calling no longer starts
 * an in-browser voice session; its action is a normal tel: link to the saved phone number.
 */
export function PeopleDirectoryTable({
  memberships,
  institutionType,
  organizationId,
}: {
  memberships: MembershipRow[];
  institutionType?: InstitutionType;
  organizationId?: string;
}) {
  const getSearchableText = useCallback(
    (item: MembershipRow) =>
      `${item.profiles?.full_name || ''} ${item.profiles?.email || ''} ${item.profiles?.phone || ''}`,
    []
  );
  const [roleFilter, setRoleFilter] = useState<DirectoryFilter>('all');
  const roleRows = useMemo(
    () => memberships.filter((item) => matchesDirectoryFilter(item.member_role, roleFilter)),
    [memberships, roleFilter]
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        directoryFilters.map(({ value }) => [
          value,
          memberships.filter((item) => matchesDirectoryFilter(item.member_role, value)).length,
        ])
      ),
    [memberships]
  );
  const { query, setQuery, filtered, isFiltering } = useNameSearch(roleRows, getSearchableText);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filter directory by role" className="flex flex-wrap gap-2">
        {directoryFilters.map(({ value, label }) => (
          <button
            type="button"
            key={value}
            aria-pressed={roleFilter === value}
            onClick={() => setRoleFilter(value)}
            className={`min-h-9 rounded-lg border px-3 py-1.5 text-sm font-medium ${roleFilter === value ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted'}`}
          >
            {label} <span className="text-muted-foreground text-xs">({counts[value]})</span>
          </button>
        ))}
      </div>
      <PersonSearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search people by name, email or phone..."
        resultCount={isFiltering ? filtered.length : undefined}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-muted-foreground border-b text-left text-xs">
            <tr>
              <th className="py-2">Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Designation</th>
              <th>Status</th>
              {institutionType && organizationId && <th className="text-center">Call</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id} className="border-b last:border-0">
                <td className="py-2 font-medium">{item.profiles?.full_name}</td>
                <td>{item.profiles?.email}</td>
                <td>{item.profiles?.phone || '-'}</td>
                <td className="capitalize">{item.member_role}</td>
                <td>{item.designation || '-'}</td>
                <td>
                  <Badge variant={item.status === 'active' ? 'secondary' : 'outline'}>{item.status}</Badge>
                </td>
                {institutionType && organizationId && (
                  <td className="text-center">
                    {item.profiles?.id && item.status === 'active' && (
                      <CallButton
                        institutionType={institutionType}
                        organizationId={organizationId}
                        target={{
                          userId: item.profiles.id,
                          name: item.profiles.full_name || 'Member',
                          avatarUrl: item.profiles.avatar_url || null,
                          phone: item.profiles.phone,
                        }}
                        className="mx-auto"
                      />
                    )}
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={institutionType && organizationId ? 7 : 6}
                  className="text-muted-foreground py-6 text-center"
                >
                  {isFiltering ? 'No matching people.' : 'No people in this category.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
