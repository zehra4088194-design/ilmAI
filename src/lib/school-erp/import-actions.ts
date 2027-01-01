'use server';

// ============================================
// SCHOOL BULK IMPORT
// Onboarding a real school means 400 students and 25 staff. Typing them into
// one-record-at-a-time forms is days of work and was the single biggest
// blocker to onboarding an institution, so this imports them from the CSV the
// school already has.
//
// Students rarely have their own email in Pakistani schools, so when the CSV
// has no email we mint a deterministic login from the admission number and
// hand the school a credentials CSV to distribute.
// ============================================

import { revalidatePath } from 'next/cache';
import {createHash} from 'node:crypto';
import {importBodyHash,verifyImportProof} from '@/lib/mobile/institution-import-proof';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { checkDailyLimit } from '@/lib/rate-limit';
import { getActiveSchoolOrganizationId, getSchoolContext, hasSchoolModule, hasSchoolPermission } from './access';
import { inviteOrFindProfileId } from '@/lib/auth/inviteOrFindProfile';
import { mapInstitutionRoleToProfileRole } from '@/lib/auth/mapInstitutionRoleToProfileRole';
import { parseCsv } from './csv';
import { INITIAL_SCHOOL_IMPORT_STATE, type SchoolImportState } from './import-types';
import { isOrganizationBillingActive, syncOrganizationSchoolGrants, grantSchoolSubscription } from './subscription-cascade';
import type { SchoolContext } from './types';

// One import request stays inside a server action's time budget at this size.
// Bigger files are rejected with a clear instruction rather than half-imported.
const MAX_ROWS = 400;
const STAFF_ROLES = ['teacher', 'staff', 'accountant', 'admissions', 'admin'];

function fail(message: string): SchoolImportState {
  return { ...INITIAL_SCHOOL_IMPORT_STATE, message };
}

async function importContext(module: 'people', explicitOrg?:string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('You must be signed in.');
  const organizationId = explicitOrg || await getActiveSchoolOrganizationId();
  const context = explicitOrg ? await getSchoolContext(supabase,user.id,explicitOrg) :
    ((organizationId ? await getSchoolContext(supabase, user.id, organizationId) : null) ||
    (await getSchoolContext(supabase, user.id)));
  if(explicitOrg&&(!context||context.organization.id!==explicitOrg||!['owner','admin'].includes(context.membership.member_role)))throw new Error('Current institution administrator access required.');
  if (!context || !hasSchoolPermission(context, 'people.manage')) {
    throw new Error('You do not have permission to import people.');
  }
  if (!hasSchoolModule(context, module)) throw new Error('This module is not included in your institution plan.');
  const limit = await checkDailyLimit(user.id, 'erp_mutation:import', 20);
  if (!limit.success) throw new Error('Import limit reached for today. Try again tomorrow.');
  return { context, admin: (await createAdminClient()) as any };
}

function generatePassword() {
  // Ambiguous characters removed: these get read aloud and copied by hand.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
}

function fallbackEmail(context: SchoolContext, identifier: string, nativeSafe=false) {
  const handle = identifier
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return nativeSafe? `${handle}-${createHash('sha256').update(identifier).digest('hex').slice(0,10)}.${context.organization.slug}.school-${context.organization.id.slice(0,8)}@students.ilmai.study`:`${handle}.${context.organization.slug}@students.ilmai.study`;
}

/**
 * Finds an existing account by email, or creates one. Returns the profile id
 * plus the generated password when a new login was minted, so the caller can
 * give the school something to hand out.
 */
