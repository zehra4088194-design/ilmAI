import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getSchoolContext } from '@/lib/school-erp/access';
import { getCollegeContext } from '@/lib/college-erp/access';
import { InstitutionPlanSetup } from '@/components/features/institution/InstitutionPlanSetup';
export default async function InstitutionPlanSetupPage({searchParams}:{searchParams:Promise<{institutionType?:string;organizationId?:string}>}) {
 const supabase=await createClient(),{data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login?redirect=/institution-plan-setup');
 const query=await searchParams;
 if(query.institutionType&&query.institutionType!=='school'&&query.institutionType!=='college')redirect('/dashboard');
 if(query.institutionType!=='college'){
  const c=await getSchoolContext(supabase,user.id,query.organizationId);
  if(c&&['owner','admin'].includes(c.membership.member_role))return <InstitutionPlanSetup institutionType="school" organizationId={c.organization.id}/>;
 }
 if(query.institutionType!=='school'){
  const c=await getCollegeContext(supabase,user.id,query.organizationId);
  if(c&&['owner','admin'].includes(c.membership.member_role))return <InstitutionPlanSetup institutionType="college" organizationId={c.organization.id}/>;
 }
 redirect('/dashboard');
}
