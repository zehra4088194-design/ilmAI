import Link from 'next/link';
import { CalendarCheck2, GraduationCap, IdCard, Wallet, UserPlus, Users } from 'lucide-react';
export function AdminTodayActions({
  kind,
  canEnroll,
  canManageAttendance,
  canManageFees,
  canReadPeople,
  canManagePeople,
  canPrintCards,
}: {
  kind: 'school' | 'college';
  canEnroll: boolean;
  canManageAttendance: boolean;
  canManageFees: boolean;
  canReadPeople: boolean;
  canManagePeople: boolean;
  canPrintCards: boolean;
}) {
  const base = '/' + kind + '-admin';
  const options = [
    {
      title: 'Add / connect student',
      desc: 'Enroll in a class or section',
      href: base + '/people?action=add-student#people-action',
      icon: GraduationCap,
      show: canEnroll,
    },
    {
      title: 'Mark attendance',
      desc: 'Open the daily register',
      href: base + '/attendance',
      icon: CalendarCheck2,
      show: canManageAttendance,
    },
    {
      title: 'Record fee payment',
      desc: 'Collect money already received',
      href: base + '/fees/collect',
      icon: Wallet,
      show: canManageFees,
    },
    {
      title: 'Print student cards',
      desc: 'Select students and print IDs',
      href: base + '/people/id-cards',
      icon: IdCard,
      show: canPrintCards,
    },
    {
      title: 'Review join requests',
      desc: 'Connect approved members',
      href: base + '/requests',
      icon: UserPlus,
      show: canManagePeople,
    },
    {
      title: 'Student & staff records',
      desc: 'Search the roster',
      href: base + '/people',
      icon: Users,
      show: canReadPeople,
    },
  ].filter((x) => x.show);
  if (!options.length) return null;
  return (
    <section aria-label="Today quick actions" className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">Today · Quick actions</h2>
        <p className="text-muted-foreground text-sm">Start the task you need. Everything else remains in the menu.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {options.map(({ title, desc, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="border-border bg-card hover:border-primary/50 flex items-start gap-2.5 rounded-lg border p-3"
          >
            <Icon className="text-primary mt-1 h-5 w-5 shrink-0" />
            <span>
              <strong className="block">{title}</strong>
              <span className="text-muted-foreground text-xs">{desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
