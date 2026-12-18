// @vitest-environment node
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ save: vi.fn(), notify: vi.fn() }));
vi.mock('@/lib/payments/proofs', () => ({ savePaymentProof: mocks.save, notifyPaymentProof: mocks.notify }));
vi.mock('@/lib/rate-limit', () => ({ checkDailyLimit: async () => ({ success: true }) }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'user-1', email: 'user@example.test' } } }) },
  }),
}));
import { POST } from './route';
const id = 'ce804bd3-7342-4566-a9e6-d54e6c90ab28';
async function request(valid = true) {
  const form = new FormData();
  form.set('name', 'Payer');
  form.set('phone', '03000000000');
  form.set('context', 'PRO monthly');
  form.set('submissionId', id);
  const image = valid
    ? await sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } })
        .png()
        .toBuffer()
    : Buffer.from('<svg/>');
  form.set('image', new Blob([new Uint8Array(image)], { type: 'image/png' }), 'proof.png');
  return new NextRequest('https://example.test/api/payments/confirm-proof', { method: 'POST', body: form });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.save.mockResolvedValue({ id });
  mocks.notify.mockResolvedValue(undefined);
});
describe('payment proof submissions', () => {
  it('saves the account and receipt before sending the admin notification', async () => {
    const response = await POST(await request());
    expect(await response.json()).toMatchObject({ ok: true, reference: id, emailSent: true });
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({ id, user_id: 'user-1', payer_name: 'Payer' }),
      expect.any(Buffer)
    );
    expect(mocks.save.mock.invocationCallOrder[0]).toBeLessThan(mocks.notify.mock.invocationCallOrder[0]);
  });
  it('keeps the saved receipt available for admin review when email fails', async () => {
    mocks.notify.mockRejectedValue(new Error('unavailable'));
    const response = await POST(await request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, reference: id, emailSent: false });
  });
  it('does not send an email when saving the receipt fails', async () => {
    mocks.save.mockRejectedValue(new Error('database unavailable'));
    expect((await POST(await request())).status).toBe(502);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it('rejects a file whose contents do not match its image type', async () => {
    expect((await POST(await request(false))).status).toBe(400);
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
