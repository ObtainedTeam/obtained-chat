// Klant opent de chat (of start een nieuwe vraag): nieuw ticket aanmaken.
import { brand } from '../lib/brands.js';
import { startTicket } from '../lib/tickets.js';
import { ticketCode } from '../lib/mail.js';
import { json, preflight, clean, validEmail, publicMsg } from '../lib/http.js';
import { authed } from './message.js';

export const OPTIONS = preflight;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const b = brand(body.brand);
  if (!b) return json(request, { error: 'brand' }, 400);
  // "Nieuwe vraag" vanuit een bestaand ticket: naam en e-mail komen van het vorige ticket.
  const prev = body.previous ? await authed(body.previous.id, body.previous.token) : null;
  const name = prev ? prev.name : clean(body.name, 80);
  const email = prev ? prev.email : clean(body.email, 200).toLowerCase();
  if (name.length < 1 || !validEmail(email)) return json(request, { error: 'Please enter your name and a valid email address.' }, 400);

  const { c, token, msgs } = await startTicket(b, { name, email, page: clean(body.page, 300), previous: prev ? prev.id : null });
  return json(request, { id: c.id, token, ticket: ticketCode(b, c), messages: msgs.map(publicMsg) });
}
