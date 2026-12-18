// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendEmail } from './send';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe('Resend delivery', () => {
  it('sends attachments and a stable retry key through Resend', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('EMAIL_FROM', 'ilm AI <mail@example.test>');
    const fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: 'email-1' }) });
    vi.stubGlobal('fetch', fetch);
    expect(
      await sendEmail({
        to: 'admin@example.test',
        subject: 'Proof',
        html: '<p>Proof</p>',
        idempotencyKey: 'proof/123',
        attachments: [{ filename: 'proof.png', content: Buffer.from('image'), contentType: 'image/png' }],
      })
    ).toEqual({ messageId: 'email-1' });
    const [url, request] = fetch.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(request.headers['Idempotency-Key']).toBe('proof/123');
    expect(JSON.parse(request.body)).toMatchObject({
      to: ['admin@example.test'],
      attachments: [{ filename: 'proof.png', content: 'aW1hZ2U=', content_type: 'image/png' }],
    });
  });
  it('reports provider rejection instead of marking an email delivered', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('EMAIL_FROM', 'mail@example.test');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 422, json: async () => ({ message: 'invalid' }) })
    );
    await expect(sendEmail({ to: 'admin@example.test', subject: 'Proof', html: 'Proof' })).rejects.toThrow('422');
  });
});