async function resolveProfile(
  admin: any,
  email: string,
  fullName: string,
  phone: string | null,nativeRole?:string,controlled=false,approvedInvites:ReadonlySet<string>=new Set()
): Promise<{ id: string; password: string | null; invited?:boolean }> {
  const normalized = email.trim().toLowerCase();
  const { data: existing,error:lookupError } = await admin.from('profiles').select('id').eq('email', normalized).maybeSingle();
  if(nativeRole&&lookupError)throw new Error('Account lookup unavailable.');
  if (existing?.id) return { id: existing.id, password: null };
  // Native imports invite external mailboxes instead of minting a password for
  // an unverified third-party email. Controlled institutional IDs retain the
  // explicit one-time credentials flow.
  if(nativeRole&&!controlled){
   if(!approvedInvites.has(normalized))throw new Error('New invitation recipient was not approved. Review the file again.');
   const profile=await inviteOrFindProfileId(normalized,{fullNameHint:fullName,profileRole:mapInstitutionRoleToProfileRole(nativeRole)});
   return {id:profile.id,password:null,invited:profile.invited};
  }

  const password = generatePassword();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: normalized,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !created?.user?.id) {
    // Losing a race with another import (or a parent signing up mid-run) is
    // not an error — reuse whatever account now exists.
    const { data: retry } = await admin.from('profiles').select('id').eq('email', normalized).maybeSingle();
    if (retry?.id) return { id: retry.id, password: null };
    throw new Error(error?.message || 'Could not create a login for this person.');
  }

  await admin
    .from('profiles')
    .update({ full_name: fullName, ...(nativeRole?{role:mapInstitutionRoleToProfileRole(nativeRole)}:{}), ...(phone ? { phone } : {}) })
    .eq('id', created.user.id);
  return { id: created.user.id, password };
}

async function upsertMembership(admin: any, context: SchoolContext, profileId: string, role: string, extra: any = {}) {
  const {error}=await admin.from('school_memberships').upsert(
    {
      organization_id: context.organization.id,
      profile_id: profileId,
      member_role: role,
      status: 'active',
      updated_at: new Date().toISOString(),
      ...extra,
    },
    { onConflict: 'organization_id,profile_id,member_role' }
  );
  if(error)throw new Error('Membership could not be saved.');
}

