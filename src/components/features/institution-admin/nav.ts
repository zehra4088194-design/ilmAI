import { isCollegeModuleEnabled, type CollegeModuleKey } from '@/lib/college-erp/modules';
import type { CollegePermission } from '@/lib/college-erp/types';
import { isSchoolModuleEnabled, type SchoolModuleKey } from '@/lib/school-erp/modules';
import type { SchoolPermission } from '@/lib/school-erp/types';
import type { AdminNavGroup, AdminNavItem } from './types';

type GatedItem<T extends string, M extends string> = AdminNavItem & {
  permission: T;
  module: M;
};

function visible<T extends string, M extends string>(
  groups: Array<{ key: string; label: string; items: Array<GatedItem<T, M>> }>,
  permissions: readonly T[],
  enabledModules: M[] | null,
  isModuleEnabled: (enabled: M[] | null, module: M) => boolean
): AdminNavGroup[] {
  const allowed = new Set(permissions);
  return groups
    .map((group) => ({
      key: group.key,
      label: group.label,
      items: group.items
        .filter((item) => allowed.has(item.permission) && isModuleEnabled(enabledModules, item.module))
        .map(({ permission: _permission, module: _module, ...item }) => item),
    }))
    .filter((group) => group.items.length > 0);
}

const SCHOOL_NAV: Array<{ key: string; label: string; items: Array<GatedItem<SchoolPermission, SchoolModuleKey>> }> = [
  {
    key: 'overview',
    label: 'Overview',
    items: [
      { href: '/school-admin', label: 'Dashboard', icon: 'dashboard', permission: 'dashboard.read', module: 'dashboard', exact: true },
      { href: '/school-admin/launchpad', label: 'Launchpad', icon: 'launchpad', permission: 'dashboard.read', module: 'dashboard' },
    ],
  },
  {
    key: 'people',
    label: 'Admissions & people',
    items: [
      { href: '/school-admin/admissions', label: 'Admissions', icon: 'clipboard', permission: 'admissions.read', module: 'admissions' },
      { href: '/school-admin/applications', label: 'Applications', icon: 'applications', permission: 'people.manage', module: 'people' },
      { href: '/school-admin/people', label: 'Students & staff', icon: 'people', permission: 'people.read', module: 'people' },
      { href: '/school-admin/people/id-cards', label: 'ID cards', icon: 'idCard', permission: 'people.read', module: 'people' },
      { href: '/school-admin/people/import', label: 'Bulk import', icon: 'import', permission: 'people.manage', module: 'people' },
      { href: '/school-admin/requests', label: 'Join requests', icon: 'requests', permission: 'people.manage', module: 'people' },
    ],
  },
  {
    key: 'academic',
    label: 'Academic operations',
    items: [
      { href: '/school-admin/academics', label: 'Academics', icon: 'academics', permission: 'academics.read', module: 'academics' },
      { href: '/school-admin/attendance', label: 'Attendance & leave', icon: 'attendance', permission: 'attendance.read', module: 'attendance' },
      { href: '/school-admin/exams', label: 'Exams & results', icon: 'exams', permission: 'exams.read', module: 'exams' },
      { href: '/school-admin/tests', label: 'AI Test Studio', icon: 'tests', permission: 'exams.manage', module: 'tests' },
      { href: '/school-admin/ptm', label: 'PTM meetings', icon: 'ptm', permission: 'ptm.read', module: 'ptm' },
    ],
  },
  {
    key: 'finance',
    label: 'Finance & HR',
    items: [
      { href: '/school-admin/fees', label: 'Fees', icon: 'fees', permission: 'fees.read', module: 'fees' },
      { href: '/school-admin/fees/collect', label: 'Collect payment', icon: 'collect', permission: 'fees.manage', module: 'fees' },
      { href: '/school-admin/fees/defaulters', label: 'Defaulters', icon: 'defaulters', permission: 'fees.read', module: 'fees' },
      { href: '/school-admin/fees/families', label: 'Family accounts', icon: 'families', permission: 'fees.manage', module: 'fees' },
      { href: '/school-admin/fees/ledger', label: 'Ledger', icon: 'ledger', permission: 'fees.read', module: 'fees' },
      { href: '/school-admin/payroll', label: 'Payroll', icon: 'payroll', permission: 'payroll.read', module: 'payroll' },
    ],
  },
  {
    key: 'communication',
    label: 'Communication',
    items: [
      { href: '/school-admin/communication', label: 'Announcements & inbox', icon: 'communication', permission: 'communication.read', module: 'communication' },
    ],
  },
  {
    key: 'insights',
    label: 'Insights',
    items: [
      { href: '/school-admin/reports', label: 'Reports & audit', icon: 'reports', permission: 'reports.read', module: 'reports' },
      { href: '/school-admin/growth', label: 'Growth', icon: 'growth', permission: 'reports.read', module: 'reports' },
    ],
  },
  {
    key: 'setup',
    label: 'Institution setup',
    items: [
      { href: '/school-admin/settings', label: 'Organization settings', icon: 'settings', permission: 'organization.manage', module: 'dashboard' },
    ],
  },
];

