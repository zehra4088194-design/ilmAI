import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { createNotificationIfEnabled } from '@/lib/notifications/preferences';
import { resolveAttachmentSignedUrl, uploadChatAttachment } from '@/lib/storage/chat-attachments';
import { isMessageUuid } from '@/lib/messages/authorization';

/**
 * Messages within one direct_conversations thread. RLS on direct_conversations /
 * direct_messages restrict every query to currently authorized participants.
 * Check the authorized conversation before reading or uploading.
 */

async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  const db = supabase as any;
  if (!isMessageUuid(conversationId)) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const { data: authorized } = await db.from('direct_conversations').select('id').eq('id', conversationId).maybeSingle();
  if (!authorized) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

  if (_req.nextUrl.searchParams.get('notes') === '1') {
    const { data, error } = await db.from('notes').select('id,title').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(100);
    if (error) return NextResponse.json({ error: 'Notes could not be loaded.' }, { status: 503 });
    return NextResponse.json({ notes: data || [] }, { headers: { 'Cache-Control': 'private, no-store' } });
  }

  const columns = 'id, conversation_id, sender_id, content, read_at, created_at, edited_at, attachment_url, attachment_name, attachment_type, attachment_size_kb';
  const latest = (select: string) => db.from('direct_messages').select(select)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(200);
  let result = await latest(columns + ', direct_message_reactions(user_id,emoji)');
  let reactionsAvailable = true;
  // A schema-cache refresh can briefly lag the additive reaction migration.
  // Keep already authorized message history available; never retry arbitrary
  // authorization/database failures as if they were missing metadata.
  if (result.error?.code === 'PGRST200') {
    reactionsAvailable = false;
    result = await latest(columns);
  }
  if (result.error) return NextResponse.json({ error: 'Messages could not be loaded.' }, { status: 500 });

  // Fetch the latest page, then render oldest-to-newest within that page.
  const messages = [...(result.data || [])].reverse();
  const withUrls = await Promise.all(
    messages.map(async (m: any) => ({
      ...m,
      direct_message_reactions: m.direct_message_reactions || [],
      attachment_signed_url: await resolveAttachmentSignedUrl(
        m.attachment_url,
        m.attachment_type?.startsWith('image/') ? null : m.attachment_name
      ),
    }))
  );
  // Only mark incoming unread rows actually included in this response.
  const deliveredUnread = messages.filter((m: any) => m.sender_id !== user.id && m.read_at == null).map((m: any) => m.id);
  const readAt = new Date().toISOString();
  for (let start=0; start<deliveredUnread.length; start+=100) {
    await db.from('direct_messages').update({ read_at: readAt })
      .eq('conversation_id', conversationId).neq('sender_id', user.id).is('read_at', null).in('id', deliveredUnread.slice(start,start+100));
  }
  return NextResponse.json({ messages: withUrls, reactionsAvailable }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });

  if (!isMessageUuid(conversationId)) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const contentType = req.headers.get('content-type') || '';
  let content = '';
  let file: File | null = null;
  let noteId: string | null = null;
  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    content = ((formData.get('content') as string | null) || '').trim();
    file = (formData.get('file') as File | null) || null;
  } else {
    const body = await req.json().catch(() => ({}));
    content = typeof body?.content === 'string' ? body.content.trim() : '';
    if (body?.noteId != null) {
      if (!isMessageUuid(body.noteId)) return NextResponse.json({ error: 'Invalid note' }, { status: 400 });
      noteId = body.noteId;
    }
  }
  if (!content && !file && !noteId) return NextResponse.json({ error: 'Message content or a file is required' }, { status: 400 });

  const db = supabase as any;
  const { data: conversation } = await db
    .from('direct_conversations')
    .select('id, participant_one_id, participant_two_id, relationship_type')
    .eq('id', conversationId)
    .maybeSingle();
  if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  if (user.id !== conversation.participant_one_id && user.id !== conversation.participant_two_id) {
    return NextResponse.json({ error: 'This conversation does not belong to your account.' }, { status: 403 });
  }

  // Share a private, immutable text snapshot, never a public note link or storage ACL.
  if (noteId) {
    const { data: note } = await db.from('notes').select('title,content').eq('id', noteId).eq('user_id', user.id).maybeSingle();
    if (!note) return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    content = [content, '📄 Note: ' + note.title + '\n' + note.content].filter(Boolean).join('\n\n');
    if (content.length > 4000) return NextResponse.json({ error: 'This note is too long for a message. Share a shorter excerpt or PDF.' }, { status: 400 });
  }

  let attachment: { url: string; name: string; type: string; sizeKb: number } | null = null;
  if (file) {
    try {
      attachment = await uploadChatAttachment(file, `direct-messages/${conversationId}`);
    } catch (uploadError) {
      return NextResponse.json(
        { error: uploadError instanceof Error ? uploadError.message : 'The file could not be uploaded.' },
        { status: 400 }
      );
    }
  }

  const { data: message, error } = await db
    .from('direct_messages')
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: content.slice(0, 4000),
      attachment_url: attachment?.url || null,
      attachment_name: attachment?.name || null,
      attachment_type: attachment?.type || null,
      attachment_size_kb: attachment?.sizeKb || null,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.code === '42501' ? 'This contact is no longer available.' : 'The message could not be sent.' }, { status: error.code === '42501' ? 403 : 500 });
  message.attachment_signed_url = await resolveAttachmentSignedUrl(
    message.attachment_url,
    message.attachment_type?.startsWith('image/') ? null : message.attachment_name
  );

  const recipientId =
    conversation.participant_one_id === user.id ? conversation.participant_two_id : conversation.participant_one_id;
  const admin = await createAdminClient();
  await createNotificationIfEnabled(admin, 'directMessages', {
    user_id: recipientId,
    type: 'SOCIAL',
    title: 'New message',
    message: noteId ? 'Shared a note' : content ? content.slice(0, 120) : `Sent a file: ${attachment?.name || 'attachment'}`,
    link: '/messages?conversationId=' + encodeURIComponent(conversationId),
    is_read: false,
  }).catch((err) => console.error('Direct message notification failed:', err));

  return NextResponse.json({ message });
}

