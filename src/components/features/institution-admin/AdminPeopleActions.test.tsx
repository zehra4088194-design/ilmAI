import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminPeopleActions, getPeopleAction } from './AdminPeopleActions';
import { AdminSecondarySection } from './AdminSecondarySection';
import { AdminTodayActions } from './AdminTodayActions';
import { PeopleDirectoryTable } from '../school-erp/PeopleDirectoryTable';
import SchoolPeoplePage from '@/app/school-admin/people/page';
import CollegePeoplePage from '@/app/college-admin/people/page';

const mock = vi.hoisted(() => ({
  manage: true,
  enroll: true,
  memberRole: 'owner',
  action: vi.fn(),
  context: { organization: { id: 'fixture-institution' }, membership: { member_role: 'owner' } },
  data: {
    memberships: [
      {
        id: 'student',
        member_role: 'student',
        status: 'active',
        designation: null,
        profiles: { full_name: 'Synthetic student', email: 'student@example.invalid', phone: null },
      },
      {
        id: 'teacher',
        member_role: 'teacher',
        status: 'active',
        designation: 'Maths',
        profiles: { full_name: 'Synthetic teacher', email: 'teacher@example.invalid', phone: null },
      },
      {
        id: 'parent',
        member_role: 'parent',
        status: 'active',
        designation: null,
        profiles: { full_name: 'Synthetic guardian', email: 'guardian@example.invalid', phone: null },
      },
    ],
    enrollments: [],
    years: [],
    sections: [],
    activeStudentCount: 1,
    planSettings: { max_students: 10 },
  },
}));
vi.mock('@/lib/school-erp/access', () => ({
  requireSchoolContext: vi.fn(async () => ({
    supabase: {},
    context: { ...mock.context, membership: { member_role: mock.memberRole } },
  })),
  hasSchoolPermission: (_context: unknown, permission: string) =>
    permission === 'people.manage' ? mock.manage : mock.enroll,
}));
vi.mock('@/lib/college-erp/access', () => ({
  requireCollegeContext: vi.fn(async () => ({
    supabase: {},
    context: { ...mock.context, membership: { member_role: mock.memberRole } },
  })),
  hasCollegePermission: (_context: unknown, permission: string) =>
    permission === 'people.manage' ? mock.manage : mock.enroll,
}));
vi.mock('@/lib/school-erp/queries', () => ({ getSchoolPeople: vi.fn(async () => mock.data) }));
vi.mock('@/lib/college-erp/queries', () => ({ getCollegePeople: vi.fn(async () => mock.data) }));
vi.mock('@/lib/school-erp/actions', () => ({
  addSchoolMember: mock.action,
  enrollStudent: mock.action,
  linkGuardian: mock.action,
}));
vi.mock('@/lib/college-erp/actions', () => ({
  addCollegeMember: mock.action,
  enrollCollegeStudent: mock.action,
  linkCollegeGuardian: mock.action,
}));
vi.mock('@/components/features/calling/CallButton', () => ({ CallButton: () => null }));

beforeEach(() => {
  mock.manage = true;
  mock.enroll = true;
  mock.memberRole = 'owner';
});
afterEach(cleanup);

