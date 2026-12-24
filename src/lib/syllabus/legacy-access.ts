import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { legacyAccessDecision, smartSyllabusEnabled } from './policy';

/**
 * Smart Syllabus remains an independent, approved-only test source.
 * Legacy endpoints may be used alongside it only when the administrator
 * explicitly enables the existing legacy access switch. Fail closed on
 * missing, malformed, or unavailable access state in Smart Syllabus mode.
 */
export async function legacyQuestionAccessAllowed(): Promise<boolean> {
  if (!smartSyllabusEnabled()) return true;
  try {
    const { data, error } = await (createServiceClient() as any)
      .from('legacy_question_access')
      .select('enabled')
      .eq('id', true)
      .maybeSingle();
    return legacyAccessDecision(true, error ? undefined : data?.enabled);
  } catch {
    return false;
  }
}
