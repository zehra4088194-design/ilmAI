import { AdminTodayActions } from '@/components/features/institution-admin/AdminTodayActions';
import { AdminSecondarySection } from '@/components/features/institution-admin/AdminSecondarySection';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  PhoneCall,
  ReceiptText,
  UserRoundCheck,
  Users2,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AdminEmptyState } from '@/components/features/institution-admin/AdminEmptyState';
import {
  AdminAttendanceTrendChart,
  AdminCollectionTrendChart,
} from '@/components/features/institution-admin/AdminDashboardCharts';
import { AdminMetricCard } from '@/components/features/institution-admin/AdminMetricCard';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { AdminSectionHeader } from '@/components/features/institution-admin/AdminSectionHeader';
import { AdminStatusBadge } from '@/components/features/institution-admin/AdminStatusBadge';
import { AbsenceAlertWidget } from '@/components/features/school-erp/AbsenceAlertWidget';
import { ReportsQuickLinks } from '@/components/features/school-erp/ReportsQuickLinks';
import { CallDirectoryList } from '@/components/features/calling/CallDirectoryList';
import { getCallDirectory, getCallingSettings } from '@/lib/calling/queries';
import { hasSchoolPermission, hasSchoolModule, requireSchoolContext } from '@/lib/school-erp/access';
import { getSchoolOverview, getTodayAbsences } from '@/lib/school-erp/queries';

