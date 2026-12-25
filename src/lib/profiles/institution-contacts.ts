import 'server-only';
import { createAdminClient } from '@/lib/supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SchoolContext } from '@/lib/school-erp/types';
import type { CollegeContext } from '@/lib/college-erp/types';

type Context = SchoolContext | CollegeContext;
type Purpose = 'people' | 'attendance' | 'fees';
type ContactCard = { id:string; full_name:string|null; phone:string|null };
type GuardianSource = { student_id:string; guardian_id:string };
type MemberSource = { profile_id:string; status:string };

const allowedRoles:Record<Purpose,readonly string[]> = {
  people:['owner','admin','coordinator'],
  attendance:['owner','admin','coordinator'],
  fees:['owner','admin','accountant'],
};
const requiredPermission = {people:'people.manage',attendance:'attendance.manage',fees:'fees.read'} as const;
function mayDisplay(context:Context,purpose:Purpose) {
  return context.membership.status==='active'
    && context.membership.organization_id===context.organization.id
    && allowedRoles[purpose].includes(context.membership.member_role)
    && (context.permissions as readonly string[]).includes(requiredPermission[purpose]);
}
async function contactCards(ids:string[]):Promise<Map<string,ContactCard>> {
  const unique=[...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const admin=await createAdminClient();
  // Batch requests to avoid excessive URL lengths on large institution rosters.
  const output=new Map<string,ContactCard>();
  for(let i=0;i<unique.length;i+=100) {
    const {data,error}=await admin.from('profiles').select('id,full_name,phone').in('id',unique.slice(i,i+100));
    if(error) continue;
    for(const p of data||[]) output.set(p.id,{id:p.id,full_name:p.full_name,phone:p.phone});
  }
  return output;
}

/** Only trusted server callers; source rows must be selected under request RLS, filtered
 * by current organization. Raw institutional phone data is never a general contact directory. */
export async function officialMembershipPhones(context:Context,rows:MemberSource[]) {
  if(!mayDisplay(context,'people')) return new Map<string,ContactCard>();
  return contactCards(rows.filter(row=>row.status==='active').map(row=>row.profile_id));
}

/** Official guardian contact data only for current enrollments returned by request RLS,
 * and authorized administrative attendance, people or fee management contexts. */
export async function officialGuardianContacts(
  supabase:SupabaseClient,kind:'school'|'college',context:Context,
  purpose:Purpose,links:GuardianSource[]
) {
  if(!mayDisplay(context,purpose)||!links.length) return new Map<string,ContactCard>();
  const studentIds=[...new Set(links.map(row=>row.student_id).filter(Boolean))];
  const active=new Set<string>();
  for(let i=0;i<studentIds.length;i+=100) {
    const {data,error}=await supabase.from(kind+'_enrollments').select('student_id')
      .eq('organization_id',context.organization.id).eq('status','active').in('student_id',studentIds.slice(i,i+100));
    if(!error) for(const row of data||[]) active.add(row.student_id);
  }
  return contactCards(links.filter(row=>active.has(row.student_id)).map(row=>row.guardian_id));
}

/** Only for server notification delivery, after the existing authenticated
 * communication.manage check and organization/RLS-scoped recipient query. */
export async function institutionDeliveryContacts(ids:string[]) {
  const unique=[...new Set(ids.filter(Boolean))];
  const result=new Map<string,{profile_id:string;email:string|null;phone:string|null}>();
  if(!unique.length) return result;
  const admin=await createAdminClient();
  for(let i=0;i<unique.length;i+=100) {
    const {data,error}=await admin.from('profiles').select('id,email,phone').in('id',unique.slice(i,i+100));
    if(error) throw new Error('Could not resolve announcement delivery contacts.');
    for(const p of data||[]) result.set(p.id,{profile_id:p.id,email:p.email,phone:p.phone});
  }
  return result;
}
