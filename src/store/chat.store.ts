import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { ChatMessage, Conversation } from '@/types';
import { nanoid } from 'nanoid';
import { mergeTutorConversations } from '@/lib/ai/tutor-conversations';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isStreaming: boolean;
  pendingIds: string[];
  markSaved: (id: string, updatedAt: string) => void;
  createConversation: (title?: string, subjectId?: string, userId?: string) => string;
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>, conversationId?: string) => void;
  updateLastMessage: (content: string, conversationId?: string) => void;
  mergeConversations: (remote: Conversation[], userId: string) => void;
  claimLegacyConversations: (userId: string) => Conversation[];
  setStreaming: (streaming: boolean) => void;
  setActiveConversation: (id: string | null) => void;
  deleteConversation: (id: string) => void;
  clearAll: () => void;
}

// localStorage can fail (private mode, browser quota, etc.). A local cache failure
// must not interrupt the network turn or its independent DB save.
const safeStorage = createJSONStorage<Pick<ChatState, 'conversations' | 'activeConversationId' | 'pendingIds'>>(() => ({
  getItem: (key) => {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  setItem: (key, value) => {
    try { localStorage.setItem(key, value); } catch { /* DB remains authoritative. */ }
  },
  removeItem: (key) => {
    try { localStorage.removeItem(key); } catch { /* unavailable */ }
  },
}));

export const useChatStore = create<ChatState>()(
  persist(
    immer((set, get) => ({
      conversations: [],
      activeConversationId: null,
      isStreaming: false,
      pendingIds: [],
      markSaved: (id, updatedAt) => set(state => {
        if (state.conversations.some(c => c.id === id && c.updatedAt === updatedAt)) {
          state.pendingIds = state.pendingIds.filter(p => p !== id);
        }
      }),
      createConversation: (title = 'New Chat', subjectId, userId = '') => {
        const id = crypto.randomUUID();
        set((state) => {
          state.conversations.unshift({
            id, userId, title, subjectId, messages: [],
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
            totalMessages: 0, provider: 'groq',
          });
          state.activeConversationId = id;
        });
        return id;
      },
      addMessage: (message, conversationId) =>
        set((state) => {
          const conv = state.conversations.find((c) => c.id === (conversationId ?? state.activeConversationId));
          if (!conv) return;
          conv.messages.push({ ...message, id: nanoid(), timestamp: new Date().toISOString() });
          conv.totalMessages = conv.messages.length;
          if (!state.pendingIds.includes(conv.id)) state.pendingIds.push(conv.id);
          conv.updatedAt = new Date(Math.max(Date.now(), (Date.parse(conv.updatedAt) || 0) + 1)).toISOString();
          if (conv.messages.length === 1 && message.role === 'user') conv.title = message.content.slice(0, 50);
        }),
      updateLastMessage: (content, conversationId) =>
        set((state) => {
          const conv = state.conversations.find((c) => c.id === (conversationId ?? state.activeConversationId));
          const last = conv?.messages.at(-1);
          if (conv && last?.role === 'assistant') {
            last.content = content;
            if (!state.pendingIds.includes(conv.id)) state.pendingIds.push(conv.id);
            conv.updatedAt = new Date(Math.max(Date.now(), (Date.parse(conv.updatedAt) || 0) + 1)).toISOString();
          }
        }),
      mergeConversations: (remote, userId) => set(state => {
        state.conversations = mergeTutorConversations(state.conversations, remote, userId, state.pendingIds);
      }),
      // Legacy cache was not tied to an account. Explicitly recover only when
      // the current user confirms that the old browser-local history is theirs.
      claimLegacyConversations: (userId) => {
        const claimed = get().conversations.filter(c => !c.userId).map(c => ({
          ...c, id: crypto.randomUUID(), userId, updatedAt: new Date().toISOString(),
        }));
        set(state => {
          state.conversations = [...state.conversations.filter(c => c.userId), ...claimed];
          state.pendingIds.push(...claimed.filter(c => c.messages.length).map(c => c.id));
          state.activeConversationId = claimed[0]?.id ?? state.activeConversationId;
        });
        return claimed;
      },
      setStreaming: (streaming) => set(state => { state.isStreaming = streaming; }),
      setActiveConversation: (id) => set(state => { state.activeConversationId = id; }),
      deleteConversation: (id) => set(state => {
        state.conversations = state.conversations.filter(c => c.id !== id);
        state.pendingIds = state.pendingIds.filter(p => p !== id);
        if (state.activeConversationId === id) state.activeConversationId = null;
      }),
      clearAll: () => set(state => {
        state.conversations = [];
        state.pendingIds = [];
        state.activeConversationId = null;
      }),
    })),
    {
      name: 'ilm-ai-chat',
      storage: safeStorage,
      // Preserve all existing local history rather than silently discarding chats
      // after the previous arbitrary 20-conversation slice.
      partialize: (s) => ({ conversations: s.conversations, activeConversationId: s.activeConversationId, pendingIds: s.pendingIds }),
    }
  )
);
