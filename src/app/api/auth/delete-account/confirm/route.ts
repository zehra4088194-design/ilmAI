import { NextRequest, NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { matchesDeletionCode } from '@/lib/auth/deletion-code';
import { checkDailyLimit } from '@/lib/rate-limit';

function failure(error: string, status: number) { return NextResponse.json({ status: 'error', error }, { status }); }

// Targeted individual-account hotfix. Paid and shared institution accounts are
// deliberately held for the separately reviewed cancellation/handover cleanup.
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return failure('Not authenticated', 401);
    const body = await request.json().catch(() => null);
    const otp = body?.otp;
    if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return failure('Invalid OTP format', 400);
    const limit = await checkDailyLimit(user.id, 'ai_tool:account_deletion_confirm', 10);
    if (!limit.success) return failure('Too many verification attempts. Please try again later.', 429);
    const admin = await createAdminClient();
    const { data: deletionRequest, error: fetchError } = await admin.from('account_deletion_requests')
      .select('id,otp,expires_at').eq('user_id', user.id).maybeSingle();
    if (fetchError) return failure('Could not verify deletion request. Please try again.', 503);
    if (!deletionRequest) return failure('No deletion request found. Please request deletion first.', 400);
    if (Date.parse(deletionRequest.expires_at) <= Date.now()) {
      await admin.from('account_deletion_requests').delete().eq('id', deletionRequest.id).eq('otp', deletionRequest.otp);
      return failure('OTP has expired. Please request a new deletion confirmation.', 400);
    }
    if (!matchesDeletionCode(user.id, otp, deletionRequest.expires_at, deletionRequest.otp)) {
      return failure('Invalid or outdated OTP. Please check or request a new code.', 400);
    }
    // The live profiles FK cascades from auth.users. Do not delete the profile first.
    // Check shared/paid data before any irreversible operation. This intentionally
    // does not delete shared institution data or silently keep recurring billing on.
    const checks = await Promise.all([
      admin.from('subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', user.id).not('provider_subscription_id', 'is', null).neq('status', 'canceled'),
      admin.from('school_memberships').select('id', { count: 'exact', head: true }).eq('profile_id', user.id),
      admin.from('college_memberships').select('id', { count: 'exact', head: true }).eq('profile_id', user.id),
      admin.from('teacher_classes').select('id', { count: 'exact', head: true }).eq('teacher_id', user.id),
    ]);
    if (checks.some((check) => check.error || check.count === null)) return failure('Could not verify account dependencies. Please try again.', 503);
    if (checks[0].count) return failure('Cancel your recurring subscription before deleting this account.', 409);
    if (checks.slice(1).some((check) => (check.count ?? 0) > 0)) return failure('This account has shared classes or institution records. Contact support to complete the required handover before deletion.', 409);
    // Consume the exact current code once. Concurrent requests cannot both confirm.
    const { data: claimed, error: claimError } = await admin.from('account_deletion_requests').delete()
      .eq('id', deletionRequest.id).eq('user_id', user.id).eq('otp', deletionRequest.otp)
      .gt('expires_at', new Date().toISOString()).select('id').maybeSingle();
    if (claimError) return failure('Could not verify deletion request. Please try again.', 503);
    if (!claimed) return failure('This code is no longer valid. Request a new deletion code.', 409);
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      // Supabase may reject removal if storage objects or restrictive foreign keys
      // remain. No profile was manually removed and no success is returned.
      console.error('Account deletion failed:', deleteError.code ?? 'auth_delete_failed');
      return failure('Account could not be deleted. Request a new code or contact support to resolve remaining account data.', 409);
    }
    try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* Auth user has already been removed. */ }
    return NextResponse.json({ status: 'success', message: 'Account deleted successfully.' });
  } catch {
    return failure('An unexpected error occurred', 500);
  }
}
