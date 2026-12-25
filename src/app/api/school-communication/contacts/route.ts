import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSchoolContext } from '@/lib/school-erp/access';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  const context = await getSchoolContext(supabase, user.id);
  if (!context) return NextResponse.json({ error: 'School membership required' }, { status: 403 });
  const { data, error } = await (supabase as any).rpc('list_direct_message_contacts', {
    p_context: 'school', p_org: context.organization.id, p_relationship: 'school_member',
  });
  if (error) return NextResponse.json({ error: 'Contacts could not be loaded.' }, { status: 503 });
  const contacts = (data || []).map((p: any) => ({ id: p.id, name: p.name, avatarUrl: p.avatar_url, role: p.role }));
  return NextResponse.json({ contacts, currentRole: context.membership.member_role, organization: { id: context.organization.id, name: context.organization.name } }, { headers: { 'Cache-Control': 'private, no-store' } });
}
