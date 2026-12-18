import { isEmailConfigured, sendEmail } from '@/lib/email/send';

export const isAdminMailConfigured = isEmailConfigured;

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export type AdminMailAttachment = { filename: string; content: Buffer; contentType?: string };

export async function sendAdminNotification(params: {
  to: string;
  subject: string;
  fields: Record<string, string>;
  attachments?: AdminMailAttachment[];
  idempotencyKey?: string;
}): Promise<void> {
  const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; color: #222; line-height: 1.5;">
${Object.entries(params.fields)
  .filter(([, value]) => value)
  .map(
    ([label, value]) =>
      `<p style="margin: 0 0 12px;"><strong>${escapeHtml(label)}:</strong><br>${escapeHtml(value).replace(/\n/g, '<br>')}</p>`
  )
  .join('\n')}
</div>`;

  await sendEmail({
    to: params.to,
    subject: params.subject,
    html,
    attachments: params.attachments,
    idempotencyKey: params.idempotencyKey,
  });
}
