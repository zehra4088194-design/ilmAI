import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';

/**
 * Service-role client scoped to schema `wallet`. NEVER import from client components:
 * the service-role key must not reach the browser ('server-only' enforces this at build time).
 * `wallet` must be listed in Supabase > Settings > API > Exposed schemas.
 */
export function walletDb() {
  return (createServiceClient() as any).schema('wallet');
}

export function publicDb() {
  return createServiceClient() as any;
}

type RpcResult<T> = { data: T | null; error: { message?: string; code?: string } | null };

export async function walletRpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = (await walletDb().rpc(fn, args)) as RpcResult<T>;
  if (error) {
    const err = new Error(error.message || `wallet.${fn} failed`);
    (err as Error & { code?: string }).code = error.code;
    throw err;
  }
  return data as T;
}
