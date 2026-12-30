import type { AiProvider, ChatMessage, Conversation } from '@/types';
import { createClient } from '@/lib/supabase/client';

interface ConversationRow {
  id: string;
  user_id: string;
  title: string;
  subject_id: string | null;
  messages: unknown;
  total_messages: number;
  provider: string;
  created_at: string;
  updated_at: string;
}

function isChatMessage(message: unknown): message is ChatMessage {
  if (!message || typeof message !== 'object') return false;
  const item = message as Partial<ChatMessage>;
  return typeof item.id === 'string' && (item.role === 'user' || item.role === 'assistant' || item.role === 'system') &&
    typeof item.content === 'string' && typeof item.timestamp === 'string';
}

export function decodeTutorConversation(row: ConversationRow): Conversation {
  const messages = Array.isArray(row.messages) ? row.messages.filter(isChatMessage) : [];
  return {
    id: row.id, userId: row.user_id, title: row.title,
    subjectId: row.subject_id ?? undefined, messages, totalMessages: messages.length,
    provider: row.provider as AiProvider, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

export function encodeTutorConversation(conversation: Conversation) {
  return {
    id: conversation.id, user_id: conversation.userId, title: conversation.title,
    subject_id: conversation.subjectId ?? null, messages: conversation.messages,
    total_messages: conversation.messages.length, provider: conversation.provider,
    created_at: conversation.createdAt, updated_at: conversation.updatedAt, source: 'ai_tutor' as const,
  };
}

export async function loadTutorConversations(userId: string): Promise<Conversation[]> {
  // Existing RLS scopes CRUD to auth.uid() = user_id. Keep the filter explicit too,
  // and never include conversations belonging to the separate Side Chat widget.
  const db = createClient() as any;
  const conversations: Conversation[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await db.from('conversations').select('id,user_id,title,subject_id,messages,total_messages,provider,created_at,updated_at')
      .eq('user_id', userId).eq('source', 'ai_tutor').order('updated_at', { ascending: false })
      .order('id').range(offset, offset + 99);
    if (error) throw new Error(error.message);
    conversations.push(...(data ?? []).map(decodeTutorConversation));
    if (!data || data.length < 100) break;
  }
  return conversations;
}

export async function saveTutorConversation(conversation: Conversation) {
  if (!conversation.userId || !conversation.messages.length) return;
  const { error } = await (createClient() as any).from('conversations')
    .upsert(encodeTutorConversation(conversation), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function deleteTutorConversation(userId: string, id: string) {
  const { error } = await (createClient() as any).from('conversations')
    .delete().eq('user_id', userId).eq('source', 'ai_tutor').eq('id', id);
  if (error) throw new Error(error.message);
}

// Keep unsynced local work and don't let a stale fetch replace a newer local turn.
// A snapshot on a different account isn't part of the user's current cache.
export function mergeTutorConversations(local: Conversation[], remote: Conversation[], userId: string, pendingIds: string[]) {
  const result = new Map(remote.filter(c => c.userId === userId).map(c => [c.id, c]));
  for (const c of local.filter(c => c.userId === userId)) {
    const stored = result.get(c.id);
    if ((!c.messages.length || pendingIds.includes(c.id)) && (!stored || c.updatedAt >= stored.updatedAt)) result.set(c.id, c);
  }
  return [...local.filter(c => c.userId !== userId), ...result.values()]
    .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
}
