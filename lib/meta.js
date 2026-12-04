// Meta (Facebook-pagina en Instagram) per merk: koppelen via Facebook Login, webhooks aanmelden,
// en antwoorden op DM's en reacties. App-ID en -secret staan in Vercel (META_APP_ID, META_APP_SECRET);
// het pagina-token staat versleuteld in social_accounts en komt nooit terug naar de browser.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from './db.js';
import { seal, open } from './crypt.js';

const V = process.env.META_GRAPH_VERSION || 'v24.0';
const G = `https://graph.facebook.com/${V}`;
export const metaApp = () => ({ id: String(process.env.META_APP_ID || '').trim(), secret: String(process.env.META_APP_SECRET || '').trim() });
// Verify-token voor de webhook, afgeleid van het app-secret (hoeft dus nergens los ingevuld te worden).
export const verifyToken = () => createHmac('sha256', metaApp().secret || 'x').update('obtained-chat-webhook').digest('hex').slice(0, 32);

export const SCOPES = ['pages_show_list', 'pages_messaging', 'pages_read_engagement', 'pages_manage_engagement', 'pages_manage_metadata',
  'instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments', 'business_management'];

// Facebook Login for Business werkt met een configuratie (de rechten staan in Meta, app "Klantchat social").
const CONFIG_ID = process.env.META_LOGIN_CONFIG_ID || '1493665526288944';
export function loginUrl(redirect, state) {
  return `https://www.facebook.com/${V}/dialog/oauth?${new URLSearchParams({ client_id: metaApp().id, redirect_uri: redirect, state, config_id: CONFIG_ID, response_type: 'code', override_default_response_type: 'true' })}`;
}

async function graph(path, { method = 'GET', token, body } = {}) {
  const url = `${G}${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`meta ${r.status}: ${j.error ? j.error.message : 'onbekend'}`);
  return j;
}

// Code → langlevend gebruikerstoken → pagina's met hun (niet-verlopende) pagina-tokens.
export async function pagesFromCode(code, redirect) {
  const { id, secret } = metaApp();
  const short = await fetch(`${G}/oauth/access_token?${new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirect, code })}`).then((r) => r.json());
  if (!short.access_token) throw new Error(short.error ? short.error.message : 'geen token');
  const long = await fetch(`${G}/oauth/access_token?${new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: short.access_token })}`).then((r) => r.json());
  const pages = await graph('/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50', { token: long.access_token || short.access_token });
  return pages.data || [];
}

export async function saveAccount(brandKey, p) {
  const row = { brand: brandKey, page_id: p.id, page_name: p.name, page_token: seal(p.access_token), ig_id: p.instagram_business_account?.id || null, ig_username: p.instagram_business_account?.username || null, connected_at: new Date().toISOString() };
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  await fetch(`${process.env.SUPABASE_URL}/rest/v1/social_accounts?on_conflict=brand`, {
    method: 'POST',
    headers: { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify(row),
  });
  // Pagina laat de app meeluisteren naar berichten en reacties.
  await graph(`/${p.id}/subscribed_apps?subscribed_fields=messages,feed`, { method: 'POST', token: p.access_token });
}

// Op app-niveau de webhooks aanmelden (pagina en Instagram), met het app-token.
export async function ensureAppWebhooks(callback) {
  const { id, secret } = metaApp();
  if (!id || !secret) return 'META_APP_ID/SECRET ontbreken';
  const token = `${id}|${secret}`;
  await graph(`/${id}/subscriptions`, { method: 'POST', token, body: { object: 'page', callback_url: callback, verify_token: verifyToken(), fields: 'feed,messages' } });
  await graph(`/${id}/subscriptions`, { method: 'POST', token, body: { object: 'instagram', callback_url: callback, verify_token: verifyToken(), fields: 'comments,messages' } });
  return 'aangemeld';
}

// Controle: welke webhooks staan aan op app- en paginaniveau?
export async function metaStatus() {
  const { id, secret } = metaApp();
  const out = {};
  const subs = await graph(`/${id}/subscriptions`, { token: `${id}|${secret}` }).catch((e) => ({ error: e.message }));
  out.app = subs.error || (subs.data || []).map((x) => `${x.object}${x.active ? '' : ' (uit)'}: ${(x.fields || []).map((f) => f.name).join(',')}`).join(' | ') || 'geen';
  for (const a of await db.select('social_accounts', { select: 'brand,page_id,page_token,ig_id' })) {
    const tok = open(a.page_token);
    const s = await graph(`/${a.page_id}/subscribed_apps`, { token: tok }).catch((e) => ({ error: e.message }));
    out[a.brand] = s.error || (s.data || []).map((x) => `${x.name}: ${(x.subscribed_fields || []).join(',')}`).join(' | ') || 'pagina niet aangemeld';
  }
  return out;
}

export function validSignature(raw, header) {
  const { secret } = metaApp();
  if (!secret || !header) return false;
  const want = Buffer.from(`sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`);
  const got = Buffer.from(header);
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function accountFor(brandKey) { return db.one('social_accounts', { brand: `eq.${brandKey}` }); }

// Antwoord plaatsen in hetzelfde kanaal.
export async function sendReply(acc, item, text) {
  const token = open(acc.page_token);
  if (item.channel === 'fb_dm' || item.channel === 'ig_dm') {
    return graph('/me/messages', { method: 'POST', token, body: { recipient: { id: item.author_id }, messaging_type: 'RESPONSE', message: { text } } });
  }
  if (item.channel === 'fb_comment') return graph(`/${item.external_id}/comments`, { method: 'POST', token, body: { message: text } });
  return graph(`/${item.external_id}/replies`, { method: 'POST', token, body: { message: text } });
}
