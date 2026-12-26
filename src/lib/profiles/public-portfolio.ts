import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export type PublicPortfolio = {fullName:string;headline:string|null;bio:string|null;level:number;xp:number;streak:number;achievements:{name:string;icon_url:string|null}[]};
export async function getPublicPortfolio(supabase: SupabaseClient, slug: string): Promise<PublicPortfolio|null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length>48) return null;
  const {data,error}=await supabase.rpc('get_public_portfolio',{p_slug:slug});
  if (error || !data || typeof data!=='object' || Array.isArray(data)) return null;
  const row=data as PublicPortfolio;
  // Explicit allowlist even if the server response is later expanded.
  return {fullName:row.fullName || 'Student',headline:row.headline || null,bio:row.bio || null,level:row.level || 1,xp:row.xp || 0,streak:row.streak || 0,achievements:(Array.isArray(row.achievements)?row.achievements:[]).slice(0,8).map(a=>({name:a.name,icon_url:a.icon_url || null}))};
}
