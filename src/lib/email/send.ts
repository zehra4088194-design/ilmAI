type EmailFailureReason = 'not_configured' | 'network_failure' | 'provider_rejected' | 'invalid_response';

export class EmailDeliveryError extends Error {
  constructor(
    public readonly reason: EmailFailureReason,
    public readonly httpStatus?: number,
    public readonly providerCode?: string
  ) {
    super(reason === 'not_configured'
      ? 'RESEND_API_KEY and EMAIL_FROM are required'
      : httpStatus
        ? `Resend delivery failed (${httpStatus})`
        : 'Resend connection failed');
    this.name = 'EmailDeliveryError';
  }
}

// The provider's message/body may contain the recipient, sender or other private
// details. Keep only a documented error name and HTTP status for operator logs.
const safeProviderCodes = new Set([
  'validation_error', 'missing_api_key', 'restricted_api_key', 'invalid_permission',
  'suspended_api_key', 'daily_quota_exceeded', 'monthly_quota_exceeded',
  'rate_limit_exceeded', 'application_error', 'service_unavailable',
  'dns_lookup_failed', 'missing_required_field', 'invalid_parameter',
  'invalid_idempotency_key', 'concurrent_idempotent_requests',
  'invalid_idempotent_request', 'invalid_attachment',
]);

function emailConfiguration() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

export function isEmailConfigured() {
  return emailConfiguration() !== null;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  idempotencyKey?: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}) {
  const config = emailConfiguration();
  if (!config) throw new EmailDeliveryError('not_configured');
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        ...(params.idempotencyKey ? { 'Idempotency-Key': params.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: config.from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
        reply_to: params.replyTo,
        attachments: params.attachments?.map((attachment) => ({
          filename: attachment.filename,
          content: attachment.content.toString('base64'),
          content_type: attachment.contentType,
        })),
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new EmailDeliveryError('network_failure');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const code = typeof result?.name === 'string' && safeProviderCodes.has(result.name) ? result.name : undefined;
    throw new EmailDeliveryError('provider_rejected', response.status, code);
  }
  if (typeof result?.id !== 'string' || !result.id.trim()) {
    throw new EmailDeliveryError('invalid_response', response.status);
  }
  return { messageId: result.id };
}
