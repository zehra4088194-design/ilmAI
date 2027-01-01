import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'ilm-ai-web',
      // API10 adds the verified read-only wallet usage gauge to the API9 companion.
      mobileApi: 10,
      version: process.env.NEXT_PUBLIC_APP_VERSION || 'development',
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
