import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { requireCollegeContext } from '@/lib/college-erp/access';
import { getCollegeIdCardRoster } from '@/lib/college-erp/queries';
import { StudentIdCardGenerator } from '@/components/features/id-cards/StudentIdCardGenerator';

export default async function CollegeIdCardsPage() {
  const { supabase, context } = await requireCollegeContext('people.read', 'people');
  if (!context || !['owner','admin'].includes(context.membership.member_role)) redirect('/college-admin');
  const { sections, students } = await getCollegeIdCardRoster(supabase, context);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Student ID cards"
        description="Pick a section or search a student, tick who needs a card, and print or save as PDF."
      />
      <StudentIdCardGenerator
        students={students.map(({guardianPhone: _phone,...student}) => student)}
        institutionType="college"
        organizationId={context.organization.id}
        sections={sections}
        branding={{
          orgName: context.organization.name,
          orgLogoUrl: context.organization.logo_url,
          orgAddress: context.organization.address,
          idLabel: 'Registration No.',
          principalName: context.organization.principal_name,
          principalSignatureUrl: context.organization.principal_signature_url,
        }}
      />
    </div>
  );
}
