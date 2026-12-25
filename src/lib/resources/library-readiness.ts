import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';

type CatalogResource = { id: string; has_context_text?: boolean | null };

/**
 * Read only saved-bank readiness metadata for resource IDs already authorized
 * and filtered by the calling Library catalog page. No question/answer content
 * is selected or sent to the client, and this does not change file-quiz access.
 *
 * The JSON-path predicate requires at least one stored question in any of the
 * saved sections, independently of companion text. Return null for an
 * unavailable lookup rather than claiming that a ready bank is empty.
 */
export async function readSavedLibraryQuestionReadyIds(visibleResources: readonly CatalogResource[]): Promise<Set<string> | null> {
  const visibleIds = [...new Set(visibleResources.map(resource => resource.id).filter(Boolean))];
  if (!visibleIds.length) return new Set<string>();
  const allowed = new Set(visibleIds);
  const ready = new Set<string>();
  try {
    const db = createServiceClient();
    // Bound request lengths; the catalog already limits the rows shown.
    for (let offset = 0; offset < visibleIds.length; offset += 100) {
      const ids = visibleIds.slice(offset, offset + 100);
      const { data, error } = await db.from('resource_mcq_sets')
        .select('resource_id,status')
        .eq('resource_kind', 'library')
        .eq('status', 'ready')
        .in('resource_id', ids)
        .or('questions->>0.not.is.null,short_questions->>0.not.is.null,long_questions->>0.not.is.null,extended_questions->NUMERICAL->>0.not.is.null,extended_questions->numerical->>0.not.is.null');
      if (error || !data) return null;
      for (const row of data) {
        if (row.status === 'ready' && allowed.has(row.resource_id)) ready.add(row.resource_id);
      }
    }
    return ready;
  } catch {
    return null;
  }
}

export function summarizeLibraryReadiness(resources: readonly CatalogResource[], readyIds: ReadonlySet<string> | null) {
  return {
    companionTextCount: resources.filter(resource => resource.has_context_text === true).length,
    savedQuestionsReadyCount: readyIds === null ? null : resources.filter(resource => readyIds.has(resource.id)).length,
  };
}
