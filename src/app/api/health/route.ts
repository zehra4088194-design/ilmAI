import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'ilm-ai-web',
      // API9 pairs the institution native management, atomic finance and verified certificate companion.
      mobileApi: 9,
      version: process.env.NEXT_PUBLIC_APP_VERSION || 'development',
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
