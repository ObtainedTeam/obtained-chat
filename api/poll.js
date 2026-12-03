// De widget vraagt elke paar seconden of er nieuwe berichten zijn (bijv. van Tom of Yannick).
import { conv } from '../lib/db.js';
import { brand } from '../lib/brands.js';
import { ticketCode } from '../lib/mail.js';
import { json, preflight, publicMsg } from '../lib/http.js';
import { checkExpiry, handoffState } from '../lib/handoff.js';
import { authed } from './message.js';

export const OPTIONS = preflight;

export async function GET(request) {
  const u = new URL(request.url);
  const c = await authed(u.searchParams.get('id'), u.searchParams.get('token'));
  if (!c) return json(request, { error: 'session' }, 401);
  const b = brand(c.brand);
  await checkExpiry(b, c);
  const after = Math.max(0, parseInt(u.searchParams.get('after') || '0', 10) || 0);
  const msgs = await conv.messages(c.id, after);
  return json(request, { messages: msgs.map(publicMsg), mode: c.mode, status: c.status, rated: Boolean(c.csat), ticket: ticketCode(b, c), now: new Date().toISOString(), ...handoffState(c) });
}
