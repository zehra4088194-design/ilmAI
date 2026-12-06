import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { GatewayError, gatewayImage } from '@/lib/ai/gateway';
import { checkAiMessageLimit, consumeAiCredits } from '@/lib/rate-limit';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';

// Cloudflare free tier is account-wide, so a spent allowance surfaces as a 4xx
// from the gateway rather than a bug in the student's prompt.
const GATEWAY_MESSAGE = 'The image service is unavailable right now. Try again in a little while.';

async function post(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Login required' }, { status: 401 });

    const { data: profile } = await supabase.from('profiles').select('subscription_tier').eq('id', user.id).single();
    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';
    const limit = await checkAiMessageLimit(user.id, tier, 'image_generator');
    if (!limit.success)
      return NextResponse.json({ status: 'error', error: 'The daily AI limit has been reached.' }, { status: 429 });

    const body = await req.json().catch(() => ({}));
    const prompt = String(body.prompt || '').trim().slice(0, 2048);
    if (prompt.length < 3)
      return NextResponse.json({ status: 'error', error: 'Describe the image you want in a few words first.' }, { status: 400 });

    const seed = Number.isInteger(Number(body.seed)) && Number(body.seed) >= 0 ? Number(body.seed) : undefined;
    const result = await gatewayImage({ prompt, seed });
    if (!result.image) throw new GatewayError('The image service returned no image.', 502);

    await consumeAiCredits(user.id, tier, 'image_generator');
    return NextResponse.json({
      status: 'success',
      data: { image: result.image, mimeType: result.mimeType || 'image/jpeg', model: result.modelUsed },
    });
  } catch (error) {
    const status = error instanceof GatewayError ? error.status : 500;
    if (status >= 500) console.error('Image generate API error:', error);
    return NextResponse.json(
      { status: 'error', error: status === 429 ? 'The daily AI limit has been reached.' : GATEWAY_MESSAGE },
      { status: status >= 400 && status < 500 ? status : 502 }
    );
  }
}

export const POST = meteredRoute('image_generate', post);
