'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCheck, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmojiPickerButton } from '@/components/ui/EmojiPickerButton';
import { ChatAttachmentButton } from '@/components/ui/ChatAttachmentButton';
import { ChatAttachmentBubble } from '@/components/ui/ChatAttachmentBubble';
import { cn } from '@/lib/utils/cn';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read_at?: string | null;
  attachment_signed_url?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  attachment_size_kb?: number | null;
}

/**
 * Generic direct_conversations thread view (Phase 2c) — the relationship-agnostic counterpart to
 * ParentMessageThread (which is specific to the older parent_messages table). Used first for
 * parent<->teacher messaging; reusable as-is for any future relationship built on the same
 * direct_conversations/direct_messages tables (see the Phase 1a migration).
 */
type ThreadProps = { conversationId: string; currentUserId: string; onDeleted?: () => void };

// A contact switch must never reuse another conversation's draft or visible history.
export function DirectMessageThread(props: ThreadProps) {
  return <DirectMessageThreadContent key={props.conversationId} {...props} />;
}

function DirectMessageThreadContent({
  conversationId,
  currentUserId,
  onDeleted,
}: {
  conversationId: string;
  currentUserId: string;
  // Lets the caller (e.g. ParentTeacherMessenger) clear its own "selected contact" state once
  // this conversation is gone, instead of leaving a dead thread selected with nothing to show.
  onDeleted?: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [accessible, setAccessible] = useState<boolean | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let seq = 0;
    const load = () => {
      const request = ++seq;
      fetch(`/api/messages/${conversationId}`, { cache: 'no-store' })
        .then(async (res) => ({ ok: res.ok, json: await res.json() }))
        .then(({ ok, json }) => {
          if (!active || request !== seq) return;
          setAccessible(ok);
          setMessages(ok ? json.messages || [] : []);
        })
        .catch(() => { if (active && request === seq) { setAccessible(false); setMessages([]); } });
    };
    load();
    const timer = window.setInterval(load, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (file?: File) => {
    if (!accessible || (!text.trim() && !file)) return;
    setSending(true);
    const content = text.trim();
    setText('');
    try {
      let res: Response;
      if (file) {
        const formData = new FormData();
        formData.set('content', content);
        formData.set('file', file);
        res = await fetch(`/api/messages/${conversationId}`, { method: 'POST', body: formData });
      } else {
        res = await fetch(`/api/messages/${conversationId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        });
      }
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        setAccessible(false);
        setMessages([]);
        toast.error('This contact is no longer available.');
        return;
      }
      if (!res.ok) throw new Error();
    } catch {
      toast.error('The message could not be sent.');
      setText(content);
    } finally {
      setSending(false);
    }
  };

  const deleteChat = async () => {
    try {
      const res = await fetch(`/api/messages/${conversationId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      toast.success('Chat deleted.');
      onDeleted?.();
    } catch {
      toast.error('The chat could not be deleted.');
    }
  };

  return (
    <div className="border-border overflow-hidden rounded-xl border">
      <div className="border-border bg-muted/30 flex items-center justify-end border-b px-3 py-1.5">
        <button
          onClick={() => setShowDeleteConfirm(true)}
          disabled={!accessible}
          aria-label="Delete chat"
          title="Delete chat"
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="bg-background/50 h-64 space-y-2 overflow-y-auto p-3">
        {messages.length === 0 && (
          <p className="text-muted-foreground mt-4 text-center text-xs">{accessible === null ? 'Checking contact…' : accessible ? 'No messages yet. Say hello to start.' : 'This conversation is no longer available.'}</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === currentUserId;
          return (
            <div
              key={m.id}
              className={cn('max-w-[80%] rounded-xl px-3 py-1.5 text-sm', mine ? 'ml-auto bg-violet-600 text-white' : 'bg-muted')}
            >
              {m.content}
              <ChatAttachmentBubble message={m} mine={mine} />
              {mine && (
                <div className={cn('mt-1 flex items-center justify-end gap-1 text-[10px]', m.read_at ? 'text-sky-200' : 'text-white/65')}>
                  <CheckCheck className="h-3 w-3" />
                  {m.read_at ? 'Seen' : 'Sent'}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <div className="border-border flex gap-2 border-t p-2">
        <EmojiPickerButton disabled={!accessible} onSelect={(emoji) => setText((current) => current + emoji)} />
        <ChatAttachmentButton onSelect={(file) => send(file)} disabled={sending || !accessible} />
        <Input
          value={text}
          disabled={!accessible}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !sending && send()}
          placeholder="Write a message..."
          className="text-sm"
        />
        <Button size="icon" variant="gradient" onClick={() => send()} disabled={sending || !accessible}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <ConfirmDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete chat?"
        description="This removes every message and cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={deleteChat}
      />
    </div>
  );
}
