// Terugkomst van Google na "Koppel Gmail" in het dashboard. Slaat het refresh-token versleuteld op
// en leert daarna eenmalig de schrijfstijl uit de verstuurde mails.
import { brand } from '../lib/brands.js';
import { exchangeCode, saveAccount } from '../lib/gmail.js';
import { learnStyle } from '../lib/mailagent.js';
import { unsign } from '../lib/crypt.js';

export const maxDuration = 120;
const page = (msg) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Gmail</title><body style="font:16px system-ui;padding:40px;max-width:520px;margin:auto"><p>${msg}</p><p><a href="/admin/#mail">Terug naar het dashboard</a></p>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

export async function GET(request) {
  const u = new URL(request.url);
  const st = unsign(u.searchParams.get('state') || '');
  const [key, ts] = String(st || '').split('|');
  const b = brand(key);
  if (!b || Date.now() - Number(ts) > 15 * 60e3) return page('Deze koppellink is verlopen. Probeer het opnieuw vanuit het dashboard.');
  if (u.searchParams.get('error')) return page(`Google gaf geen toestemming (${u.searchParams.get('error')}).`);
  try {
    const { refresh, email } = await exchangeCode(b, u.searchParams.get('code'), `${u.protocol}//${u.host}/api/google`);
    if (email !== b.email) return page(`Je logde in als ${email}. Log in met ${b.email} om de inbox van ${b.name} te koppelen.`);
    await saveAccount(b, email, refresh);
    await learnStyle(b).catch((e) => console.error('style', e.message));
    return page(`De inbox ${email} is gekoppeld. De agent heeft jullie schrijfstijl geleerd en kijkt voortaan elke 5 minuten naar nieuwe mail.`);
  } catch (e) {
    console.error('google', e.message);
    return page(`Koppelen mislukt: ${e.message}`);
  }
}