// Deletes the conversation (and, via direct_messages' ON DELETE CASCADE, every message in it) —
// either participant may delete it. RLS on direct_conversations has no delete policy for regular
// users, so this goes through the admin client after confirming the caller is actually a
// participant — same trust boundary this route already uses elsewhere.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });

  const db = supabase as any;
  if (!isMessageUuid(conversationId)) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const { data: conversation } = await db
    .from('direct_conversations')
    .select('id, participant_one_id, participant_two_id')
    .eq('id', conversationId)
    .maybeSingle();
  if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  if (user.id !== conversation.participant_one_id && user.id !== conversation.participant_two_id) {
    return NextResponse.json({ error: 'This conversation does not belong to your account.' }, { status: 403 });
  }

  const admin = (await createAdminClient()) as any;
  const { error } = await admin.from('direct_conversations').delete().eq('id', conversationId);
  if (error) return NextResponse.json({ error: 'The chat could not be deleted.' }, { status: 500 });

  return NextResponse.json({ success: true });
}

// Scoped text-only mutation is authorized again inside the database. Do not use
// an admin client or grant UPDATE(content) to the recipient.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (!isMessageUuid(conversationId) || !isMessageUuid(body?.messageId) || !['edit','delete','react'].includes(body?.action))
    return NextResponse.json({ error: 'Invalid message action' }, { status: 400 });
  if (body.action === 'react') {
    if (body.emoji !== null && !['👍','❤️','😂','😮','😢','🙏'].includes(body.emoji))
      return NextResponse.json({error:'Invalid reaction'}, {status:400});
    const { data, error } = await (supabase as any).rpc('set_direct_message_reaction', { p_conversation_id: conversationId, p_message_id: body.messageId, p_emoji:body.emoji });
    if (error) return NextResponse.json({error:'Reaction could not be saved.'},{status:503});
    if (data !== true) return NextResponse.json({error:'Message unavailable.'},{status:404});
    return NextResponse.json({success:true},{headers:{'Cache-Control':'private, no-store'}});
  }
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (body.action === 'edit' && (!content || content.length > 4000))
    return NextResponse.json({ error: 'Enter a message of 1–4000 characters.' }, { status: 400 });
  const { data, error } = await (supabase as any).rpc('change_own_direct_message', {
    p_conversation_id: conversationId, p_message_id: body.messageId, p_action: body.action,
    p_content: body.action === 'edit' ? content : null,
  });
  if (error) return NextResponse.json({ error: 'The message could not be changed.' }, { status: 503 });
  if (data !== true) return NextResponse.json({ error: 'Message unavailable or not editable.' }, { status: 404 });
  return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'private, no-store' } });
}
