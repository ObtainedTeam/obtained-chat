// Openbare widget-instellingen per merk: begroeting (met AI-melding) en proactieve triggers.
import { brand } from '../lib/brands.js';
import { getSettings } from '../lib/settings.js';
import { greeting } from '../lib/tickets.js';
import { json, preflight } from '../lib/http.js';

export const OPTIONS = preflight;

export async function GET(request) {
  const b = brand(new URL(request.url).searchParams.get('brand'));
  if (!b) return json(request, { error: 'brand' }, 400);
  const s = await getSettings(b.key);
  const res = json(request, { greeting: await greeting(b), triggers: (s.triggers || []).slice(0, 10) });
  res.headers.set('Cache-Control', 'public, max-age=60');
  return res;
}
