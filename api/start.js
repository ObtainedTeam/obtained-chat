// Klant opent de chat en vult naam en e-mail in: gesprek aanmaken, onderwerp in Telegram openen.
import { randomBytes } from 'node:crypto';
import { brand } from '../lib/brands.js';
import { db, conv } from '../lib/db.js';
import { tg, controls, esc } from '../lib/telegram.js';
import { json, preflight, clean, validEmail, publicMsg } from '../lib/http.js';

export const OPTIONS = preflight;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const b = brand(body.brand);
  const name = clean(body.name, 80);
  const email = clean(body.email, 200).toLowerCase();
  if (!b) return json(request, { error: 'brand' }, 400);
  if (name.length < 1 || !validEmail(email)) return json(request, { error: 'Please enter your name and a valid email address.' }, 400);

  const token = randomBytes(24).toString('hex');
  const c = await db.insert('conversations', { brand: b.key, name, email, token, page_url: clean(body.page, 300) });
  const first = name.split(' ')[0];
  const greeting = `Hi ${first}! I'm ${b.assistantName}. Just so you know: I'm an AI, not a person. I can help with your order status, our products, sizes and fit, and our shipping and returns. If I can't help, I'll pass you to the team and they'll get back to you here or by email.\n\nWhat can I do for you?`;
  const g = await conv.add(c.id, 'agent', greeting);

  const t = tg(b);
  const topic = await t.createTopic(`🟢 ${name} · ${email}`);
  if (topic) {
    await conv.patch(c.id, { topic_id: topic });
    await t.send(topic, `🆕 <b>Nieuwe chat</b> op ${esc(b.name)}\n<b>${esc(name)}</b> · ${esc(email)}\nPagina: ${esc(c.page_url || '-')}\n\nTyp hier een bericht om het gesprek over te nemen.`, controls(c.id));
  }
  return json(request, { id: c.id, token, messages: [publicMsg(g)] });
}
