import Link from 'next/link';
import { ArrowLeft, GraduationCap, IdCard, Upload, UserPlus, Users } from 'lucide-react';

export type PeopleAction = 'add-student' | 'add-staff' | 'link-guardian';

export function getPeopleAction(
  value: string | string[] | undefined,
  canEnroll: boolean,
  canManage: boolean
): PeopleAction | null {
  if (value === 'add-student' && canEnroll) return value;
  if ((value === 'add-staff' || value === 'link-guardian') && canManage) return value;
  return null;
}

/** Display only the actions already permitted by the institution's server-side role checks. */
export function AdminPeopleActions({
  kind,
  active,
  canEnroll,
  canManage,
  canPrintCards,
}: {
  kind: 'school' | 'college';
  active: PeopleAction | null;
  canEnroll: boolean;
  canManage: boolean;
  canPrintCards: boolean;
}) {
  const base = '/' + kind + '-admin/people';
  const actions = [
    {
      key: 'add-student',
      label: 'Add student',
      icon: GraduationCap,
      show: canEnroll,
      href: base + '?action=add-student#people-action',
    },
    {
      key: 'add-staff',
      label: 'Add teacher / staff',
      icon: UserPlus,
      show: canManage,
      href: base + '?action=add-staff#people-action',
    },
    {
      key: 'link-guardian',
      label: 'Link guardian',
      icon: Users,
      show: canManage,
      href: base + '?action=link-guardian#people-action',
    },
    { key: 'cards', label: 'Student ID cards', icon: IdCard, show: canPrintCards, href: base + '/id-cards' },
    { key: 'import', label: 'Bulk import', icon: Upload, show: canManage, href: base + '/import' },
  ].filter((item) => item.show);
  if (!actions.length) return null;
  return (
    <nav aria-label="People actions" className="flex flex-wrap items-center gap-2">
      {active && (
        <Link
          href={base}
          className="border-border hover:bg-muted inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to directory
        </Link>
      )}
      {actions.map(({ key, label, icon: Icon, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? 'page' : undefined}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${active === key ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:bg-muted'}`}
        >
          <Icon aria-hidden="true" className="h-4 w-4" /> {label}
        </Link>
      ))}
    </nav>
  );
}
