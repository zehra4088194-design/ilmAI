import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useChatStore } from './chat.store';
import type { Conversation } from '@/types';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));

beforeEach(() => {
  useChatStore.getState().clearAll();
  useChatStore.getState().setStreaming(false);
  localStorage.clear();
});
describe('Tutor local recovery cache', () => {
  it('rehydrates an older local history without truncating or silently transferring ownership', async () => {
    const old: Conversation = {
      id:'old-nanoid', title:'Old conversation', userId:'', provider:'groq', createdAt:'2026-12-01',
      updatedAt:'2026-12-01', totalMessages:1,
      messages:[{id:'msg', role:'user', content:'my private question', timestamp:'2026-12-01'}],
    };
    localStorage.setItem('ilm-ai-chat', JSON.stringify({state:{conversations:[old],activeConversationId:old.id},version:0}));
    await useChatStore.persist.rehydrate();
    expect(useChatStore.getState().conversations).toEqual([old]);
    expect(useChatStore.getState().conversations.filter(c=>c.userId==='owner')).toHaveLength(0);
    const claimed = useChatStore.getState().claimLegacyConversations('owner');
    expect(claimed[0].messages).toEqual(old.messages);
    expect(claimed[0].id).not.toBe(old.id);
    expect(claimed[0].userId).toBe('owner');
    expect(useChatStore.getState().pendingIds).toEqual([claimed[0].id]);
  });
  it('does not clip saved chats to twenty, supports UUIDs and pending/acknowledged saves', async () => {
    const store = useChatStore.getState();
    for(let i=0;i<25;i++) {
      const id=store.createConversation('Chat', undefined, 'owner');
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      store.addMessage({role:'user',content:String(i)}, id);
    }
    expect(JSON.parse(localStorage.getItem('ilm-ai-chat')!).state.conversations).toHaveLength(25);
    const latest=useChatStore.getState().conversations[0];
    store.markSaved(latest.id, latest.updatedAt);
    expect(useChatStore.getState().pendingIds).not.toContain(latest.id);
  });
  it('commits the response to its original conversation even after switching chat', () => {
    const store=useChatStore.getState();
    const original=store.createConversation('One',undefined,'owner');
    store.addMessage({role:'user',content:'One'},original);
    store.addMessage({role:'assistant',content:''},original);
    const other=store.createConversation('Two',undefined,'owner');
    store.updateLastMessage('Answer to one',original);
    expect(useChatStore.getState().conversations.find(c=>c.id===original)?.messages.at(-1)?.content).toBe('Answer to one');
    expect(useChatStore.getState().conversations.find(c=>c.id===other)?.messages).toEqual([]);
  });
});