describe('People administration compact navigation', () => {
  it('checks the requested action against the same permission gates', () => {
    expect(getPeopleAction('add-student', true, false)).toBe('add-student');
    expect(getPeopleAction('add-student', false, true)).toBeNull();
    expect(getPeopleAction('add-staff', true, false)).toBeNull();
    expect(getPeopleAction('link-guardian', true, true)).toBe('link-guardian');
    expect(getPeopleAction(['add-staff'], true, true)).toBeNull();
    expect(getPeopleAction('unrecognized', true, true)).toBeNull();
  });

  for (const [kind, page] of [
    ['school', SchoolPeoplePage],
    ['college', CollegePeoplePage],
  ] as const) {
    it(`${kind}: default shows the primary directory and permitted action links but no form`, async () => {
      const { container } = render(await page({ searchParams: Promise.resolve({}) }));
      expect(screen.getByText('Directory')).toBeInTheDocument();
      expect(screen.getByText('Synthetic student')).toBeInTheDocument();
      expect(container.querySelector('form')).toBeNull();
      expect(screen.getByRole('link', { name: 'Add student' })).toHaveAttribute(
        'href',
        `/${kind}-admin/people?action=add-student#people-action`
      );
      expect(screen.getByRole('link', { name: 'Student ID cards' })).toHaveAttribute(
        'href',
        `/${kind}-admin/people/id-cards`
      );
      expect(screen.getByRole('link', { name: 'Bulk import' })).toHaveAttribute('href', `/${kind}-admin/people/import`);
    });
    it.each(['add-student', 'add-staff', 'link-guardian'] as const)(
      `${kind}: opens only selected %s form`,
      async (action) => {
        const { container } = render(await page({ searchParams: Promise.resolve({ action }) }));
        expect(container.querySelectorAll('form')).toHaveLength(1);
        expect(screen.getByRole('link', { name: 'Back to directory' })).toHaveAttribute(
          'href',
          `/${kind}-admin/people`
        );
        const name = action === 'add-student' ? 'student_email' : action === 'add-staff' ? 'email' : 'guardian_email';
        expect(container.querySelector(`form input[name="${name}"]`)).toBeInTheDocument();
        expect(screen.getByText('Directory')).toBeInTheDocument();
      }
    );
    it(`${kind}: unauthorized direct action URL never renders a form or manage tools`, async () => {
      mock.manage = false;
      mock.enroll = false;
      mock.memberRole = 'teacher';
      const { container } = render(await page({ searchParams: Promise.resolve({ action: 'add-staff' }) }));
      expect(container.querySelector('form')).toBeNull();
      expect(screen.queryByRole('link', { name: 'Add teacher / staff' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Student ID cards' })).toBeNull();
      expect(screen.getByText('Directory')).toBeInTheDocument();
    });
  }

  it('filters the already scoped synthetic directory by role and search', async () => {
    render(<PeopleDirectoryTable memberships={mock.data.memberships} />);
    fireEvent.click(screen.getByRole('button', { name: /Students/ }));
    expect(screen.getByText('Synthetic student')).toBeInTheDocument();
    expect(screen.queryByText('Synthetic teacher')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Teachers & staff/ }));
    expect(screen.getByText('Synthetic teacher')).toBeInTheDocument();
    expect(screen.queryByText('Synthetic guardian')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Guardians/ }));
    expect(screen.getByText('Synthetic guardian')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Search people/), { target: { value: 'no-match' } });
    await waitFor(() => expect(screen.getByText('No matching people.')).toBeInTheDocument());
  });
  it('Today quick link opens the selected student form', () => {
    render(
      <AdminTodayActions
        kind="school"
        canEnroll
        canReadPeople
        canManageAttendance={false}
        canManageFees={false}
        canManagePeople={false}
        canPrintCards={false}
      />
    );
    expect(screen.getByRole('link', { name: /Add \/ connect student/ })).toHaveAttribute(
      'href',
      '/school-admin/people?action=add-student#people-action'
    );
  });
  it('secondary contents remain present and the disclosure defaults open for alerts only', () => {
    const { container, rerender } = render(
      <AdminSecondarySection title="More">
        <a href="/report">Report</a>
      </AdminSecondarySection>
    );
    expect(container.querySelector('details')).not.toHaveAttribute('open');
    expect(screen.getByText('Report')).toHaveAttribute('href', '/report');
    rerender(
      <AdminSecondarySection title="Alerts" defaultOpen>
        <span>Actual alert</span>
      </AdminSecondarySection>
    );
    expect(container.querySelector('details')).toHaveAttribute('open');
  });
});
