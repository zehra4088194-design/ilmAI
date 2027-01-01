import { redirect } from 'next/navigation';
import { GraduationCap, UserPlus, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SchoolActionForm } from '@/components/features/school-erp/SchoolActionForm';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { AdminPeopleActions, getPeopleAction } from '@/components/features/institution-admin/AdminPeopleActions';
import { PeopleDirectoryTable } from '@/components/features/school-erp/PeopleDirectoryTable';
import { addSchoolMember, enrollStudent, linkGuardian } from '@/lib/school-erp/actions';
import { hasSchoolPermission, requireSchoolContext } from '@/lib/school-erp/access';
import { getSchoolPeople } from '@/lib/school-erp/queries';

const selectClass = 'border-input bg-background h-10 w-full rounded-lg border px-3 text-sm';

export default async function SchoolPeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string | string[] }>;
}) {
  const { supabase, context } = await requireSchoolContext('people.read', 'people');
  if (!context) redirect('/school-admin');
  const data = await getSchoolPeople(supabase, context);
  const canManage = hasSchoolPermission(context, 'people.manage');
  const canEnroll = hasSchoolPermission(context, 'admissions.manage');
  const active = getPeopleAction((await searchParams).action, canEnroll, canManage);
  const canPrintCards = ['owner', 'admin'].includes(context.membership.member_role);
  const maxStudents = Number(data.planSettings?.max_students || 200);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="People"
        description="Students, teachers, staff, parents, enrollment and guardian relationships."
        action={
          <div className="border-border bg-card rounded-lg border px-4 py-2 text-right">
            <p className="text-muted-foreground text-[11px]">Student plan usage</p>
            <p className="font-bold">
              {data.activeStudentCount.toLocaleString()} / {maxStudents.toLocaleString()}
            </p>
          </div>
        }
      />
      <AdminPeopleActions
        kind="school"
        active={active}
        canEnroll={canEnroll}
        canManage={canManage}
        canPrintCards={canPrintCards}
      />
      {active && (
        <section id="people-action" aria-label="Selected people action" className="max-w-2xl">
          {active === 'add-staff' && (
            <Card className="border-violet-500/25 bg-violet-500/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-500">
                    <UserPlus className="h-4 w-4" />
                  </span>
                  Add teacher / staff
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SchoolActionForm action={addSchoolMember} submitLabel="Add teacher / staff">
                  <Input name="email" type="email" placeholder="Their email address" required />
                  <select name="member_role" className={selectClass} required>
                    <option value="">Role</option>
                    {['teacher', 'staff', 'accountant', 'admissions', 'coordinator', 'admin'].map((role) => (
                      <option key={role} value={role} className="capitalize">
                        {role}
                      </option>
                    ))}
                  </select>
                  <Input
                    name="designation"
                    placeholder="Title, e.g. Vice Principal, Discipline Incharge, Sports Coordinator"
                  />
                  <Input name="employee_code" placeholder="Employee code (optional)" />
                </SchoolActionForm>
                <p className="text-muted-foreground mt-3 text-xs">
                  No account yet? They&apos;ll get an email to set a password — no need to sign up first.
                  &quot;Coordinator&quot; is a flexible role — give them any title above (Vice Principal, Discipline
                  Incharge, Sports Coordinator, whatever your school calls it) and it shows everywhere instead of the
                  generic role name.
                </p>
              </CardContent>
            </Card>
          )}
          {active === 'add-student' && (
            <Card id="add-student" className="border-emerald-500/25 bg-emerald-500/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                    <GraduationCap className="h-4 w-4" />
                  </span>
                  Add student
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SchoolActionForm action={enrollStudent} submitLabel="Add student">
                  <Input name="student_name" placeholder="Student's full name" />
                  <Input name="student_email" type="email" placeholder="Their email address" required />
                  <select name="academic_year_id" className={selectClass} required>
                    <option value="">Academic year</option>
                    {data.years.map((item: any) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <select name="section_id" className={selectClass} required>
                    <option value="">Class / section</option>
                    {data.sections.map((item: any) => (
                      <option key={item.id} value={item.id}>
                        {item.school_classes?.name} - {item.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-3">
                    <Input name="admission_number" placeholder="Admission no. (auto if blank)" />
                    <Input name="roll_number" placeholder="Roll no. (optional)" />
                  </div>
                </SchoolActionForm>
                <p className="text-muted-foreground mt-3 text-xs">
                  New to ilm AI? That&apos;s fine — an account is created automatically and they get an email to set a
                  password.
                </p>
              </CardContent>
            </Card>
          )}
          {active === 'link-guardian' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-lg">
                    <Users className="h-4 w-4" />
                  </span>
                  Link guardian
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SchoolActionForm action={linkGuardian} submitLabel="Link guardian">
                  <select name="student_id" className={selectClass} required>
                    <option value="">Student</option>
                    {data.enrollments.map((item: any) => {
                      const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
                      return (
                        <option key={item.student_id} value={item.student_id}>
                          {profile?.full_name}
                        </option>
                      );
                    })}
                  </select>
                  <Input name="guardian_email" type="email" placeholder="Registered guardian email" required />
                  <Input name="relationship" placeholder="Mother / Father / Guardian" />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="is_primary" /> Primary guardian
                  </label>
                </SchoolActionForm>
              </CardContent>
            </Card>
          )}
        </section>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Directory</CardTitle>
        </CardHeader>
        <CardContent>
          <PeopleDirectoryTable
            institutionType="school"
            organizationId={context.organization.id}
            memberships={data.memberships.map((item: any) => ({
              id: item.id,
              member_role: item.member_role,
              designation: item.designation,
              status: item.status,
              profiles: Array.isArray(item.profiles) ? item.profiles[0] : item.profiles,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