export default async function SchoolAdminPage() {
  const { supabase, context } = await requireSchoolContext('dashboard.read');
  if (!context) redirect('/dashboard');

  const canReadAttendance = hasSchoolPermission(context, 'attendance.read');
  const canReadFees = hasSchoolPermission(context, 'fees.read');
  const canManageFees = hasSchoolPermission(context, 'fees.manage');
  const canReadAdmissions = hasSchoolPermission(context, 'admissions.read');
  const canReadPeople = hasSchoolPermission(context, 'people.read');
  const canReadReports = hasSchoolPermission(context, 'reports.read');

  const [overview, absences] = await Promise.all([
    getSchoolOverview(supabase, context),
    canReadAttendance ? getTodayAbsences(supabase, context) : Promise.resolve([]),
  ]);
  const callingSettings = await getCallingSettings(supabase, 'school', context.organization.id);
  const callDirectory = callingSettings.enabled
    ? await getCallDirectory(supabase, 'school', context.organization.id, context.userId)
    : [];

  const currency = context.organization.currency || 'PKR';
  const timeZone = context.organization.timezone || 'UTC';
  const counts = overview.counts;
  const students = counts.students;
  const marked = counts.markedToday;
  const present = counts.presentToday;
  const late = counts.lateToday;
  const absentOnly = Math.max(0, counts.absentToday - late);
  const unmarked = Math.max(0, students - marked);
  const attendanceRate = marked > 0 ? (present / marked) * 100 : 0;

  const money = (value: number) => {
    try {
      return new Intl.NumberFormat('en-PK', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(value);
    } catch {
      return `${currency} ${Math.round(value).toLocaleString()}`;
    }
  };

  const formatMoment = (value: string | null | undefined) => {
    if (!value) return '—';
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone }).format(new Date(value));
    } catch {
      return new Date(value).toISOString().slice(0, 10);
    }
  };

  const formatDay = (value: string | null | undefined) => {
    if (!value) return '—';
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
        new Date(`${value}T00:00:00Z`)
      );
    } catch {
      return value;
    }
  };

  const barSegments = [
    { key: 'present', count: present, className: 'bg-emerald-500' },
    { key: 'late', count: late, className: 'bg-amber-500' },
    { key: 'absent', count: absentOnly, className: 'bg-rose-500' },
    { key: 'unmarked', count: unmarked, className: 'bg-muted-foreground/20' },
  ].filter((segment) => segment.count > 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="School overview"
        description={`${context.organization.name} · daily operations, admissions, attendance and fee position for the current academic cycle.`}
      />

      <AdminTodayActions
        kind="school"
        canEnroll={hasSchoolPermission(context, 'admissions.manage') && hasSchoolModule(context, 'people')}
        canManageAttendance={
          hasSchoolPermission(context, 'attendance.manage') && hasSchoolModule(context, 'attendance')
        }
        canManageFees={canManageFees && hasSchoolModule(context, 'fees')}
        canReadPeople={canReadPeople && hasSchoolModule(context, 'people')}
        canPrintCards={
          ['owner', 'admin'].includes(context.membership.member_role) && hasSchoolModule(context, 'people')
        }
        canManagePeople={hasSchoolPermission(context, 'people.manage') && hasSchoolModule(context, 'people')}
      />
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Active students"
          value={students}
          icon={GraduationCap}
          helper={`${counts.classCount} classes · ${counts.sectionCount} sections`}
          href={canReadPeople ? '/school-admin/people' : undefined}
          tone="emerald"
        />
        <AdminMetricCard
          label="Attendance today"
          value={marked > 0 ? `${attendanceRate.toFixed(0)}%` : '—'}
          icon={CalendarCheck2}
          helper={marked > 0 ? `${marked} of ${students} students marked` : 'Not marked yet today'}
          href={canReadAttendance ? '/school-admin/attendance' : undefined}
          tone="sky"
        />
        <AdminMetricCard
          label="Open fee balance"
          value={canReadFees ? money(counts.outstandingAmount) : '—'}
          icon={Wallet}
          helper={canReadFees ? `${counts.overdueInvoices} invoices awaiting payment` : 'No fee access'}
          href={canReadFees ? '/school-admin/fees/defaulters' : undefined}
          tone="rose"
        />
        <AdminMetricCard
          label="Admissions to review"
          value={counts.pendingAdmissions}
          icon={ClipboardList}
          helper="Submitted, under review or waitlisted"
          href={canReadAdmissions ? '/school-admin/admissions' : undefined}
          tone="violet"
        />
      </section>

      <AdminSecondarySection
        title="Attendance & weekly overview"
        description="Detailed attendance, weekly activity and trends."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="gap-1">
              <AdminSectionHeader
                title="Attendance today"
                description="Present, late, absent and not-yet-marked students."
                action={
                  canReadAttendance ? (
                    <Button asChild size="sm" variant="ghost">
                      <Link href="/school-admin/attendance">
                        Open register <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            </CardHeader>
            <CardContent>
              {students > 0 ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-3xl font-bold tracking-tight">
                        {marked > 0 ? `${attendanceRate.toFixed(1)}%` : '—'}
                      </p>
                      <p className="text-muted-foreground text-xs">Present share of marked students</p>
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {marked} marked · {unmarked} not marked
                    </p>
                  </div>
                  <div
                    className="bg-muted flex h-3 overflow-hidden rounded-full"
                    role="img"
                    aria-label="Attendance breakdown"
                  >
                    {barSegments.map((segment) => (
                      <span
                        key={segment.key}
                        className={segment.className}
                        style={{ width: `${(segment.count / Math.max(students, 1)) * 100}%` }}
                      />
                    ))}
                  </div>
                  <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> Present <strong>{present}</strong>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-amber-500" /> Late <strong>{late}</strong>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-rose-500" /> Absent <strong>{absentOnly}</strong>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="bg-muted-foreground/20 h-2 w-2 rounded-full" /> Unmarked{' '}
                      <strong>{unmarked}</strong>
                    </span>
                  </div>
                </div>
              ) : (
                <AdminEmptyState
                  compact
                  icon={GraduationCap}
                  title="No active students yet"
                  description="Enroll students or import a roster to start tracking attendance."
                  action={
                    canReadPeople ? (
                      <Button asChild size="sm">
                        <Link
                          href={
                            hasSchoolPermission(context, 'admissions.manage')
                              ? '/school-admin/people?action=add-student#people-action'
                              : '/school-admin/people'
                          }
                        >
                          {hasSchoolPermission(context, 'admissions.manage') ? 'Add students' : 'Open directory'}
                        </Link>
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">This week</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { icon: UserRoundCheck, label: 'Active staff', value: counts.staff, tone: 'text-sky-600' },
                { icon: Clock, label: 'Homework due', value: counts.homeworkDueSoon, tone: 'text-amber-600' },
                { icon: Users2, label: 'PTM requests', value: counts.ptmPending, tone: 'text-violet-600' },
                { icon: CalendarDays, label: 'PTM scheduled', value: counts.ptmUpcoming, tone: 'text-emerald-600' },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-3">
                  <span className={`bg-muted flex h-8 w-8 items-center justify-center rounded-lg ${row.tone}`}>
                    <row.icon className="h-4 w-4" />
                  </span>
                  <span className="text-muted-foreground min-w-0 flex-1 truncate text-sm">{row.label}</span>
                  <span className="text-sm font-semibold">{row.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {(canReadAttendance || canReadFees) && (
          <section className="space-y-3">
            <AdminSectionHeader
              title="Last 7 days"
              description="Live attendance and fee-collection trends from this institution."
            />
            <div className="grid gap-4 lg:grid-cols-2">
              {canReadAttendance && <AdminAttendanceTrendChart data={overview.attendanceTrend} />}
              {canReadFees && <AdminCollectionTrendChart data={overview.collectionsTrend} currency={currency} />}
            </div>
          </section>
        )}
      </AdminSecondarySection>

      {(canReadAdmissions || canReadFees) && (
        <AdminSecondarySection
          title="Admissions & fee follow-ups"
          defaultOpen={
            (canReadAdmissions && overview.pendingAdmissionsList.length > 0) ||
            (canReadFees && overview.overdueInvoiceList.length > 0)
          }
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {canReadAdmissions && (
              <Card>
                <CardHeader>
                  <AdminSectionHeader
                    title="Admissions waiting"
                    description="Oldest applications that still need a decision."
                    action={
                      <Button asChild size="sm" variant="ghost">
                        <Link href="/school-admin/admissions">
                          Review <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    }
                  />
                </CardHeader>
                <CardContent>
                  {overview.pendingAdmissionsList.length ? (
                    <div className="divide-border divide-y">
                      {overview.pendingAdmissionsList.map((row: any) => (
                        <div key={row.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{row.applicant_name}</p>
                            <p className="text-muted-foreground truncate text-xs">
                              {row.applying_for_class} · {formatMoment(row.submitted_at)}
                            </p>
                          </div>
                          <AdminStatusBadge status={row.status} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <AdminEmptyState
                      compact
                      icon={CheckCircle2}
                      title="No admissions pending"
                      description="Every application has been reviewed."
                    />
                  )}
                </CardContent>
              </Card>
            )}

            {canReadFees && (
              <Card>
                <CardHeader>
                  <AdminSectionHeader
                    title="Fee follow-ups"
                    description={`${money(counts.collectedThisMonth)} collected this month.`}
                    action={
                      <Button asChild size="sm" variant="ghost">
                        <Link href="/school-admin/fees/defaulters">
                          Defaulters <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    }
                  />
                </CardHeader>
                <CardContent>
                  {overview.overdueInvoiceList.length ? (
                    <div className="divide-border divide-y">
                      {overview.overdueInvoiceList.map((invoice: any) => {
                        const profile = Array.isArray(invoice.profiles) ? invoice.profiles[0] : invoice.profiles;
                        const balance = Math.max(
                          0,
                          Number(invoice.total_amount || 0) - Number(invoice.paid_amount || 0)
                        );
                        return (
                          <div key={invoice.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{profile?.full_name || 'Student'}</p>
                              <p className="text-muted-foreground truncate text-xs">
                                {invoice.voucher_number || 'Voucher'} · due {formatDay(invoice.due_date)}
                              </p>
                            </div>
                            <div className="text-end">
                              <p className="text-sm font-semibold">{money(balance)}</p>
                              <AdminStatusBadge status={invoice.status} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <AdminEmptyState
                      compact
                      icon={CheckCircle2}
                      title="No overdue fees"
                      description="Every issued invoice is fully settled."
                    />
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </AdminSecondarySection>
      )}

      {(canReadFees || canReadAttendance) && (
        <AdminSecondarySection
          title="Recent payments & absence alerts"
          defaultOpen={canReadAttendance && absences.length > 0}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {canReadFees && (
              <Card>
                <CardHeader>
                  <AdminSectionHeader title="Recent payments" description="Latest receipts recorded by the fee desk." />
                </CardHeader>
                <CardContent>
                  {overview.recentPayments.length ? (
                    <div className="divide-border divide-y">
                      {overview.recentPayments.map((payment: any) => {
                        const invoice = Array.isArray(payment.school_fee_invoices)
                          ? payment.school_fee_invoices[0]
                          : payment.school_fee_invoices;
                        const profile = invoice
                          ? Array.isArray(invoice.profiles)
                            ? invoice.profiles[0]
                            : invoice.profiles
                          : null;
                        return (
                          <div key={payment.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                              <ReceiptText className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{profile?.full_name || 'Student'}</p>
                              <p className="text-muted-foreground truncate text-xs">
                                {invoice?.voucher_number || 'Voucher'} · {formatMoment(payment.paid_at)}
                              </p>
                            </div>
                            <p className="text-sm font-semibold">{money(Number(payment.amount || 0))}</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <AdminEmptyState
                      compact
                      icon={ReceiptText}
                      title="No payments yet"
                      description="Receipts will appear here as the fee desk records them."
                    />
                  )}
                </CardContent>
              </Card>
            )}

            {canReadAttendance && (
              <Card>
                <CardHeader>
                  <AdminSectionHeader
                    title="Absence alerts"
                    description="Students marked absent or late today, with guardian contacts."
                  />
                </CardHeader>
                <CardContent>
                  <AbsenceAlertWidget absences={absences} />
                </CardContent>
              </Card>
            )}
          </div>
        </AdminSecondarySection>
      )}

      <AdminSecondarySection
        title="Notices, calendar & more"
        description="Announcements, upcoming events and other available tools."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <AdminSectionHeader title="Recent announcements" description="Latest published notices." />
            </CardHeader>
            <CardContent className="space-y-2">
              {overview.announcements.map((item: any) => (
                <div
                  key={item.id}
                  className="border-border flex items-center justify-between gap-3 border-b py-2 last:border-0"
                >
                  <span className="truncate text-sm font-medium">{item.title}</span>
                  <AdminStatusBadge status={item.priority} />
                </div>
              ))}
              {!overview.announcements.length && (
                <AdminEmptyState
                  compact
                  icon={ClipboardList}
                  title="No announcements"
                  description="Published notices will appear here."
                />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <AdminSectionHeader title="Upcoming calendar" description="School events in the next few weeks." />
            </CardHeader>
            <CardContent className="space-y-2">
              {overview.events.map((item: any) => (
                <div key={item.id} className="border-border flex items-center gap-3 border-b py-2 last:border-0">
                  <CalendarDays className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.title}</span>
                  <span className="text-muted-foreground text-xs">{formatMoment(item.starts_at)}</span>
                </div>
              ))}
              {!overview.events.length && (
                <AdminEmptyState
                  compact
                  icon={CalendarDays}
                  title="No upcoming events"
                  description="Calendar entries will appear here."
                />
              )}
            </CardContent>
          </Card>
        </div>

        {callingSettings.enabled && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                  <PhoneCall className="h-4 w-4" />
                </span>
                Call directory
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CallDirectoryList
                institutionType="school"
                organizationId={context.organization.id}
                entries={callDirectory}
              />
            </CardContent>
          </Card>
        )}

        {canReadReports && (
          <Card>
            <CardHeader>
              <AdminSectionHeader title="Reports & exports" description="Jump into institutional reporting." />
            </CardHeader>
            <CardContent>
              <ReportsQuickLinks />
            </CardContent>
          </Card>
        )}
      </AdminSecondarySection>
    </div>
  );
}