const COLLEGE_NAV: Array<{ key: string; label: string; items: Array<GatedItem<CollegePermission, CollegeModuleKey>> }> = [
  {
    key: 'overview',
    label: 'Overview',
    items: [
      { href: '/college-admin', label: 'Dashboard', icon: 'dashboard', permission: 'dashboard.read', module: 'dashboard', exact: true },
    ],
  },
  {
    key: 'people',
    label: 'Admissions & people',
    items: [
      { href: '/college-admin/admissions', label: 'Admissions', icon: 'clipboard', permission: 'admissions.read', module: 'admissions' },
      { href: '/college-admin/applications', label: 'Applications', icon: 'applications', permission: 'people.manage', module: 'people' },
      { href: '/college-admin/people', label: 'Students & faculty', icon: 'people', permission: 'people.read', module: 'people' },
      { href: '/college-admin/people/id-cards', label: 'ID cards', icon: 'idCard', permission: 'people.read', module: 'people' },
      { href: '/college-admin/people/import', label: 'Bulk import', icon: 'import', permission: 'people.manage', module: 'people' },
      { href: '/college-admin/requests', label: 'Join requests', icon: 'requests', permission: 'people.manage', module: 'people' },
    ],
  },
  {
    key: 'academic',
    label: 'Academic management',
    items: [
      { href: '/college-admin/academics', label: 'Academics', icon: 'academics', permission: 'academics.read', module: 'academics' },
      { href: '/college-admin/attendance', label: 'Attendance & leave', icon: 'attendance', permission: 'attendance.read', module: 'attendance' },
      { href: '/college-admin/exams', label: 'Exams & results', icon: 'exams', permission: 'exams.read', module: 'exams' },
    ],
  },
  {
    key: 'finance',
    label: 'Finance',
    items: [
      { href: '/college-admin/fees', label: 'Fees', icon: 'fees', permission: 'fees.read', module: 'fees' },
      { href: '/college-admin/fees/collect', label: 'Collect payment', icon: 'collect', permission: 'fees.manage', module: 'fees' },
      { href: '/college-admin/fees/defaulters', label: 'Defaulters', icon: 'defaulters', permission: 'fees.read', module: 'fees' },
      { href: '/college-admin/fees/families', label: 'Family accounts', icon: 'families', permission: 'fees.manage', module: 'fees' },
      { href: '/college-admin/fees/ledger', label: 'Ledger', icon: 'ledger', permission: 'fees.read', module: 'fees' },
    ],
  },
  {
    key: 'communication',
    label: 'Communication',
    items: [
      { href: '/college-admin/communication', label: 'Announcements & inbox', icon: 'communication', permission: 'communication.read', module: 'communication' },
    ],
  },
  {
    key: 'insights',
    label: 'Insights',
    items: [
      { href: '/college-admin/reports', label: 'Reports & audit', icon: 'reports', permission: 'reports.read', module: 'reports' },
      { href: '/college-admin/growth', label: 'Growth', icon: 'growth', permission: 'reports.read', module: 'reports' },
    ],
  },
  {
    key: 'setup',
    label: 'Institution setup',
    items: [
      { href: '/college-admin/settings', label: 'Organization settings', icon: 'settings', permission: 'organization.manage', module: 'dashboard' },
    ],
  },
];

export function buildSchoolAdminNav({
  permissions,
  enabledModules,
}: {
  permissions: readonly SchoolPermission[];
  enabledModules: SchoolModuleKey[] | null;
}): AdminNavGroup[] {
  return visible(SCHOOL_NAV, permissions, enabledModules, isSchoolModuleEnabled);
}

export function buildCollegeAdminNav({
  permissions,
  enabledModules,
}: {
  permissions: readonly CollegePermission[];
  enabledModules: CollegeModuleKey[] | null;
}): AdminNavGroup[] {
  return visible(COLLEGE_NAV, permissions, enabledModules, isCollegeModuleEnabled);
}

/**
 * Colleges provisioned under the pre-ERP `college_admins` schema have no memberships,
 * permissions or modules. They keep their legacy pages inside the shared shell until they
 * are migrated; the ERP routes above assume `college_*` tenant tables.
 */
export function buildLegacyCollegeAdminNav(): AdminNavGroup[] {
  return [
    {
      key: 'overview',
      label: 'Overview',
      items: [
        { href: '/college-admin', label: 'Dashboard', icon: 'dashboard', exact: true },
      ],
    },
    {
      key: 'people',
      label: 'People',
      items: [
        { href: '/college-admin/students', label: 'Students', icon: 'students' },
        { href: '/college-admin/requests', label: 'Join requests', icon: 'requests' },
      ],
    },
    {
      key: 'content',
      label: 'Academic content',
      items: [
        { href: '/college-admin/lectures', label: 'Lectures', icon: 'lectures' },
        { href: '/college-admin/resources', label: 'Resources', icon: 'resources' },
      ],
    },
    {
      key: 'setup',
      label: 'Institution setup',
      items: [
        { href: '/college-admin/settings', label: 'Organization settings', icon: 'settings' },
      ],
    },
  ];
}
