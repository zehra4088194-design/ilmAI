import { createHash, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { checkDailyLimit } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { savePaymentProof, notifyPaymentProof } from '@/lib/payments/proofs';
import sharp from 'sharp';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function requestFingerprint(request: NextRequest) {
  const address =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  return createHash('sha256').update(address).digest('hex').slice(0, 24);
}

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const name = String(form.get('name') || '')
    .trim()
    .slice(0, 120);
  const phone = String(form.get('phone') || '')
    .trim()
    .slice(0, 30);
  const context = String(form.get('context') || '')
    .trim()
    .slice(0, 300);

  let accountEmail = '';
  let accountUserId = '';
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    accountEmail = user?.email || '';
    accountUserId = user?.id || '';
  } catch {
    // Manual proof can still be submitted without a signed-in session.
  }
  const image = form.get('image');

  if (!name || !phone) {
    return NextResponse.json({ error: 'Enter the name and number the transaction was made from.' }, { status: 400 });
  }
  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json({ error: 'Attach a screenshot of the transaction.' }, { status: 400 });
  }
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) {
    return NextResponse.json({ error: 'Use a PNG, JPEG or WebP screenshot.' }, { status: 400 });
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'Image is too large (max 5MB).' }, { status: 400 });
  }

  const rateLimit = await checkDailyLimit(requestFingerprint(request), 'erp_mutation:payment-proof', 15);
  if (!rateLimit.success) {
    return NextResponse.json({ error: 'Too many submissions from this connection today.' }, { status: 429 });
  }

  const submissionId = String(form.get('submissionId') || randomUUID());
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
    return NextResponse.json({ error: 'Invalid submission identifier.' }, { status: 400 });
  }
  const content = Buffer.from(await image.arrayBuffer());
  try {
    const metadata = await sharp(content, { limitInputPixels: 40_000_000 }).metadata();
    const expectedType = ({ png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[
      metadata.format || ''
    ];
    if (expectedType !== image.type) throw new Error('Invalid image');
  } catch {
    return NextResponse.json({ error: 'Upload a valid PNG, JPEG or WebP screenshot.' }, { status: 400 });
  }
  try {
    const requestHash = createHash('sha256')
      .update(JSON.stringify([accountUserId, name, phone, context, image.type]))
      .update(content)
      .digest('hex');
    const proof = await savePaymentProof(
      {
        id: submissionId,
        user_id: accountUserId || null,
        account_email: accountEmail,
        payer_name: name,
        payer_phone: phone,
        context,
        image_type: image.type,
        request_hash: requestHash,
      },
      content
    );
    let emailSent = true;
    try {
      await notifyPaymentProof(proof);
    } catch {
      emailSent = false;
      console.error('Payment proof email pending', proof.id);
    }
    return NextResponse.json({ ok: true, reference: proof.id, emailSent });
  } catch {
    console.error('Payment proof could not be saved');
    return NextResponse.json({ error: 'Could not save your proof. Please try again.' }, { status: 502 });
  }
}
