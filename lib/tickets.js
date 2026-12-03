// Tickets: elke vraag van een klant is een eigen ticket (FNS-1042 / BA-1042) met een eigen
// onderwerp in Telegram. Een afgehandeld of verlopen ticket wordt nooit hergebruikt: komt de
// klant terug, dan opent er automatisch een nieuw ticket met dezelfde naam en e-mail.
import { randomBytes } from 'node:crypto';
import { db, conv } from './db.js';
import { tg, controls, esc } from './telegram.js';
import { ticketCode } from './mail.js';

export const IDLE_MS = 12 * 3600e3; // na 12 uur stilte begint een nieuwe vraag een nieuw ticket

export const topicTitle = (b, c, icon) => `${icon} ${ticketCode(b, c)} · ${c.name}`;

export function isClosed(c) {
  const last = new Date(c.updated_at || c.created_at).getTime();
  return c.status === 'resolved' || Date.now() - last > IDLE_MS;
}

export async function startTicket(b, { name, email, page, previous = null, greet = true }) {
  const token = randomBytes(24).toString('hex');
  const c = await db.insert('conversations', { brand: b.key, name, email, token, page_url: page || null, previous_ticket: previous });
  const msgs = [];
  if (greet) {
    const first = name.split(' ')[0];
    msgs.push(await conv.add(c.id, 'agent', previous
      ? `Welcome back, ${first}! This is a new ticket (${ticketCode(b, c)}). I'm ${b.assistantName}, an AI. What can I help you with?`
      : `Hi ${first}! I'm ${b.assistantName}. Just so you know: I'm an AI, not a person. I can help with your order status, our products, sizes and fit, and our shipping and returns. If I can't help, I'll pass you to the team and they'll get back to you here or by email.\n\nWhat can I do for you?`));
  }
  const t = tg(b);
  const topic = await t.createTopic(topicTitle(b, c, '🟢'));
  if (topic) {
    c.topic_id = topic;
    await conv.patch(c.id, { topic_id: topic });
    const prev = previous ? `\nEerder ticket van deze klant: ja` : '';
    await t.send(topic, `🆕 <b>Ticket ${esc(ticketCode(b, c))}</b> op ${esc(b.name)}\n<b>${esc(name)}</b> · ${esc(email)}\nPagina: ${esc(page || '-')}${prev}\n\nTyp hier een bericht om het gesprek over te nemen.`, controls(c.id));
  }
  return { c, token, msgs };
}
