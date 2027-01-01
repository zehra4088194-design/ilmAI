'use client';
import { requireChatStream } from '@/lib/ai/chat-response';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useChatStore } from '@/store/chat.store';
import { ChatMessage } from '@/components/features/ai-tutor/ChatMessage';
import { ChatInput } from '@/components/features/ai-tutor/ChatInput';
import { TypingIndicator } from '@/components/features/ai-tutor/TypingIndicator';
import { SuggestionChips } from '@/components/features/ai-tutor/SuggestionChips';
import { ConversationSidebar } from '@/components/features/ai-tutor/ConversationSidebar';
import { SubjectPicker } from '@/components/features/ai-tutor/SubjectPicker';
import { MotivationCarousel } from '@/components/features/ai-tutor/MotivationCarousel';
import { TeacherIdentityCard } from '@/components/features/teacher/TeacherIdentityCard';
import { AIProviderSelector } from '@/components/features/ai-selector/AIProviderSelector';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/auth/useAuth';
import type { AiProviderId, ModelTier } from '@/lib/ai/gateway';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { loadTutorConversations, saveTutorConversation } from '@/lib/ai/tutor-conversations';

export function ChatInterface() {
  const {
    activeConversationId,
    conversations,
    createConversation,
    addMessage,
    updateLastMessage,
    isStreaming,
    setStreaming,
    mergeConversations,
    markSaved,
  } = useChatStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [provider, setProvider] = useState<AiProviderId>('groq');
  const [tier, setTier] = useState<ModelTier>('mini');
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [subject, setSubject] = useState<{ id: string; name: string } | null>(null);
  const [subjectPicked, setSubjectPicked] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { user } = useAuth();
  const userId = user?.id;
  const [stream, setStream] = useState<{ conversationId: string; text: string } | null>(null);
  const sendingRef = useRef(false);
  const mountedRef = useRef(true);
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const scrollContainer = useRef<HTMLDivElement>(null);
  const shouldFollow = useRef(true);
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const historyLoading = loadedOwner !== userId;

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const saveCurrent = useCallback(async (id: string, ownerId: string) => {
    const conversation = useChatStore.getState().conversations.find(c => c.id === id && c.userId === ownerId);
    if (!conversation?.messages.length || ownerId !== userIdRef.current) return;
    await saveTutorConversation(conversation);
    markSaved(id, conversation.updatedAt);
  }, [markSaved]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoadedOwner(null);
    const sync = async () => {
      try {
        const remote = await loadTutorConversations(userId);
        if (cancelled || userIdRef.current !== userId) return;
        mergeConversations(remote, userId);
        // Retry explicitly unsynced local turns without overwriting newer remote copies.
        const pending = useChatStore.getState();
        for (const conv of pending.conversations.filter(c => c.userId === userId && pending.pendingIds.includes(c.id))) {
          if (cancelled || userIdRef.current !== userId) return;
          await saveCurrent(conv.id, userId);
        }
      } catch {
        if (!cancelled) toast.error('Chat history could not sync. Local chats are still available.');
      } finally {
        if (!cancelled) setLoadedOwner(userId);
      }
    };
    void sync();
    const syncOnReconnect = () => { if (!useChatStore.getState().isStreaming) void sync(); };
    window.addEventListener('online', syncOnReconnect);
    return () => { cancelled = true; window.removeEventListener('online', syncOnReconnect); };
  }, [userId, mergeConversations, saveCurrent]);

  const isFreeTier = !user || user.subscriptionTier === 'FREE';

  const activeConversation = conversations.find((c) => c.id === activeConversationId && c.userId === userId);
  const messages = activeConversation?.messages || [];
  const streamText = stream && stream.conversationId === activeConversation?.id ? stream.text : undefined;

  useEffect(() => { shouldFollow.current = true; }, [activeConversationId]);
  useEffect(() => {
    if (shouldFollow.current) scrollRef.current?.scrollIntoView({ behavior: 'instant', block: 'end' });
  }, [messages.length, messages.at(-1)?.content, streamText]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    const supabase = createClient();
    let query = supabase.from('subjects').select('id, name').eq('is_active', true).order('name');
    if (user?.board) query = query.contains('boards', [user.board]);
    if (user?.gradeLevel) query = query.contains('grade_levels', [user.gradeLevel]);
    query.then(({ data }) => {
      if (data) setSubjects(data);
    });
  }, [user?.board, user?.gradeLevel]);

  const handleSend = async (text: string) => {
    if (!userId || historyLoading || sendingRef.current || useChatStore.getState().isStreaming) return;
    sendingRef.current = true;
    let convId = activeConversation?.id;
    if (!convId) convId = createConversation(undefined, subject?.id, userId);

    addMessage({ role: 'user', content: text }, convId);
    addMessage({ role: 'assistant', content: '' }, convId);
    setStreaming(true);
    shouldFollow.current = true;
    setStream({ conversationId: convId, text: '' });
    let fullText = '';
    // Save the user's prompt while the network answer is being generated, not before it.
    const initialSave = saveCurrent(convId, userId).catch(() => {
      toast.error('Chat could not sync yet. Retaining local copy.');
    });
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          conversationId: convId,
          history: messages.slice(-10),
          provider,
          tier,
          subject: subject?.name,
          subjectId: subject?.id,
          source: 'ai_tutor',
        }),
      });

      await requireChatStream(response);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let lastPaint = 0;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          fullText += decoder.decode(value, { stream: true });
          const now = Date.now();
          if (now - lastPaint >= 100 && mountedRef.current && userIdRef.current === userId) {
            lastPaint = now;
            setStream({ conversationId: convId, text: fullText });
          }
        }
        fullText += decoder.decode();
      }
      if (!fullText.trim()) throw new Error('AI returned an empty response.');
      window.dispatchEvent(new Event('ilm-ai-credits-changed'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.');
      fullText ||= 'Sorry, something went wrong. Please try again.';
    } finally {
      updateLastMessage(fullText, convId);
      if (mountedRef.current) setStream(null);
      await initialSave;
      try { await saveCurrent(convId, userId); } catch { toast.error('Chat is saved locally but has not synced yet.'); }
      setStreaming(false);
      sendingRef.current = false;
    }
  };

  const showSubjectPicker = !subjectPicked && messages.length === 0 && subjects.length > 0;

  return (
    <div className="bg-background relative flex h-full min-h-0 min-w-0 overflow-hidden">
      <div className="border-border hidden w-72 shrink-0 border-r lg:block">
        <ConversationSidebar />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-[140] lg:hidden" role="dialog" aria-modal="true" aria-label="Chat history">
          <button
            type="button"
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close chat history"
          />
          <aside className="bg-background border-border relative flex h-dvh w-72 max-w-[86vw] flex-col border-r shadow-2xl">
            <div className="border-border flex min-h-14 items-center justify-between border-b px-4">
              <p className="font-semibold">Chat history</p>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close chat history"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <ConversationSidebar onNavigate={() => setSidebarOpen(false)} />
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className="border-border flex min-h-14 min-w-0 items-center gap-2 border-b px-2 py-2 sm:gap-3 sm:px-4">
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open chat history"
          >
            <Menu className="h-4 w-4" />
          </Button>
          <TeacherIdentityCard subjectName={subject?.name} size="md" className="min-w-0 flex-1" />
          <div className="shrink-0">
            <AIProviderSelector
              provider={provider}
              tier={tier}
              onChange={(p, t) => {
                setProvider(p);
                setTier(t);
              }}
              isFreeTier={isFreeTier}
              userTier={user?.subscriptionTier || 'FREE'}
              compact
            />
          </div>
        </div>

        {/* Messages */}
        <div
          ref={scrollContainer}
          onScroll={() => {
            const node = scrollContainer.current;
            if (node) shouldFollow.current = node.scrollHeight - node.clientHeight - node.scrollTop < 100;
          }}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3 sm:p-4"
        >
          {showSubjectPicker ? (
            <SubjectPicker
              subjects={subjects}
              onSelect={(s) => {
                setSubject(s);
                setSubjectPicked(true);
              }}
            />
          ) : messages.length === 0 ? (
            <div className="flex min-h-full flex-col items-center justify-center px-2 py-6 text-center sm:px-4">
              <TeacherIdentityCard
                subjectName={subject?.name}
                size="lg"
                className="mb-4 flex-col text-center [&>div:last-child]:mt-2"
              />
              <h2 className="mb-2 text-xl font-bold">Ask AI Tutor</h2>
              <p className="text-muted-foreground mb-6 max-w-sm text-sm">
                Ask anything about Physics, Chemistry, Math, or another subject. Scan a photo or type your question.
              </p>
              <SuggestionChips
                subjectName={subject?.name}
                onSelect={(prompt) => {
                  setInputValue(prompt);
                  inputRef.current?.focus();
                }}
              />
            </div>
          ) : (
            <>
              {messages.map((msg, index) => (
                <ChatMessage key={msg.id} message={msg} subject={subject?.name} streamingText={index === messages.length - 1 ? streamText : undefined} />
              ))}
              {streamText === '' && messages[messages.length - 1]?.content === '' && <TypingIndicator />}
            </>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Input */}
        {!showSubjectPicker && (
          <div className="border-border bg-background/95 shrink-0 border-t backdrop-blur">
            <MotivationCarousel subjectName={subject?.name} />
            <ChatInput
              onSend={handleSend}
              disabled={isStreaming || historyLoading || !userId}
              value={inputValue}
              onChange={setInputValue}
              textareaRef={inputRef}
            />
          </div>
        )}
      </div>
    </div>
  );
}
