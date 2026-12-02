// Bericht van de klant: opslaan, doorzetten naar Telegram en (als de agent aan zet is) beantwoorden.
import { timingSafeEqual } from 'node:crypto';
import { brand } from '../lib/brands.js';
import { conv } from '../lib/db.js';
import { tg, controls, esc } from '../lib/telegram.js';
import { runAgent } from '../lib/agent.js';
import { mailHandoff } from '../lib/mail.js';
import { json, preflight, clean, publicMsg } from '../lib/http.js';

export const OPTIONS = preflight;
export const maxDuration = 60;

const MAX_MESSAGES = 80;

export async function authed(id, token) {
  if (!/^[0-9a-f-]{36}$/.test(String(id)) || typeof token !== 'string') return null;
  const c = await conv.get(id);
  if (!c) return null;
  const a = Buffer.from(c.token), bb = Buffer.from(token);
  return a.length === bb.length && timingSafeEqual(a, bb) ? c : null;
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const c = await authed(body.id, body.token);
  if (!c) return json(request, { error: 'session' }, 401);
  const b = brand(c.brand);
  const text = clean(body.text, 1500);
  if (!text) return json(request, { error: 'empty' }, 400);
  if (c.message_count >= MAX_MESSAGES) return json(request, { error: `This chat is full. Please email ${b.email}.` }, 429);

  const m = await conv.add(c.id, 'customer', text);
  await conv.patch(c.id, { message_count: c.message_count + 1, ...(c.status === 'resolved' ? { status: 'open' } : {}) });
  const t = tg(b);
  // Melding alleen als het gesprek bij het team ligt (doorgezet of overgenomen).
  await t.send(c.topic_id, `👤 <b>${esc(c.name)}:</b> ${esc(text)}`, null, { notify: c.mode === 'human' });

  const out = [publicMsg(m)];
  if (c.mode === 'human') return json(request, { messages: out, mode: 'human' });

  const history = await conv.messages(c.id);
  let reply;
  try {
    reply = await runAgent(b, c, history);
  } catch (e) {
    console.error(e);
    reply = { text: `Sorry, I'm having trouble right now. I've passed your question to the team; they'll reply here or by email to ${c.email}.`, cards: [], handoff: 'Agent storing' };
  }
  if (reply.text || reply.cards.length) {
    const a = await conv.add(c.id, 'agent', reply.text || '', reply.cards.length ? { cards: reply.cards } : {});
    out.push(publicMsg(a));
    const cardLine = reply.cards.length ? `\n🛍 Getoond: ${reply.cards.map((x) => esc(x.name)).join(', ')}` : '';
    await t.send(c.topic_id, `🤖 ${esc(reply.text)}${cardLine}`);
  }

  if (reply.handoff) {
    await conv.patch(c.id, { status: 'handoff', mode: 'human' });
    const s = await conv.add(c.id, 'system', 'The team has been notified and will reply here or by email.');
    out.push(publicMsg(s));
    await t.rename(c.topic_id, `🔴 ${c.name} · ${c.email}`);
    await t.send(c.topic_id, `🚨 <b>Doorgezet naar het team</b>\nReden: ${esc(reply.handoff)}\nTyp hier om de klant te antwoorden, of antwoord op de mail.`, controls(c.id), { notify: true });
    await mailHandoff(b, c, reply.handoff, await conv.messages(c.id)).catch((e) => console.error('mail', e));
  }
  return json(request, { messages: out, mode: reply.handoff ? 'human' : 'agent' });
}
