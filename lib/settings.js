// Instellingen per merk, te wijzigen in het dashboard. Staan in de tabel settings; dit zijn de standaardwaarden.
import { db } from './db.js';

export const DEFAULTS = {
  // Toon en grenzen voor de agent (komen boven op de vaste regels).
  tone: 'Warm, direct and brief. Sound like a helpful person from a small brand, not a call centre.',
  boundaries: 'Do not give medical advice. Do not promise refunds, replacements or delivery dates yourself; hand those to the team.',
  // Widget
  welcome: '',
  triggers: [], // [{ path: '/checkout', delay: 20, message: 'Questions before you order?' }]
  // Doorzetten
  handoff_keywords: ['refund', 'chargeback', 'lawyer', 'attorney', 'fraud', 'scam', 'terugbetaling', 'geld terug', 'advocaat'],
  office_hours: { tz: 'Europe/Amsterdam', days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' },
  // Team
  canned: [], // [{ title, body }]
  discounts: [], // [{ code, label }]
  webhook_url: '',
};

const cache = new Map();
export async function getSettings(brand) {
  const hit = cache.get(brand);
  if (hit && hit.until > Date.now()) return hit.value;
  const rows = await db.select('settings', { brand: `eq.${brand}` }).catch(() => []);
  const value = { ...DEFAULTS };
  for (const r of rows) if (r.key in DEFAULTS) value[r.key] = r.value;
  cache.set(brand, { value, until: Date.now() + 30e3 });
  return value;
}

export async function saveSettings(brand, patch, who) {
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in DEFAULTS)) continue;
    await fetch(`${process.env.SUPABASE_URL}/rest/v1/settings?on_conflict=brand,key`, {
      method: 'POST',
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        ...(process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` }),
        'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({ brand, key, value, updated_by: who, updated_at: new Date().toISOString() }),
    });
  }
  cache.delete(brand);
  return getSettings(brand);
}

// Is het team nu bereikbaar volgens de kantooruren?
export function withinOfficeHours(oh, now = new Date()) {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: oh.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(now).map((p) => [p.type, p.value]));
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
    const hm = `${parts.hour}:${parts.minute}`;
    return oh.days.includes(day) && hm >= oh.start && hm < oh.end;
  } catch { return true; }
}

export function officeHoursText(oh) {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const d = [...oh.days].sort();
  const span = d.length && d.every((x, i) => i === 0 || x === d[i - 1] + 1) ? `${names[d[0]]}–${names[d[d.length - 1]]}` : d.map((x) => names[x]).join(', ');
  return `${span} ${oh.start}–${oh.end} (${oh.tz.split('/').pop().replace('_', ' ')} time)`;
}
