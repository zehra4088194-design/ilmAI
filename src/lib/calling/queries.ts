import type { SupabaseClient } from '@supabase/supabase-js';
import type { CallDirectoryEntry, CallingSettings, InstitutionType } from './types';
import { DEFAULT_CALLING_SETTINGS } from './types';

const SETTINGS_TABLE: Partial<Record<InstitutionType, string>> = {
  school: 'school_calling_settings',
  college: 'college_calling_settings',
};

export async function getCallingSettings(
  supabase: SupabaseClient,
  institutionType: InstitutionType,
  organizationId: string
): Promise<CallingSettings> {
  if (institutionType === 'consumer') {
    return { organization_id: organizationId, ...DEFAULT_CALLING_SETTINGS };
  }

  const db = supabase as any;
  const { data } = await db
    .from(SETTINGS_TABLE[institutionType]!)
    .select('organization_id, enabled, allow_student_student, allow_student_staff, allow_parent_staff')
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (!data) return { organization_id: organizationId, ...DEFAULT_CALLING_SETTINGS, enabled: false };
  return data as CallingSettings;
}

export async function getCallDirectory(
  supabase: SupabaseClient,
  institutionType: InstitutionType,
  organizationId: string,
  excludeUserId?: string
): Promise<CallDirectoryEntry[]> {
  const db = supabase as any;

  const { data, error } = await db.rpc('get_scoped_call_directory', {
    p_context: institutionType,
    p_organization_id: institutionType === 'consumer' ? null : organizationId,
  });
  if (error || !data) return [];
  const list = data as CallDirectoryEntry[];
  return excludeUserId ? list.filter((item) => item.profile_id !== excludeUserId) : list;
}
