import { describe, expect, it, vi } from 'vitest';
import { getCallDirectory, getCallingSettings } from './queries';

describe('private call directory', () => {
  const contact = { profile_id: 'approved', full_name: 'Approved', avatar_url: null, member_role: 'teacher', phone: null };
  it('uses only the consumer scoped RPC and never enumerates profiles', async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: [contact, { ...contact, profile_id: 'self' }], error: null }), from: vi.fn() };
    expect(await getCallDirectory(db as any, 'consumer', 'consumer', 'self')).toEqual([contact]);
    expect(db.rpc).toHaveBeenCalledWith('consumer_call_directory');
    expect(db.from).not.toHaveBeenCalled();
  });
  it('does not fall back to a global directory on RPC failure', async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: [contact], error: new Error('denied') }), from: vi.fn() };
    expect(await getCallDirectory(db as any, 'school', 'school-id')).toEqual([]);
    expect(db.rpc).toHaveBeenCalledWith('school_call_directory', { p_organization_id: 'school-id' });
    expect(db.from).not.toHaveBeenCalled();
  });
  it('missing institutional settings fail closed', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({data: null, error: null});
    const db = { from: vi.fn().mockReturnValue({select: vi.fn().mockReturnValue({eq: vi.fn().mockReturnValue({maybeSingle})})}) };
    expect((await getCallingSettings(db as any, 'college', 'college-id')).enabled).toBe(false);
  });
});
