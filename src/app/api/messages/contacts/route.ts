import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isMessageUuid } from '@/lib/messages/authorization';

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  const context = req.nextUrl.searchParams.get('context') || 'consumer';
  const organization = req.nextUrl.searchParams.get('organizationId');
  if ((context !== 'consumer' && context !== 'college') || (context === 'consumer' ? organization !== null : !isMessageUuid(organization))) {
    return NextResponse.json({ error: 'Invalid message contact scope.' }, { status: 400 });
  }
  const db = supabase as any;
  // Only the authenticated caller's own approved/enrolled contacts; no platform-wide profile lookup.
  const relationship = context === 'consumer' ? 'consumer_peer' : 'college_member';
  const { data, error } = await db.rpc('list_direct_message_contacts', {
    p_context: context, p_org: organization, p_relationship: relationship,
  });
  if (error) return NextResponse.json({ error: 'Contacts could not be loaded. Please try again shortly.' }, { status: 503 });
  const { data: own } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const people = (data || []).map((person: any) => ({
    id: person.id, name: person.name || 'Contact', avatar_url: person.avatar_url || null, role: person.role,
    kind: person.kind, requestId: person.request_id || null,
  }));
  return NextResponse.json({ people, currentRole: own?.role || null }, { headers: { 'Cache-Control': 'private, no-store' } });
}
