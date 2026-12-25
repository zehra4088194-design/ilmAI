import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSchoolContext } from '@/lib/school-erp/access';
import { isMessageUuid, messageCreationError } from '@/lib/messages/authorization';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const otherProfileId = body?.otherProfileId;
  if (!isMessageUuid(otherProfileId) || otherProfileId.toLowerCase() === user.id.toLowerCase()) return NextResponse.json({ error: 'Choose an approved school contact.' }, { status: 400 });
  const context = await getSchoolContext(supabase, user.id);
  if (!context) return NextResponse.json({ error: 'School membership required.' }, { status: 403 });
  const { data: conversation, error } = await (supabase as any).rpc('get_or_create_direct_conversation', {
    p_context_type: 'school', p_organization_id: context.organization.id, p_relationship_type: 'school_member', p_other_profile_id: otherProfileId,
  });
  if (error || !conversation) return messageCreationError(error);
  return NextResponse.json({ conversation });
}
