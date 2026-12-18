// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ lookup: vi.fn(), insert: vi.fn(), upload: vi.fn(), remove: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }),
    insert: (row: unknown) => { mocks.insert(row); return { select: () => ({ single: async () => ({ error: { code: '23505' } }) }) }; },
  }),
  storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
}) }));
vi.mock('@/lib/adminMail', () => ({ sendAdminNotification: vi.fn() }));
import { savePaymentProof } from './proofs';
const input = { id: 'proof-1', user_id: null, account_email: '', payer_name: 'Payer', payer_phone: '123', context: 'Payment', image_type: 'image/png', request_hash: 'hash' };
beforeEach(() => { vi.clearAllMocks(); mocks.upload.mockResolvedValue({ error: null }); mocks.remove.mockResolvedValue({ error: null }); });
describe('payment proof retries', () => {
  it('reuses an identical saved submission without uploading another receipt', async () => {
    mocks.lookup.mockResolvedValue({ data: input, error: null });
    expect(await savePaymentProof(input, Buffer.from('receipt'))).toEqual(input);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('rejects changed contents for an existing submission identifier', async () => {
    mocks.lookup.mockResolvedValue({ data: { ...input, request_hash: 'different' }, error: null });
    await expect(savePaymentProof(input, Buffer.from('receipt'))).rejects.toThrow('already used');
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('returns the winning concurrent submission and removes only its own extra upload', async () => {
    const winner = { ...input, image_path: 'winner/image' };
    mocks.lookup.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: winner, error: null });
    expect(await savePaymentProof(input, Buffer.from('receipt'))).toEqual(winner);
    const uploadedPath = mocks.upload.mock.calls[0][0];
    expect(mocks.remove).toHaveBeenCalledWith([uploadedPath]);
    expect(uploadedPath).not.toBe(winner.image_path);
  });
});
