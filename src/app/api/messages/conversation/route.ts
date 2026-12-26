import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isMessageUuid, messageCreationError, validMessageScope } from '@/lib/messages/authorization';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const otherProfileId = body?.otherProfileId;
  const context = body?.contextType ?? 'consumer';
  const organization = body?.organizationId ?? null;
  const relationship = context === 'college' ? 'college_member' : 'consumer_peer';
  if (!isMessageUuid(otherProfileId) || otherProfileId.toLowerCase() === user.id.toLowerCase() || !['consumer','college'].includes(context) || !validMessageScope(context, organization, relationship)) {
    return NextResponse.json({ error: 'Choose an approved contact.' }, { status: 400 });
  }
  // The RPC verifies the actual relationship and roles. Never expose whether an arbitrary UUID is a user.
  const { data: conversation, error } = await (supabase as any).rpc('get_or_create_direct_conversation', {
    p_context_type: context, p_organization_id: organization, p_relationship_type: relationship, p_other_profile_id: otherProfileId,
  });
  if (error || !conversation) return messageCreationError(error);
  return NextResponse.json({ conversation });
}
