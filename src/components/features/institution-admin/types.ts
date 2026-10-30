export type AdminIconKey =
  | 'dashboard'
  | 'launchpad'
  | 'clipboard'
  | 'applications'
  | 'people'
  | 'idCard'
  | 'import'
  | 'requests'
  | 'academics'
  | 'attendance'
  | 'exams'
  | 'tests'
  | 'ptm'
  | 'fees'
  | 'collect'
  | 'defaulters'
  | 'families'
  | 'ledger'
  | 'payroll'
  | 'communication'
  | 'reports'
  | 'growth'
  | 'settings'
  | 'students'
  | 'lectures'
  | 'resources';

export type AdminNavItem = {
  href: string;
  label: string;
  icon: AdminIconKey;
  exact?: boolean;
};

export type AdminNavGroup = {
  key: string;
  label: string;
  items: AdminNavItem[];
};

export type AdminOrganizationOption = {
  id: string;
  name: string;
  role: string;
};
