import { NextResponse, after } from 'next/server';

import { reportAdminError } from '@/lib/admin-alerts';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

// Server-proxied so the Google Places key stays server-side rather than
// shipping a browser-exposed key — this is the only place that calls Google.
export async function GET(req: Request) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ predictions: [] });
  }

  const allowed = await checkRateLimit(`places-autocomplete:${getClientIp(req)}`, 60, 5 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const input = new URL(req.url).searchParams.get('input')?.trim();
  if (!input || input.length < 3) {
    return NextResponse.json({ predictions: [] });
  }

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text',
      },
      body: JSON.stringify({
        input,
        includedRegionCodes: ['us'],
        includedPrimaryTypes: ['street_address', 'premise', 'subpremise'],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      console.error('Places autocomplete error', res.status, data.error?.message);
      after(() =>
        reportAdminError('places:autocomplete', new Error(data.error?.message ?? `HTTP ${res.status}`), {
          status: res.status,
        }),
      );
      return NextResponse.json({ predictions: [] });
    }
    const predictions = (data.suggestions ?? [])
      .map((s: { placePrediction?: { placeId: string; text?: { text: string } } }) => s.placePrediction)
      .filter((p: { placeId: string; text?: { text: string } } | undefined): p is { placeId: string; text: { text: string } } =>
        Boolean(p?.placeId && p.text?.text),
      )
      .map((p: { placeId: string; text: { text: string } }) => ({ placeId: p.placeId, description: p.text.text }));
    return NextResponse.json({ predictions });
  } catch (error) {
    console.error('Places autocomplete request failed', error);
    after(() => reportAdminError('places:autocomplete', error));
    return NextResponse.json({ predictions: [] });
  }
}
