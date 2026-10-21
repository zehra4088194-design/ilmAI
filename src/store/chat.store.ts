import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { ChatMessage, Conversation } from '@/types';
import { nanoid } from 'nanoid';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isStreaming: boolean;
  activeConversation: Conversation | null;
  createConversation: (title?: string, subjectId?: string) => string;
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>, conversationId?: string) => void;
  updateLastMessage: (content: string, conversationId?: string) => void;
  setStreaming: (streaming: boolean) => void;
  setActiveConversation: (id: string | null) => void;
  deleteConversation: (id: string) => void;
  clearAll: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    immer((set, get) => ({
      conversations: [],
      activeConversationId: null,
      isStreaming: false,
      get activeConversation() {
        const state = get();
        return state.conversations.find((c) => c.id === state.activeConversationId) ?? null;
      },
      createConversation: (title = 'New Chat', subjectId) => {
        const id = nanoid();
        set((state) => {
          state.conversations.unshift({
            id,
            userId: '',
            title,
            subjectId,
            messages: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            totalMessages: 0,
            provider: 'groq',
          });
          state.activeConversationId = id;
        });
        return id;
      },
      addMessage: (message, conversationId) =>
        set((state) => {
          const conv = state.conversations.find((c) => c.id === (conversationId ?? state.activeConversationId));
          if (!conv) return;
          const newMsg: ChatMessage = { ...message, id: nanoid(), timestamp: new Date().toISOString() };
          conv.messages.push(newMsg);
          conv.totalMessages += 1;
          conv.updatedAt = new Date().toISOString();
          if (conv.messages.length === 1 && message.role === 'user') {
            conv.title = message.content.slice(0, 50);
          }
        }),
      // Streams must pass the conversation id captured when the stream started:
      // resolving activeConversationId per chunk lets a response started in one
      // conversation land in another after a switch/new chat mid-stream.
      updateLastMessage: (content, conversationId) =>
        set((state) => {
          const conv = state.conversations.find((c) => c.id === (conversationId ?? state.activeConversationId));
          if (conv && conv.messages.length > 0) {
            const last = conv.messages[conv.messages.length - 1];
            if (last) last.content = content;
          }
        }),
      setStreaming: (streaming) =>
        set((state) => {
          state.isStreaming = streaming;
        }),
      setActiveConversation: (id) =>
        set((state) => {
          state.activeConversationId = id;
        }),
      deleteConversation: (id) =>
        set((state) => {
          state.conversations = state.conversations.filter((c) => c.id !== id);
          if (state.activeConversationId === id) state.activeConversationId = null;
        }),
      clearAll: () =>
        set((state) => {
          state.conversations = [];
          state.activeConversationId = null;
        }),
    })),
    {
      name: 'ilm-ai-chat',
      partialize: (s) => ({
        conversations: s.conversations.slice(0, 20),
        activeConversationId: s.activeConversationId,
      }),
    }
  )
);
