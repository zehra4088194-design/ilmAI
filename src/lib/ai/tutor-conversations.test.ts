import { describe, expect, it, vi } from 'vitest';
import type { Conversation } from '@/types';
import { mergeTutorConversations, encodeTutorConversation, decodeTutorConversation, loadTutorConversations, saveTutorConversation, deleteTutorConversation } from './tutor-conversations';

const db = vi.hoisted(() => ({
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(), upsert: vi.fn(), delete: vi.fn(),
}));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => db }));
const make = (id: string, userId = 'owner', updatedAt = '2026-12-30T10:00:00Z'): Conversation => ({
  id, userId, title: 'Question', messages: [{ id: 'message', role: 'assistant', content: 'جواب 🧪', timestamp: updatedAt }],
  provider: 'groq', createdAt: updatedAt, updatedAt, totalMessages: 1,
});

describe('AI Tutor conversation persistence', () => {
  it('round-trips a real Tutor conversation with its messages, owner and UUID', () => {
    const conversation = make('28e743d5-3f0d-4a39-9f2d-fddb0a0c8c9c');
    const row = encodeTutorConversation(conversation);
    expect(row.source).toBe('ai_tutor');
    expect(decodeTutorConversation(row)).toEqual(conversation);
  });
  it('never merges remote records for another user and preserves legacy local chats', () => {
    const legacy = make('legacy', '');
    const other = make('other', 'somebody');
    const own = make('own');
    expect(mergeTutorConversations([legacy, other], [own, make('wrong-remote', 'somebody')], 'owner', []))
      .toEqual(expect.arrayContaining([legacy, other, own]));
    expect(mergeTutorConversations([legacy, other], [own, make('wrong-remote', 'somebody')], 'owner', []))
      .toHaveLength(3);
  });
  it('keeps pending newer local work, never resurrects a remotely deleted synced chat', () => {
    const local = make('pending', 'owner', '2026-12-30T11:00:00Z');
    const missing = make('deleted');
    expect(mergeTutorConversations([local, missing], [make('pending')], 'owner', ['pending'])).toEqual([local]);
  });
  it('retains newer server data rather than replaying old unsynced data', () => {
    const remote = make('id', 'owner', '2026-12-30T12:00:00Z');
    expect(mergeTutorConversations([make('id')], [remote], 'owner', ['id'])).toEqual([remote]);
  });
  it('loads, saves and deletes only the authenticated Tutor scope, never side chat', async () => {
    for (const method of [db.from, db.select, db.eq, db.order, db.delete]) method.mockReturnValue(db);
    db.range.mockResolvedValue({ data: [encodeTutorConversation(make('id'))], error: null });
    db.upsert.mockResolvedValue({ error: null });
    await expect(loadTutorConversations('owner')).resolves.toHaveLength(1);
    expect(db.eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(db.eq).toHaveBeenCalledWith('source', 'ai_tutor');
    await saveTutorConversation(make('id'));
    expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: 'id', user_id: 'owner', source: 'ai_tutor' }), { onConflict: 'id' });
    db.eq.mockImplementation((key) => key === 'id' ? Promise.resolve({ error: null }) : db);
    await deleteTutorConversation('owner', 'id');
    expect(db.eq).toHaveBeenCalledWith('source', 'ai_tutor');
    expect(db.eq).toHaveBeenCalledWith('id', 'id');
  });
});
