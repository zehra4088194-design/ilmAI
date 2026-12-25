import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

type Profile = Database['public']['Tables']['profiles']['Row'];

/** Exact authenticated self RPC. Never accepts a target profile ID from the caller. */
export async function getMyProfile(supabase: SupabaseClient, expectedUserId: string): Promise<Profile | null> {
  const { data, error } = await supabase.rpc('get_my_profile');
  if (error || !data || typeof data !== 'object' || Array.isArray(data) || data.id !== expectedUserId) return null;
  return data as Profile;
}