export async function importSchoolStudents(
  _state: SchoolImportState,
  formData: FormData, explicitOrg?:string
): Promise<SchoolImportState> {
  let context: SchoolContext;
  let admin: any;
  try {
    ({ context, admin } = await importContext('people',explicitOrg));
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Import failed.');
  }

  const approvedInvites=new Set<string>();
  if(explicitOrg){
    let list:unknown;try{list=JSON.parse(String(formData.get('nativeInviteRecipients')||'[]'));}catch{return fail('Confirm the exact invitation recipients again.');}
    if(!Array.isArray(list)||list.length>200||list.some(x=>typeof x!=='string'||x.length>200))return fail('Invalid invitation recipients.');
    for(const address of list)approvedInvites.add(address);
    const hash=importBodyHash('school',explicitOrg,'students',String(formData.get('csv')||''),String(formData.get('academic_year_id')||''),String(formData.get('section_id')||''),[...approvedInvites]);
    if(!verifyImportProof(String(formData.get('nativeImportProof')||''),context.userId,hash))return fail('Review the exact file and invitations again before import.');
  }

  const academicYearId = String(formData.get('academic_year_id') || '').trim();
  const defaultSectionId = String(formData.get('section_id') || '').trim();
  const { rows } = parseCsv(String(formData.get('csv') || ''));
  if (!academicYearId) return fail('Select the academic year these students belong to.');
  const {data:year,error:yearError}=await admin.from('school_academic_years').select('id').eq('organization_id',context.organization.id).eq('id',academicYearId).maybeSingle();
  if(yearError||!year)return fail('Academic year is not in this institution.');
  if (!rows.length) return fail('The file has no data rows. Add a header row and at least one student.');
  if (rows.length > MAX_ROWS) return fail(`Import up to ${MAX_ROWS} students at a time. Split the file and re-upload.`);

  // Sections can be chosen once for the whole file, or named per row.
  const { data: sections } = await admin
    .from('school_sections')
    .select('id, name, school_classes(name,academic_year_id)')
    .eq('organization_id', context.organization.id).eq('is_active',true);
  const scopedSections=explicitOrg?(sections||[]).filter((s:any)=>(Array.isArray(s.school_classes)?s.school_classes[0]:s.school_classes)?.academic_year_id===academicYearId):(sections||[]);
  const sectionByName = new Map<string, string>();
  for (const section of scopedSections) {
    const className = (Array.isArray(section.school_classes) ? section.school_classes[0] : section.school_classes)?.name;
    sectionByName.set(String(section.name).toLowerCase(), section.id);
    if (className) sectionByName.set(`${className} ${section.name}`.toLowerCase(), section.id);
  }

  const [{ data: plan }, { count: activeStudents }] = await Promise.all([
    admin
      .from('school_organization_plan_settings')
      .select('max_students')
      .eq('organization_id', context.organization.id)
      .maybeSingle(),
    admin
      .from('school_enrollments')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', context.organization.id)
      .eq('status', 'active'),
  ]);
  const maxStudents = Number(plan?.max_students ?? 200);
  let seatsUsed = Number(activeStudents || 0);

  const state: SchoolImportState = { ...INITIAL_SCHOOL_IMPORT_STATE, errors: [], credentials: [] };

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row) continue;
    const line = index + 2; // +1 for the header, +1 because humans count from 1
    const fullName = row.full_name || row.name || row.student_name || '';
    const admissionNumber = row.admission_number || row.admission_no || row.roll_number || '';

    try {
      if (!fullName) throw new Error('full_name is required');
      if (!admissionNumber) throw new Error('admission_number is required');

      const sectionId = row.section ? sectionByName.get(row.section.toLowerCase()) || '' : defaultSectionId;
      if (!sectionId||!scopedSections.some((s:any)=>s.id===sectionId)) throw new Error('Section is not in this institution.');

      const { data: existingEnrollment } = await admin
        .from('school_enrollments')
        .select('id,student_id')
        .eq('organization_id', context.organization.id)
        .eq('academic_year_id', academicYearId)
        .eq('admission_number', admissionNumber)
        .maybeSingle();
      if (!existingEnrollment && seatsUsed >= maxStudents) {
        throw new Error(`Student limit reached (${maxStudents}). Upgrade the institution plan to add more.`);
      }

      const explicitEmail=(row.email||'').trim().toLowerCase();
      const email = explicitEmail || fallbackEmail(context, admissionNumber,!!explicitOrg);
      const student = explicitOrg&&existingEnrollment?.student_id&&!explicitEmail?{id:existingEnrollment.student_id,password:null}:await resolveProfile(admin,email,fullName,row.phone||null,explicitOrg?'student':undefined,!explicitEmail,approvedInvites);
      if(explicitOrg&&existingEnrollment?.student_id&&existingEnrollment.student_id!==student.id)throw new Error('Admission or registration number belongs to another existing student.');

      if (student.password) {
        state.credentials.push({ name: fullName, email, password: student.password, role: 'student' });
      }

      await upsertMembership(admin, context, student.id, 'student');
      const { error: enrollmentError } = await admin.from('school_enrollments').upsert(
        {
          organization_id: context.organization.id,
          academic_year_id: academicYearId,
          section_id: sectionId,
          student_id: student.id,
          admission_number: admissionNumber,
          roll_number: row.roll_number || null,
          status: 'active',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'organization_id,academic_year_id,student_id' }
      );
      if (enrollmentError) throw new Error(enrollmentError.message);

      const guardianName = row.guardian_name || row.father_name || '';
      const guardianEmail = (row.guardian_email || '').trim().toLowerCase();
      if (guardianName || guardianEmail) {
        const resolvedGuardianEmail = guardianEmail || fallbackEmail(context, `g-${admissionNumber}`,!!explicitOrg);
        const guardian = await resolveProfile(
          admin,
          resolvedGuardianEmail,
          guardianName || `${fullName} guardian`,
          row.guardian_phone || null,explicitOrg?'parent':undefined,!guardianEmail,approvedInvites
        );
        if (guardian.password) {
          state.credentials.push({
            name: guardianName || `${fullName} guardian`,
            email: resolvedGuardianEmail,
            password: guardian.password,
            role: 'parent',
          });
        }
        await upsertMembership(admin, context, guardian.id, 'parent');
        const {error:guardianError}=await admin.from('school_guardians').upsert(
          {
            organization_id: context.organization.id,
            student_id: student.id,
            guardian_id: guardian.id,
            relationship: row.guardian_relationship || 'guardian',
            is_primary: true,
            receives_alerts: true,
          },
          { onConflict: 'organization_id,student_id,guardian_id' }
        );
        if(guardianError)throw new Error('Guardian relationship could not be saved.');
        if(explicitOrg)await grantSchoolSubscription(context.organization.id,guardian.id);
      }
      if(explicitOrg)await grantSchoolSubscription(context.organization.id,student.id);

      if (existingEnrollment) state.updated += 1;
      else {
        state.created += 1;
        seatsUsed += 1;
      }
    } catch (error) {
      state.failed += 1;
      state.errors.push({
        row: line,
        name: fullName || admissionNumber || `Row ${line}`,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  await finishImport(admin, context, state, 'students',!!explicitOrg);
  return state;
}

export async function importSchoolStaff(_state: SchoolImportState, formData: FormData, explicitOrg?:string): Promise<SchoolImportState> {
  let context: SchoolContext;
  let admin: any;
  try {
    ({ context, admin } = await importContext('people',explicitOrg));
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Import failed.');
  }

  const approvedInvites=new Set<string>();
  if(explicitOrg){
    let list:unknown;try{list=JSON.parse(String(formData.get('nativeInviteRecipients')||'[]'));}catch{return fail('Confirm the exact invitation recipients again.');}
    if(!Array.isArray(list)||list.length>200||list.some(x=>typeof x!=='string'||x.length>200))return fail('Invalid invitation recipients.');
    for(const address of list)approvedInvites.add(address);
    const hash=importBodyHash('school',explicitOrg,'staff',String(formData.get('csv')||''),String(formData.get('academic_year_id')||''),String(formData.get('section_id')||''),[...approvedInvites]);
    if(!verifyImportProof(String(formData.get('nativeImportProof')||''),context.userId,hash))return fail('Review the exact file and invitations again before import.');
  }

  const { rows } = parseCsv(String(formData.get('csv') || ''));
  if (!rows.length) return fail('The file has no data rows. Add a header row and at least one staff member.');
  if (rows.length > MAX_ROWS) return fail(`Import up to ${MAX_ROWS} staff at a time. Split the file and re-upload.`);

  const state: SchoolImportState = { ...INITIAL_SCHOOL_IMPORT_STATE, errors: [], credentials: [] };

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row) continue;
    const line = index + 2;
    const fullName = row.full_name || row.name || '';
    const role = (row.role || row.member_role || 'teacher').toLowerCase();

    try {
      if (!fullName) throw new Error('full_name is required');
      if (!STAFF_ROLES.includes(role)||explicitOrg&&role==='admin'&&context.membership.member_role!=='owner') throw new Error('Staff role is not permitted for this importer.');

      const explicitEmail=(row.email||'').trim().toLowerCase();
      const email=explicitEmail||fallbackEmail(context,explicitOrg?(row.employee_code||fullName):`${fullName}-${line}`,!!explicitOrg);
      const member=await resolveProfile(admin,email,fullName,row.phone||null,explicitOrg?role:undefined,!explicitEmail,approvedInvites);
      if (member.password) state.credentials.push({ name: fullName, email, password: member.password, role });

      await upsertMembership(admin, context, member.id, role, {
        employee_code: row.employee_code || null,
        designation: row.designation || null,
      });

      if(explicitOrg)await grantSchoolSubscription(context.organization.id,member.id);
      if (member.password||member.invited) state.created += 1;
      else state.updated += 1;
    } catch (error) {
      state.failed += 1;
      state.errors.push({
        row: line,
        name: fullName || `Row ${line}`,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  await finishImport(admin, context, state, 'staff',!!explicitOrg);
  return state;
}

async function finishImport(admin: any, context: SchoolContext, state: SchoolImportState, kind: string, nativeSafe=false) {
  const touched = state.created + state.updated;
  if (!nativeSafe && touched && (await isOrganizationBillingActive(admin, context.organization.id))) {
    // Bulk grant so every freshly imported member gets the school's AI tier.
    await syncOrganizationSchoolGrants(context.organization.id, true);
  }

  await admin.from('school_audit_logs').insert({
    organization_id: context.organization.id,
    actor_user_id: context.userId,
    action: 'import',
    entity_type: `${kind}_csv`,
    metadata: { created: state.created, updated: state.updated, failed: state.failed },
  });

  state.success = state.failed === 0 && touched > 0;
  state.message = touched
    ? `${state.created} created, ${state.updated} updated${state.failed ? `, ${state.failed} failed` : ''}.`
    : 'Nothing was imported. Check the errors below.';
  revalidatePath('/school-admin/people');
  revalidatePath('/school-admin');
}
