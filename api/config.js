// Openbare widget-instellingen per merk: welkomstbericht, proactieve triggers en kantooruren.
import { brand } from '../lib/brands.js';
import { getSettings, withinOfficeHours } from '../lib/settings.js';
import { json, preflight } from '../lib/http.js';

export const OPTIONS = preflight;

export async function GET(request) {
  const b = brand(new URL(request.url).searchParams.get('brand'));
  if (!b) return json(request, { error: 'brand' }, 400);
  const s = await getSettings(b.key);
  const res = json(request, { welcome: s.welcome || '', triggers: (s.triggers || []).slice(0, 10), online: withinOfficeHours(s.office_hours) });
  res.headers.set('Cache-Control', 'public, max-age=60');
  return res;
}
