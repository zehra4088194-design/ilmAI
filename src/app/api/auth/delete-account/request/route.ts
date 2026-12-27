import { NextRequest, NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { newDeletionCode, deletionCodeHash } from '@/lib/auth/deletion-code';
import { checkDailyLimit } from '@/lib/rate-limit';
import { EmailDeliveryError, isEmailConfigured, sendEmail } from '@/lib/email/send';

const emailUnavailable = () => NextResponse.json(
  { status: 'error', error: 'Account deletion email is temporarily unavailable. Please try again later or contact support. Your account has not been deleted.' },
  { status: 503 }
);

function escapeHtml(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, (ch) => entities[ch] || ch);
}

// Send using the app's Resend transport. Supabase Auth SMTP and Brevo WhatsApp
// do not deliver this verification code. See docs/BREVO_SETUP.md.
async function sendDeletionEmail(email: string, otp: string, fullName: string): Promise<void> {
  await sendEmail({
    to: email,
    subject: 'Confirm your account deletion request',
    html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
              .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
              .otp-box { background: white; border: 2px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 8px; text-align: center; }
              .otp-text { font-size: 32px; font-weight: bold; letter-spacing: 4px; color: #667eea; font-family: monospace; }
              .warning { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 15px 0; border-radius: 4px; }
              .footer { color: #666; font-size: 12px; margin-top: 20px; text-align: center; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Account Deletion Request</h1>
              </div>
              <div class="content">
                <p>Hi ${escapeHtml(fullName)},</p>
                <p>We received a request to delete your ilm AI account. To confirm this action, please use the verification code below:</p>

                <div class="otp-box">
                  <div class="otp-text">${otp}</div>
                </div>

                <p><strong>This code will expire in 15 minutes.</strong></p>

                <div class="warning">
                  <strong>⚠️ Warning:</strong> Deleting your account is permanent. All your data, including progress, flashcards, notes, and settings will be permanently deleted and cannot be recovered.
                </div>

                <p>If you did not request account deletion, you can safely ignore this email. Your account remains active.</p>

                <p style="margin-top: 30px; color: #666;">Best regards,<br>The ilm AI Team</p>
              </div>
              <div class="footer">
                <p>This is an automated email. Please do not reply to this address.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    text: `
Account Deletion Request

Hi ${fullName},

We received a request to delete your ilm AI account. To confirm this action, please use the verification code below:

${otp}

This code will expire in 15 minutes.

⚠️ Warning: Deleting your account is permanent. All your data, including progress, flashcards, notes, and settings will be permanently deleted and cannot be recovered.

If you did not request account deletion, you can safely ignore this email. Your account remains active.

Best regards,
The ilm AI Team
      `,
  });
}

export async function POST(_request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user }, error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ status: 'error', error: 'Not authenticated' }, { status: 401 });
    }

    if (!user.email || !user.email_confirmed_at) {
      return NextResponse.json({ status: 'error', error: 'Verify your email address before requesting deletion.' }, { status: 400 });
    }
    // Missing runtime email configuration is a service outage, not a user
    // mistake. Do not spend an attempt or replace a pending OTP in this case.
    if (!isEmailConfigured()) {
      console.error('Account deletion email unavailable:', { reason: 'not_configured' });
      return emailUnavailable();
    }
    const limit = await checkDailyLimit(user.id, 'ai_tool:account_deletion_request', 5);
    if (!limit.success) return NextResponse.json({ status: 'error', error: 'Too many deletion requests. Please try again later.' }, { status: 429 });
    const admin = await createAdminClient();

    // Get user profile for full name
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { status: 'error', error: 'Could not fetch user profile' },
        { status: 400 }
      );
    }

    // Generate OTP
    const otp = newDeletionCode();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

    // Store only a server-keyed digest, using the service role after verifying the caller.
    const digest = deletionCodeHash(user.id, otp, expiresAt.toISOString());
    const { error: dbError } = await admin
      .from('account_deletion_requests')
      .upsert(
        {
          user_id: user.id,
          otp: digest,
          created_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (dbError) {
      console.error('Database error:', dbError);
      return NextResponse.json(
        { status: 'error', error: 'Could not create deletion request' },
        { status: 400 }
      );
    }

    // Send email
    try {
      await sendDeletionEmail(user.email, otp, profile.full_name || 'User');
    } catch (emailError) {
      // Never log the address, OTP, provider response body, or secret.
      console.error('Account deletion email unavailable:', emailError instanceof EmailDeliveryError
        ? { reason: emailError.reason, httpStatus: emailError.httpStatus, providerCode: emailError.providerCode }
        : { reason: 'unexpected_delivery_error' });
      // Invalidate only this failed request, not a newer concurrent request.
      try {
        const { error: cleanupError } = await admin.from('account_deletion_requests')
          .delete().eq('user_id', user.id).eq('otp', digest);
        if (cleanupError) console.error('Account deletion email cleanup failed');
      } catch {
        console.error('Account deletion email cleanup failed');
      }
      return emailUnavailable();
    }

    return NextResponse.json({ status: 'success', message: 'Confirmation email sent. Check your inbox for the OTP.' });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json({ status: 'error', error: 'An unexpected error occurred' }, { status: 500 });
  }
}
