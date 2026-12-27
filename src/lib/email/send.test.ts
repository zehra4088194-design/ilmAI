// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isEmailConfigured, sendEmail } from './send';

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
  it('trims runtime values and rejects blank configuration before a network call', async () => {
    vi.stubEnv('RESEND_API_KEY', '    ');
    vi.stubEnv('EMAIL_FROM', 'mail@example.test');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(isEmailConfigured()).toBe(false);
    await expect(sendEmail({ to: 'example@example.test', subject: 'Proof', html: 'Proof' }))
      .rejects.toMatchObject({ reason: 'not_configured' });
    expect(fetch).not.toHaveBeenCalled();

    vi.stubEnv('RESEND_API_KEY', '  test-key  ');
    vi.stubEnv('EMAIL_FROM', '  ilm AI <mail@example.test>  ');
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: 'email-2' }) });
    expect(isEmailConfigured()).toBe(true);
    await sendEmail({ to: 'example@example.test', subject: 'Proof', html: 'Proof' });
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer test-key');
    expect(JSON.parse(fetch.mock.calls[0][1].body).from).toBe('ilm AI <mail@example.test>');
  });
  it('retains only allowlisted provider error codes and not raw messages', async () => {
    vi.stubEnv('RESEND_API_KEY', 'private-test-key');
    vi.stubEnv('EMAIL_FROM', 'mail@example.test');
    const fetch = vi.fn().mockResolvedValueOnce({
      ok: false, status: 403, json: async () => ({ name: 'validation_error', message: 'private recipient and request' }),
    }).mockResolvedValueOnce({
      ok: false, status: 403, json: async () => ({ name: 'private recipient', message: 'private body' }),
    }).mockRejectedValueOnce(new Error('private token'));
    vi.stubGlobal('fetch', fetch);
    const send = () => sendEmail({ to: 'admin@example.test', subject: 'Proof', html: 'Proof' });
    await expect(send()).rejects.toMatchObject({
      reason: 'provider_rejected', httpStatus: 403, providerCode: 'validation_error',
      message: 'Resend delivery failed (403)',
    });
    await expect(send()).rejects.toMatchObject({ reason: 'provider_rejected', providerCode: undefined });
    await expect(send()).rejects.toMatchObject({ reason: 'network_failure', message: 'Resend connection failed' });
  });
  it('does not mistake a malformed successful response for delivery', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('EMAIL_FROM', 'mail@example.test');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) }));
    await expect(sendEmail({ to: 'example@example.test', subject: 'Proof', html: 'Proof' }))
      .rejects.toMatchObject({ reason: 'invalid_response', httpStatus: 200 });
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
