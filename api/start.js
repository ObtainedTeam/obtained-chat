// Klant stuurt zijn eerste bericht (of start een nieuwe vraag): nieuw ticket aanmaken.
// Naam en e-mail vragen we pas als het nodig is (orderstatus of doorzetten naar het team).
import { brand } from '../lib/brands.js';
import { startTicket } from '../lib/tickets.js';
import { ticketCode } from '../lib/mail.js';
import { json, preflight, clean, publicMsg, cleanCart } from '../lib/http.js';
import { authed } from './message.js';

export const OPTIONS = preflight;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const b = brand(body.brand);
  if (!b) return json(request, { error: 'brand' }, 400);
  // "Nieuwe vraag" vanuit een bestaand ticket: naam en e-mail (als bekend) gaan mee.
  const prev = body.previous ? await authed(body.previous.id, body.previous.token) : null;
  const { c, token, msgs } = await startTicket(b, {
    name: prev ? prev.name : null, email: prev ? prev.email : null,
    page: clean(body.page, 300), cart: cleanCart(body.cart), previous: prev ? prev.id : null,
  });
  return json(request, { id: c.id, token, ticket: ticketCode(b, c), messages: msgs.map(publicMsg) });
}
