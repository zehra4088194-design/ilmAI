import { NextResponse } from 'next/server';

/** Retired: human-to-human LiveKit calling is separate. */
export async function POST() {
  return NextResponse.json({ error: 'AI live voice has been discontinued.' }, { status: 410 });
}
