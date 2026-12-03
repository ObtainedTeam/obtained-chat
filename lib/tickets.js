// Tickets: elke vraag van een klant is een eigen ticket (FNS-1042 / BA-1042) met een eigen
// onderwerp in Telegram. Een afgehandeld of verlopen ticket wordt nooit hergebruikt: komt de
// klant terug, dan opent er automatisch een nieuw ticket met dezelfde naam en e-mail.
import { randomBytes } from 'node:crypto';
import { db, conv } from './db.js';
import { ticketCode } from './mail.js';
import { emit } from './hooks.js';
import { getSettings } from './settings.js';

export const IDLE_MS = 12 * 3600e3; // na 12 uur stilte begint een nieuwe vraag een nieuw ticket

export const topicTitle = (b, c, icon) => `${icon} ${ticketCode(b, c)} · ${c.name || 'Bezoeker'}`;

export function isClosed(c) {
  const last = new Date(c.updated_at || c.created_at).getTime();
  return c.status === 'resolved' || Date.now() - last > IDLE_MS;
}

export async function startTicket(b, { name, email, page, cart, previous = null, greet = true }) {
  const token = randomBytes(24).toString('hex');
  const c = await db.insert('conversations', { brand: b.key, name: name || null, email: email || null, token, page_url: page || null, previous_ticket: previous, cart: cart || null });
  const msgs = [];
  if (greet) {
    const first = name ? ` ${name.split(' ')[0]}` : '';
    msgs.push(await conv.add(c.id, 'agent', previous
      ? `Welcome back${first}! This is a new ticket (${ticketCode(b, c)}). I'm ${b.assistantName}, an AI. What can I help you with?`
      : await greeting(b)));
  }
  // Geen Telegram-onderwerp bij de start: dat komt pas als de vraag naar het team gaat (zie lib/handoff.js).
  await emit(b.key, 'ticket.created', { ticket: ticketCode(b, c), name, email, page: page || null });
  return { c, token, msgs };
}

// Welkomstbericht: eigen tekst uit de instellingen, altijd met de melding dat het een AI is.
export async function greeting(b) {
  const st = await getSettings(b.key).catch(() => ({}));
  const disclosure = `Just so you know: I'm ${b.assistantName}, an AI, not a person. If I can't help, I'll pass you to the team.`;
  if (st.welcome) return `Hi! ${st.welcome}\n\n${disclosure}`;
  return `Hi! I'm ${b.assistantName}. Just so you know: I'm an AI, not a person. I can help with your order status, our products, sizes and fit, and our shipping and returns. If I can't help, I'll pass you to the team.\n\nWhat can I do for you?`;
}
