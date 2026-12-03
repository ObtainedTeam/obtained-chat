// Gmail (Google Workspace) per merk: koppelen via OAuth, mails ophalen en antwoorden in dezelfde draad.
// Client-ID en -secret staan in Vercel (FNS_/BA_GOOGLE_CLIENT_ID en _SECRET); het refresh-token
// staat versleuteld in mail_accounts en komt nooit terug naar de browser.
import { db } from './db.js';
import { seal, open } from './crypt.js';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.modify', 'openid', 'email'];
const G = 'https://gmail.googleapis.com/gmail/v1/users/me';

export const googleCreds = (b) => ({
  id: String(process.env[`${b.ticketPrefix}_GOOGLE_CLIENT_ID`] || '').trim(),
  secret: String(process.env[`${b.ticketPrefix}_GOOGLE_CLIENT_SECRET`] || '').trim(),
});

export function authUrl(b, redirect, state) {
  const p = new URLSearchParams({
    client_id: googleCreds(b).id, redirect_uri: redirect, response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent', login_hint: b.email, state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function exchangeCode(b, code, redirect) {
  const { id, secret } = googleCreds(b);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }),
  });
  const j = await r.json();
  if (!r.ok || !j.refresh_token) throw new Error(j.error_description || j.error || 'geen refresh token');
  const who = JSON.parse(Buffer.from(String(j.id_token).split('.')[1], 'base64url').toString());
  return { refresh: j.refresh_token, email: String(who.email || '').toLowerCase() };
}

const cache = {};
async function accessToken(b) {
  const hit = cache[b.key];
  if (hit && hit.until > Date.now()) return hit.token;
  const acc = await db.one('mail_accounts', { brand: `eq.${b.key}` });
  if (!acc) throw new Error('gmail niet gekoppeld');
  const { id, secret } = googleCreds(b);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: open(acc.refresh_token), grant_type: 'refresh_token' }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`google token: ${j.error_description || j.error}`);
  cache[b.key] = { token: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 };
  return j.access_token;
}

async function api(b, path, opts = {}) {
  const r = await fetch(`${G}${path}`, { ...opts, headers: { Authorization: `Bearer ${await accessToken(b)}`, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`gmail ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

export const saveAccount = (b, email, refresh) => fetch(`${process.env.SUPABASE_URL}/rest/v1/mail_accounts?on_conflict=brand`, {
  method: 'POST',
  headers: {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ...(process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` }),
    'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates',
  },
  body: JSON.stringify({ brand: b.key, email, refresh_token: seal(refresh), connected_at: new Date().toISOString() }),
});

// Ids van mails in de inbox (niet van onszelf), nieuwste eerst.
export async function listIds(b, q, max = 25) {
  const j = await api(b, `/messages?${new URLSearchParams({ q, maxResults: String(max) })}`);
  return (j.messages || []).map((m) => m.id);
}

const header = (m, name) => (m.payload.headers || []).find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
function textOf(part) {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) return Buffer.from(part.body.data, 'base64url').toString('utf8');
  for (const p of part.parts || []) { const t = textOf(p); if (t) return t; }
  if (part.mimeType === 'text/html' && part.body?.data) return Buffer.from(part.body.data, 'base64url').toString('utf8').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ');
  return '';
}
// Alleen het nieuwe deel van een antwoord (zonder geciteerde eerdere mails).
const stripQuoted = (t) => t.split(/\n(?:On .{5,120} wrote:|Op .{5,120} schreef.*:|-{2,} ?Original Message|From: .+\nSent: )/)[0].replace(/\n>.*$/gm, '').trim();

export async function getMessage(b, id) {
  const m = await api(b, `/messages/${id}?format=full`);
  const from = header(m, 'From');
  const em = (from.match(/<([^>]+)>/) || [null, from])[1].trim().toLowerCase();
  const auth = header(m, 'Authentication-Results');
  return {
    id: m.id, threadId: m.threadId, labels: m.labelIds || [],
    fromEmail: em, fromName: from.replace(/<[^>]+>/, '').replace(/"/g, '').trim() || em,
    to: header(m, 'To'), subject: header(m, 'Subject'), messageId: header(m, 'Message-ID'),
    listUnsubscribe: Boolean(header(m, 'List-Unsubscribe')), autoSubmitted: header(m, 'Auto-Submitted'), precedence: header(m, 'Precedence'),
    verified: /dkim=pass/i.test(auth) || /spf=pass/i.test(auth),
    date: new Date(Number(m.internalDate)).toISOString(),
    body: stripQuoted(textOf(m.payload)).slice(0, 8000),
  };
}

export async function getThread(b, threadId) {
  const t = await api(b, `/threads/${threadId}?format=full`);
  return t.messages.map((m) => ({
    from: header(m, 'From'), date: new Date(Number(m.internalDate)).toISOString(),
    sent: (m.labelIds || []).includes('SENT'), body: stripQuoted(textOf(m.payload)).slice(0, 3000),
  }));
}

const enc = (s) => (/[^\x20-\x7e]/.test(s) ? `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=` : s);
export async function sendReply(b, { to, toName, subject, text, threadId, inReplyTo, fromName }) {
  const subj = /^re:/i.test(subject || '') ? subject : `Re: ${subject || ''}`;
  const mime = [
    `From: ${enc(fromName || b.name)} <${b.email}>`, `To: ${toName ? `${enc(toName)} ` : ''}<${to}>`, `Subject: ${enc(subj)}`,
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`] : []),
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    Buffer.from(text).toString('base64'),
  ].join('\r\n');
  return api(b, '/messages/send', { method: 'POST', body: JSON.stringify({ raw: Buffer.from(mime).toString('base64url'), threadId }) });
}

// Labels in Gmail zodat jullie ook daar zien wat de agent deed.
const labelIds = {};
export async function label(b, id, name) {
  if (!labelIds[b.key]) {
    const all = (await api(b, '/labels')).labels || [];
    labelIds[b.key] = Object.fromEntries(all.map((l) => [l.name, l.id]));
  }
  if (!labelIds[b.key][name]) labelIds[b.key][name] = (await api(b, '/labels', { method: 'POST', body: JSON.stringify({ name, labelListVisibility: 'labelShow', messageListVisibility: 'show' }) })).id;
  return api(b, `/messages/${id}/modify`, { method: 'POST', body: JSON.stringify({ addLabelIds: [labelIds[b.key][name]] }) });
}

// Verstuurde mails aan klanten (voor het leren van de schrijfstijl).
export async function sentSamples(b, max = 60) {
  const ids = await listIds(b, 'in:sent -to:me newer_than:365d', max);
  const out = [];
  for (const id of ids) {
    const m = await api(b, `/messages/${id}?format=full`).catch(() => null);
    if (!m) continue;
    const body = stripQuoted(textOf(m.payload));
    if (body.length > 40) out.push({ to: header(m, 'To'), subject: header(m, 'Subject'), body: body.slice(0, 1500) });
  }
  return out;
}
