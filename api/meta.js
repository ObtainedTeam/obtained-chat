// Meta: webhook (DM's en reacties van de eigen pagina en Instagram) en de terugkomst na "Koppel Meta".
import { brand, BRANDS } from '../lib/brands.js';
import { db } from '../lib/db.js';
import { verifyToken, validSignature, pagesFromCode, saveAccount } from '../lib/meta.js';
import { handleItem } from '../lib/socialagent.js';
import { unsign } from '../lib/crypt.js';

export const maxDuration = 60;
const page = (msg) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Meta</title><body style="font:16px system-ui;padding:40px;max-width:560px;margin:auto"><p>${msg}</p><p><a href="/admin/#social">Terug naar het dashboard</a></p>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function GET(request) {
  const u = new URL(request.url);
  // 1) Meta controleert de webhook.
  if (u.searchParams.get('hub.mode') === 'subscribe') {
    return u.searchParams.get('hub.verify_token') === verifyToken() ? new Response(u.searchParams.get('hub.challenge')) : new Response('no', { status: 403 });
  }
  // 2) Terugkomst na inloggen met Facebook.
  const st = unsign(u.searchParams.get('state') || '');
  const [key, ts, pick] = String(st || '').split('|');
  const b = brand(key);
  if (!b || Date.now() - Number(ts) > 15 * 60e3) return page('Deze koppellink is verlopen. Probeer het opnieuw vanuit het dashboard.');
  if (u.searchParams.get('error')) return page(`Geen toestemming gegeven (${escHtml(u.searchParams.get('error_description') || u.searchParams.get('error'))}).`);
  try {
    const pages = await pagesFromCode(u.searchParams.get('code'), `${u.protocol}//${u.host}/api/meta`);
    const want = b.key === 'flipnsleep' ? /flip/i : /bug/i;
    const p = pages.find((x) => x.id === pick) || pages.find((x) => want.test(x.name));
    if (!p) return page(`Geen Facebook-pagina van ${escHtml(b.name)} gevonden. Gevonden: ${escHtml(pages.map((x) => x.name).join(', ') || 'geen')}. Kies bij het inloggen de juiste pagina en het Instagram-account.`);
    await saveAccount(b.key, p);
    return page(`Gekoppeld: Facebook-pagina <b>${escHtml(p.name)}</b>${p.instagram_business_account ? ` en Instagram <b>@${escHtml(p.instagram_business_account.username)}</b>` : ' (geen Instagram-account aan deze pagina gekoppeld)'}. Nieuwe DM's en reacties komen vanaf nu binnen.`);
  } catch (e) {
    console.error('meta login', e.message);
    return page(`Koppelen mislukt: ${escHtml(e.message)}`);
  }
}

export async function POST(request) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get('x-hub-signature-256'))) return new Response('no', { status: 403 });
  const body = JSON.parse(raw || '{}');
  const accounts = await db.select('social_accounts', { select: 'brand,page_id,ig_id' });
  const ownerOf = (id) => accounts.find((a) => a.page_id === id || a.ig_id === id);
  const ig = body.object === 'instagram';
  try {
    for (const entry of body.entry || []) {
      const acc = ownerOf(entry.id);
      if (!acc || !(acc.brand in BRANDS)) continue;
      const b = brand(acc.brand);
      const own = new Set([acc.page_id, acc.ig_id].filter(Boolean));
      for (const m of entry.messaging || []) {
        if (!m.message || m.message.is_echo || own.has(m.sender?.id)) continue;
        await handleItem(b, { channel: ig ? 'ig_dm' : 'fb_dm', external_id: m.message.mid, thread_id: m.sender.id, author_id: m.sender.id, text: m.message.text || '', received_at: new Date(m.timestamp || Date.now()).toISOString() });
      }
      for (const ch of entry.changes || []) {
        const v = ch.value || {};
        if (ig && ch.field === 'comments') {
          if (own.has(v.from?.id)) continue;
          await handleItem(b, { channel: 'ig_comment', external_id: v.id, thread_id: v.media?.id || v.id, post_id: v.media?.id || null, author_id: v.from?.id, author_name: v.from?.username ? `@${v.from.username}` : null, text: v.text || '' });
        } else if (!ig && ch.field === 'feed' && v.item === 'comment' && v.verb === 'add') {
          if (own.has(v.from?.id)) continue;
          await handleItem(b, { channel: 'fb_comment', external_id: v.comment_id, thread_id: v.post_id, post_id: v.post_id, author_id: v.from?.id, author_name: v.from?.name || null, text: v.message || '' });
        }
      }
    }
  } catch (e) { console.error('meta webhook', e.message); }
  // Altijd 200, anders blijft Meta het opnieuw sturen.
  return new Response('ok');
}
