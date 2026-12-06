import { meteredRoute } from '@/lib/wallet/metering-context';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { checkAiMessageLimit, checkPresentationLimit, consumeAiCredits } from '@/lib/rate-limit';
import { generatePresentationDeck } from '@/lib/presentation/generator';
import { PRESENTATION_THEMES, type PresentationGenerateInput, type PresentationTheme } from '@/lib/presentation/types';
import type { SubscriptionTier } from '@/types';
import { listPresentationBackgrounds } from '@/lib/presentation/backgrounds';
import { selectPresentationBackgrounds } from '@/lib/presentation/background-matching';

export const runtime = 'nodejs';
export const maxDuration = 180;

function cleanString(value: unknown, fallback = '', max = 500) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
}

function cleanNumber(value: unknown, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.floor(parsed), min), max);
}

function cleanTheme(value: unknown): PresentationTheme {
  return PRESENTATION_THEMES.includes(value as PresentationTheme) ? (value as PresentationTheme) : 'default';
}

// Best-effort history save into public.presentations. Never blocks/fails generation.
async function savePresentationHistory(userId: string, topic: string, deck: unknown) {
  const admin = createServiceClient() as any;
  const { error } = await admin.from('presentations').insert({
    user_id: userId,
    title: topic,
    deck_json: deck,
  });
  if (error) throw error;
}

async function post(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Login required' }, { status: 401 });

    const body = await req.json();
    const topic = cleanString(body.topic, '', 300);
    if (topic.length < 3) {
      return NextResponse.json({ status: 'error', error: 'Presentation topic likho.' }, { status: 400 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_tier, university_courses, preferred_output_style')
      .eq('id', user.id)
      .single();

    const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';
    const requestedSlides = cleanNumber(body.slideCount, 8, 4, 24);
    const presentationLimit = await checkPresentationLimit(user.id, tier, requestedSlides);
    if (!presentationLimit.success) {
      return NextResponse.json(
        {
          status: 'error',
          error:
            presentationLimit.maxSlides <= 0
              ? 'AI Presentation Builder is available on Pro and Elite plans.'
              : requestedSlides > presentationLimit.maxSlides
                ? `Your plan allows up to ${presentationLimit.maxSlides} slides per presentation.`
                : 'The monthly presentation limit has been reached.',
        },
        { status: tier === 'FREE' ? 403 : 429 }
      );
    }
    const aiLimit = await checkAiMessageLimit(user.id, tier, 'university_presentation');
    if (!aiLimit.success) {
      return NextResponse.json(
        { status: 'error', error: 'The shared AI credit balance has been used.' },
        { status: 429 }
      );
    }

    const presentationBackgrounds = await listPresentationBackgrounds();
    const requestedSubject = cleanString(
      body.subject,
      Array.isArray(profile?.university_courses) ? profile?.university_courses?.[0] || 'General' : 'General',
      160
    );
    const requestedTheme = cleanTheme(body.theme);
    const matchedBackgrounds = selectPresentationBackgrounds(
      presentationBackgrounds,
      topic,
      requestedSubject,
      requestedSlides,
      requestedTheme
    );
    const input: PresentationGenerateInput = {
      topic,
      subject: requestedSubject,
      slideCount: requestedSlides,
      tone: cleanString(body.tone, 'Professional', 80),
      audienceLevel: cleanString(body.audienceLevel, 'University students', 120),
      language: cleanString(body.language, 'English', 80),
      outputStyle: cleanString(body.outputStyle, profile?.preferred_output_style || 'professional', 80),
      theme: requestedTheme,
      mode: body.mode === 'bulk' ? 'bulk' : 'per-slide',
      backgroundImageUrls: matchedBackgrounds.map((background) => background.url),
    };

    const deck = await generatePresentationDeck(input, tier === 'ELITE' ? 'medium' : 'mini');
    await consumeAiCredits(user.id, tier, 'university_presentation');
    await savePresentationHistory(user.id, topic, deck).catch((error) =>
      console.error('Presentation history could not be saved (non-fatal):', error)
    );
    return NextResponse.json({ status: 'success', data: { deck, mode: input.mode } });
  } catch (error) {
    console.error('Presentation generate route error:', error);
    return NextResponse.json(
      { status: 'error', error: 'The presentation could not be generated right now. Please try again shortly.' },
      { status: 500 }
    );
  }
}

export const POST = meteredRoute('presentation_generate', post);
