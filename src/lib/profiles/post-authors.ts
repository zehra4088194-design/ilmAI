import 'server-only';
import { createAdminClient } from '@/lib/supabase/server';

export type PostAuthorCard = { full_name: string | null; avatar_url: string | null; is_ai_operated?: boolean };
const MAX_AUTHORS = 500;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Internal only. IDs must come from the request-RLS-filtered visible post/reply rows,
 * never from a client-provided list of profile IDs. Anonymous readers see generic labels. */
export async function getVisiblePostAuthorCards(ids: unknown[], signedIn: boolean): Promise<Map<string, PostAuthorCard>> {
  if (!signedIn) return new Map();
  const unique = [...new Set(ids.filter((id): id is string => typeof id === 'string' && uuid.test(id)))].slice(0,MAX_AUTHORS);
  if (!unique.length) return new Map();
  try {
    const admin = await createAdminClient();
    const { data, error } = await admin.from('profiles').select('id, full_name, avatar_url, is_ai_operated').in('id',unique);
    if (error) return new Map();
    return new Map((data || []).map(p => [p.id, { full_name: p.full_name, avatar_url: p.avatar_url, is_ai_operated: p.is_ai_operated ?? false }]));
  } catch { return new Map(); }
}

export function postAuthorCard(cards: Map<string,PostAuthorCard>, id: string, label='ilm AI user'): PostAuthorCard {
  const p=cards.get(id);
  return p ? { full_name:p.full_name || label,avatar_url:p.avatar_url || null,...(p.is_ai_operated ? {is_ai_operated:true}: {}) } : {full_name:label,avatar_url:null};
}
