import { NextResponse } from 'next/server';

export const isMessageUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const institutional = new Set(['parent_teacher', 'parent_principal', 'teacher_principal', 'peer_help']);
export function validMessageScope(context: unknown, organization: unknown, relationship: unknown) {
  if (context === 'consumer') return organization == null && relationship === 'consumer_peer';
  if (context !== 'school' && context !== 'college') return false;
  return isMessageUuid(organization) && typeof relationship === 'string' && (institutional.has(relationship) || relationship === `${context}_member`);
}

export function messageCreationError(error: { code?: string } | null) {
  if (error?.code === '42501') return NextResponse.json({ error: 'You can only message an approved contact or someone connected to your class or institution.' }, { status: 403 });
  return NextResponse.json({ error: 'Messages are temporarily unavailable. Please try again shortly.' }, { status: 503 });
}
