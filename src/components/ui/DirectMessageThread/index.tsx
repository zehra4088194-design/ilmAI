'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCheck, Send, Trash2, MoreHorizontal, Plus, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmojiPickerButton } from '@/components/ui/EmojiPickerButton';
import { ChatAttachmentButton } from '@/components/ui/ChatAttachmentButton';
import { ChatAttachmentBubble } from '@/components/ui/ChatAttachmentBubble';
import { cn } from '@/lib/utils/cn';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read_at?: string | null;
  edited_at?: string | null;
  attachment_url?: string | null;
  direct_message_reactions?: {user_id:string;emoji:string}[];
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
  const [reactionsAvailable,setReactionsAvailable] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [reply, setReply] = useState<Message | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Message | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState<{id:string;title:string}[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState(false);
  const [pendingNote, setPendingNote] = useState<{id:string;title:string}|null>(null);
  const [attachmentOpen,setAttachmentOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const press = useRef<{timer:number;x:number;y:number}|null>(null);
  const cancelPress = () => { if (press.current) window.clearTimeout(press.current.timer); press.current=null; };
  useEffect(()=>()=>{ if (press.current) window.clearTimeout(press.current.timer); },[]);
  const noteRequest = useRef(0);
  useEffect(()=>()=>{noteRequest.current++;},[conversationId]);
  const openNotes=async()=>{
    setAttachmentOpen(false); setNotesOpen(true); setNotes([]);setNotesLoading(true);setNotesError(false);
    const request=++noteRequest.current;
    try {
      const res=await fetch(`/api/messages/${conversationId}?notes=1`,{cache:'no-store'});
      const body=await res.json();
      if (!res.ok) throw new Error();
      if(request===noteRequest.current)setNotes(body.notes||[]);
    } catch {if(request===noteRequest.current)setNotesError(true);}
    finally {if(request===noteRequest.current)setNotesLoading(false);}
  };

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
          setReactionsAvailable(ok && json.reactionsAvailable !== false);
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

  const mutate = async (message:Message, action:'edit'|'delete'|'react', extra:Record<string,unknown>={}) => {
    if(!accessible||sending||(action==='react'&&!reactionsAvailable))return false;
    setSending(true);
    try {
      const res=await fetch(`/api/messages/${conversationId}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({messageId:message.id,action,...extra})});
      if(!res.ok)throw new Error();
      setMessages(old=>action==='delete'?old.filter(m=>m.id!==message.id):old.map(m=>{
        if(m.id!==message.id)return m;
        if(action==='edit')return {...m,content:String(extra.content),edited_at:new Date().toISOString()};
        const reactions=(m.direct_message_reactions||[]).filter(r=>r.user_id!==currentUserId);
        if(typeof extra.emoji==='string')reactions.push({user_id:currentUserId,emoji:extra.emoji});
        return {...m,direct_message_reactions:reactions};
      }));
      setMenu(null);
      return true;
    } catch {toast.error('Message action could not be completed.');return false;}
    finally{setSending(false);}
  };

  const send = async (file?: File, noteId?:string) => {
    if (!accessible || sending || (!text.trim() && !file && !noteId)) return;
    if(editing){
      if(file || noteId)return;
      if(await mutate(editing,'edit',{content:text.trim()})){setEditing(null);setText('');}
      return;
    }
    const draft=text.trim();
    const quote=reply?.content.trim().slice(0,500);
    const content = [quote ? '> '+quote.replaceAll('\n','\n> ') : '',draft].filter(Boolean).join('\n\n');
    if(content.length>4000){toast.error('Message is too long.');return;}
    setSending(true);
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
          body: JSON.stringify({ content, ...(noteId?{noteId}:{}) }),
        });
      }
      if (res.status === 401 || res.status === 403 || (res.status === 404 && !noteId)) {
        setAccessible(false);
        setMessages([]);
        toast.error('This contact is no longer available.');
        return;
      }
      if (!res.ok) throw new Error();
      setReply(null);setNotesOpen(false);
    } catch {
      toast.error('The message could not be sent.');
      setText(draft);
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
              className={cn('relative max-w-[80%] rounded-xl px-3 py-1.5 text-sm', mine ? 'ml-auto bg-violet-600 text-white' : 'bg-muted')}
              onContextMenu={e=>{ e.preventDefault(); cancelPress(); setMenu(m.id); }}
              onPointerDown={e=>{
                if(e.button!==0 || (e.target as HTMLElement).closest('button,a,input'))return;
                cancelPress();press.current={x:e.clientX,y:e.clientY,timer:window.setTimeout(()=>{setMenu(m.id);press.current=null;},500)};
              }}
              onPointerMove={e=>{if(press.current && Math.hypot(press.current.x-e.clientX,press.current.y-e.clientY)>10)cancelPress();}}
              onPointerUp={cancelPress}
              onPointerCancel={cancelPress}
              onPointerLeave={cancelPress}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="whitespace-pre-wrap break-words min-w-0">{m.content}</span>
                <button type="button" aria-label="Message actions" className="shrink-0 opacity-70 hover:opacity-100" onClick={()=>setMenu(menu===m.id?null:m.id)}><MoreHorizontal className="h-4 w-4"/></button>
              </div>
              <ChatAttachmentBubble message={m} mine={mine} />
              {m.edited_at&&<span className="text-[10px] opacity-70">Edited</span>}
              {!!m.direct_message_reactions?.length&&<div className="flex flex-wrap gap-1 mt-1">
                {[...new Set(m.direct_message_reactions.map(r=>r.emoji))].map(emoji=><span key={emoji} className="rounded-full bg-background/40 px-1.5 text-xs">{emoji} {m.direct_message_reactions?.filter(r=>r.emoji===emoji).length}</span>)}
              </div>}
              {menu===m.id&&accessible&&<div className="mt-2 rounded-lg bg-background text-foreground shadow p-2 space-y-1" aria-label="Message actions">
                {reactionsAvailable ? <div className="flex flex-wrap gap-1">{['👍','❤️','😂','😮','😢','🙏'].map(emoji=>{
                  const selected=m.direct_message_reactions?.some(r=>r.user_id===currentUserId&&r.emoji===emoji);
                  return <button key={emoji} type="button" aria-pressed={!!selected} disabled={sending} className={cn('rounded p-1',selected?'bg-muted ring-1 ring-primary':'hover:bg-muted')} aria-label={'React '+emoji} onClick={()=>void mutate(m,'react',{emoji:selected?null:emoji})}>{emoji}</button>;
                })}</div> : <p className="text-xs text-muted-foreground">Reactions are temporarily unavailable.</p>}
                <div className="flex flex-wrap gap-1">
                  {!!m.content&&<Button type="button" variant="ghost" size="sm" onClick={()=>{ navigator.clipboard.writeText(m.content).then(()=>toast.success('Copied.')).catch(()=>toast.error('Copy unavailable.'));setMenu(null); }}>Copy</Button>}
                  {!!m.content&&<Button type="button" variant="ghost" size="sm" onClick={()=>{setEditing(null);setReply(m);setMenu(null);}}>Reply</Button>}
                  {mine&&!m.attachment_url&&!m.attachment_signed_url&&!m.attachment_name&&<>
                    <Button type="button" variant="ghost" size="sm" disabled={sending} onClick={()=>{setReply(null);setEditing(m);setText(m.content);setMenu(null);}}>Edit</Button>
                    <Button type="button" variant="ghost" size="sm" disabled={sending} onClick={()=>{setPendingDelete(m);setMenu(null);}}>Delete</Button>
                  </>}
                  <Button type="button" variant="ghost" size="sm" onClick={()=>setMenu(null)}>Close</Button>
                </div>
              </div>}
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
      {(editing||reply)&&<div className="border-t px-3 py-2 text-xs flex gap-2 items-center"><span className="flex-1 truncate">{editing?'Editing message':'Replying to: '+reply?.content}</span><Button type="button" size="icon" variant="ghost" aria-label="Cancel message action" onClick={()=>{if(editing)setText('');setEditing(null);setReply(null);}}><X className="h-4 w-4"/></Button></div>}
      {notesOpen&&accessible&&<div className="border-t p-2 space-y-2">
        <div className="flex justify-between items-center"><p className="font-semibold text-sm">My Notes (share a private copy)</p><Button size="icon" variant="ghost" aria-label="Close notes" onClick={()=>{noteRequest.current++;setNotesOpen(false);}}><X className="h-4 w-4"/></Button></div>
        <div className="max-h-32 overflow-y-auto">
          {notesLoading?<p className="text-xs">Loading notes…</p>:notesError?<p className="text-xs">Notes could not be loaded.</p>:notes.length===0?<p className="text-xs">No notes yet.</p>:notes.map(note=><Button key={note.id} type="button" variant="ghost" size="sm" className="justify-start w-full truncate" disabled={sending} onClick={()=>setPendingNote(note)}>{note.title||'Untitled note'}</Button>)}
        </div>
      </div>}
      <div className="border-border flex gap-2 border-t p-2">
        <EmojiPickerButton disabled={!accessible} onSelect={(emoji) => setText((current) => current + emoji)} />
        <Popover open={attachmentOpen} onOpenChange={setAttachmentOpen}>
          <PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label="Add attachment or note" disabled={sending||!accessible||!!editing}><Plus className="h-4 w-4"/></Button></PopoverTrigger>
          <PopoverContent align="start" className="w-48">
            <div className="flex items-center gap-2"><ChatAttachmentButton onSelect={file=>{setAttachmentOpen(false);void send(file);}} disabled={sending||!accessible}/><span className="text-xs">Image / PDF</span></div>
            <Button type="button" variant="ghost" className="w-full justify-start gap-2" onClick={()=>void openNotes()}><FileText className="h-4 w-4"/>Notes</Button>
          </PopoverContent>
        </Popover>
        <Input
          value={text}
          disabled={!accessible}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !sending && send()}
          placeholder={editing?'Edit message…':'Write a message...'}
          maxLength={4000}
          className="text-sm"
        />
        <Button size="icon" variant="gradient" onClick={() => send()} disabled={sending || !accessible}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <ConfirmDialog open={!!pendingNote} onOpenChange={open=>{if(!open)setPendingNote(null);}} title="Share note?" description={'Send a private copy of “'+(pendingNote?.title||'Untitled note')+'” to this conversation.'} confirmText="Share" onConfirm={()=>pendingNote?send(undefined,pendingNote.id):undefined}/>
      <ConfirmDialog open={!!pendingDelete} onOpenChange={open=>{if(!open)setPendingDelete(null);}} title="Delete this message?" description="Only this message will be removed for both participants." confirmText="Delete" variant="destructive" onConfirm={async()=>{if(pendingDelete)await mutate(pendingDelete,'delete');}}/>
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
