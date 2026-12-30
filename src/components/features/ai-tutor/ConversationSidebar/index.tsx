'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Plus,
  MessageSquare,
  Trash2,
  ChevronRight,
  ChevronDown,
  FolderKanban,
  Library,
  Compass,
  ClipboardList,
  Presentation,
  Video,
} from 'lucide-react';
import { useChatStore } from '@/store/chat.store';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime } from '@/lib/utils/format';
import { useAuth } from '@/hooks/auth/useAuth';
import { toast } from 'sonner';
import { saveTutorConversation, deleteTutorConversation } from '@/lib/ai/tutor-conversations';
import { CreditBalancePill } from '@/components/features/ai-selector/CreditBalancePill';

export function ConversationSidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const {
    conversations: cachedConversations,
    activeConversationId,
    createConversation,
    setActiveConversation,
    deleteConversation,
    claimLegacyConversations,
    markSaved,
  } = useChatStore();
  const { user } = useAuth();
  const conversations = cachedConversations.filter(c => c.userId && c.userId === user?.id);
  const legacyCount = cachedConversations.filter(c => !c.userId && c.messages.length).length;
  const [recovering, setRecovering] = useState(false);
  const recoverLegacy = async () => {
    if (!user?.id || recovering || !window.confirm('Recover old chats from this browser into your account only if these conversations belong to you. Continue?')) return;
    setRecovering(true);
    try {
      const chats = claimLegacyConversations(user.id);
      for (const chat of chats) {
        await saveTutorConversation(chat);
        markSaved(chat.id, chat.updatedAt);
      }
    } catch { toast.error('Recovered chats are available locally, but have not all synced yet.'); }
    finally { setRecovering(false); }
  };
  const pathname = usePathname();
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const newMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      pathname.startsWith('/full-test') ||
      pathname.startsWith('/teacher/tests')
    ) {
      setExploreOpen(true);
    }
    setNewMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!newMenuRef.current?.contains(event.target as Node)) setNewMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNewMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const startNewChat = () => {
    if (!user?.id) return;
    createConversation(undefined, undefined, user.id);
    setNewMenuOpen(false);
    onNavigate?.();
  };

  const navClass = (href: string) =>
    cn(
      'flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      pathname === href || pathname.startsWith(href + '/')
        ? 'bg-accent text-foreground'
        : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
    );

  const projectHref = '/university/project-builder';
  const presentationHref = '/university/presentation-builder';
  const testHref = user?.role === 'teacher' ? '/teacher/tests' : '/full-test';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 pb-3 pt-4">
        <div className="relative flex items-center gap-1.5" ref={newMenuRef}>
          <button
            type="button"
            onClick={startNewChat}
            className="flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={() => setNewMenuOpen((open) => !open)}
            aria-label="More new options"
            aria-haspopup="menu"
            aria-expanded={newMenuOpen}
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border bg-muted/60 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
              newMenuOpen && 'bg-accent text-foreground'
            )}
            title="More new options"
          >
            <ChevronRight className={cn('h-4 w-4 transition-transform', newMenuOpen && 'rotate-90')} />
          </button>

          {newMenuOpen && (
            <div
              role="menu"
              aria-label="Create new"
              className="absolute left-full top-0 z-50 ml-2 w-56 rounded-xl border border-border bg-popover p-2 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={startNewChat}
                className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-accent"
              >
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                Chat
              </button>
              <Link
                href={presentationHref}
                role="menuitem"
                onClick={() => { setNewMenuOpen(false); onNavigate?.(); }}
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm hover:bg-accent"
              >
                <Presentation className="h-4 w-4 text-primary" />
                Presentation Builder
              </Link>
              <div
                role="menuitem"
                aria-disabled="true"
                title="A video-generation page is not currently present in this app."
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground/60"
              >
                <Video className="h-4 w-4" />
                <span>Video Generator</span>
                <span className="ml-auto text-[10px]">Soon</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2">
        <div className="flex shrink-0 items-center justify-between px-2 pb-2">
          <p className="text-sm font-semibold text-foreground">Chats</p>
          <span className="text-[10px] text-muted-foreground">{conversations.length}</span>
        </div>
        {legacyCount > 0 && user?.id && (
          <button type="button" disabled={recovering} onClick={recoverLegacy} className="mx-2 mb-2 text-left text-xs text-primary">
            Recover {legacyCount} older chat{legacyCount === 1 ? '' : 's'} from this browser
          </button>
        )}
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-1 pb-3">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => {
                setActiveConversation(conv.id);
                onNavigate?.();
              }}
              className={cn(
                'group flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 transition-colors',
                activeConversationId === conv.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
              )}
            >
              <MessageSquare className="h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{conv.title}</p>
                <p className="text-xs text-muted-foreground">{formatRelativeTime(conv.updatedAt)}</p>
              </div>
              <button
                type="button"
                aria-label="Delete conversation"
                onClick={async (event) => {
                  event.stopPropagation();
                  if (!user?.id || useChatStore.getState().isStreaming) return;
                  try {
                    await deleteTutorConversation(user.id, conv.id);
                    deleteConversation(conv.id);
                  } catch { toast.error('Could not delete the conversation. Please retry.'); }
                }}
                className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {conversations.length === 0 && (
            <p className="py-8 text-center text-xs text-muted-foreground">No conversations yet</p>
          )}
        </div>
      </div>

      <div className="shrink-0 space-y-1 border-t border-border px-3 pb-3 pt-3">
        <Link href={projectHref} onClick={onNavigate} className={navClass(projectHref)}>
          <FolderKanban className="h-4 w-4 text-primary" />
          Projects
        </Link>
        <Link href="/library" onClick={onNavigate} className={navClass('/library')}>
          <Library className="h-4 w-4 text-primary" />
          Library
        </Link>
        <div>
          <button
            type="button"
            onClick={() => setExploreOpen((open) => !open)}
            aria-expanded={exploreOpen}
            className={cn(navClass('/explore'), 'w-full justify-between')}
          >
            <span className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 text-primary" />
              Explore
            </span>
            {exploreOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {exploreOpen && (
            <div className="ml-3 mt-1 space-y-0.5 border-l border-border pl-2">
              <Link href={testHref} onClick={onNavigate} className={cn(navClass(testHref), 'min-h-8 text-xs')}>
                <ClipboardList className="h-3.5 w-3.5" />
                {user?.role === 'teacher' ? 'Test Paper Studio' : 'Test Generator'}
              </Link>
              <div
                aria-disabled="true"
                title="A video-generation page is not currently present in this app."
                className="flex min-h-8 items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-muted-foreground/60"
              >
                <Video className="h-3.5 w-3.5" />
                Video Builder
                <span className="ml-auto text-[10px]">Soon</span>
              </div>
              <div
                aria-disabled="true"
                title="A video-generation page is not currently present in this app."
                className="flex min-h-8 items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-muted-foreground/60"
              >
                <Video className="h-3.5 w-3.5" />
                Video Builder
                <span className="ml-auto text-[10px]">Soon</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2 border-t border-border pt-3">
          <Link
            href="/settings"
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-1.5 transition-colors hover:bg-accent/50"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {(user?.fullName || user?.email || 'A').slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">
                {user?.fullName || 'Account'}
              </span>
            </span>
          </Link>
          <CreditBalancePill showRemaining className="shrink-0 !px-2 !py-1 !text-[10px]" />
        </div>
      </div>
    </div>
  );
}
