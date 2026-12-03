// Bericht van de klant: opslaan, doorzetten naar Telegram en (als de agent aan zet is) beantwoorden.
import { timingSafeEqual } from 'node:crypto';
import { brand } from '../lib/brands.js';
import { conv } from '../lib/db.js';
import { runAgent } from '../lib/agent.js';
import { ticketCode } from '../lib/mail.js';
import { startTicket, isClosed } from '../lib/tickets.js';
import { json, preflight, clean, publicMsg, cleanCart } from '../lib/http.js';
import { getSettings } from '../lib/settings.js';
import { classify } from '../lib/insights.js';
import { doHandoff, checkExpiry, handoffState, hasContact } from '../lib/handoff.js';

export const OPTIONS = preflight;
export const maxDuration = 60;

const MAX_MESSAGES = 80;
// Zolang een teamlid de laatste 20 minuten iets in het gesprek zei, zwijgt de agent.
// Daarna (of als niemand reageerde op een doorgezette vraag) antwoordt de agent weer.
const TEAM_ACTIVE_MS = 20 * 60e3;

export async function authed(id, token) {
  if (!/^[0-9a-f-]{36}$/.test(String(id)) || typeof token !== 'string') return null;
  const c = await conv.get(id);
  if (!c) return null;
  const a = Buffer.from(c.token), bb = Buffer.from(token);
  return a.length === bb.length && timingSafeEqual(a, bb) ? c : null;
}

const teamActive = (c) => c.mode === 'human' && c.last_team_at && Date.now() - new Date(c.last_team_at).getTime() < TEAM_ACTIVE_MS;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  let c = await authed(body.id, body.token);
  if (!c) return json(request, { error: 'session' }, 401);
  const b = brand(c.brand);
  const text = clean(body.text, 1500);
  if (!text) return json(request, { error: 'empty' }, 400);

  const out = [];
  let session = null;
  // Afgehandeld of lang stil: deze vraag wordt een nieuw ticket.
  if (isClosed(c)) {
    const n = await startTicket(b, { name: c.name, email: c.email, page: c.page_url, cart: c.cart, previous: c.id, greet: false });
    const note = await conv.add(n.c.id, 'system', `New ticket ${ticketCode(b, n.c)} started.`);
    out.push(publicMsg(note));
    session = { id: n.c.id, token: n.token, ticket: ticketCode(b, n.c) };
    c = await conv.get(n.c.id);
  }
  if (c.message_count >= MAX_MESSAGES) return json(request, { error: `This chat is full. Please email ${b.email}.` }, 429);

  const expired = await checkExpiry(b, c);
  if (expired) out.push(publicMsg(expired));
  const m = await conv.add(c.id, 'customer', text);
  const cart = cleanCart(body.cart);
  await conv.patch(c.id, { message_count: c.message_count + 1, ...(cart ? { cart } : {}) });
  if (cart) c.cart = cart;
  out.push(publicMsg(m));

  if (teamActive(c)) return json(request, { messages: out, mode: 'human', session, ...handoffState(c) });

  const history = await conv.messages(c.id);
  const st = await getSettings(b.key);
  // Eerste klantvraag van dit ticket: onderwerp en sentiment bepalen, tegelijk met het antwoord (geen extra wachttijd).
  const firstQuestion = c.message_count === 0;
  const tagging = firstQuestion ? classify(text).catch(() => null) : Promise.resolve(null);
  let reply;
  try {
    reply = await runAgent(b, c, history);
  } catch (e) {
    console.error(e);
    reply = { text: "Sorry, I'm having trouble right now, so I'm passing your question to the team.", cards: [], handoff: c.status === 'handoff' ? null : 'Agent storing' };
  }
  if (reply.text || reply.cards.length) {
    const a = await conv.add(c.id, 'agent', reply.text || '', reply.cards.length ? { cards: reply.cards } : {});
    out.push(publicMsg(a));
  }
  // Systemmeldingen die de agent tijdens dit antwoord toevoegde (bijv. "Order geverifieerd").
  const after = await conv.messages(c.id, m.id);
  for (const x of after) if (x.role === 'system' && !out.some((o) => o.id === x.id)) out.push(publicMsg(x));
  out.sort((p, q) => p.id - q.id);

  const cls = await tagging;
  if (cls) await conv.patch(c.id, { tags: [...new Set([...(c.tags || []), ...cls.tags])], sentiment: cls.sentiment });
  // Regels: bepaalde trefwoorden (zoals refund) gaan altijd naar het team.
  const kw = (st.handoff_keywords || []).find((k) => k && text.toLowerCase().includes(String(k).toLowerCase()));
  if (!reply.handoff && kw && c.status !== 'handoff') { reply.handoff = `Trefwoord: ${kw}`; reply.handoffCategory = 'keyword'; }

  // Agent heeft intussen naam/e-mail gekregen terwijl het doorzetten daarop wachtte.
  const pending = !reply.handoff && c.handoff_pending && hasContact(c) ? c.handoff_pending : null;
  if (pending) { reply.handoff = pending.reason; reply.handoffCategory = pending.category; }
  if (reply.handoff && c.status !== 'handoff') {
    for (const x of await doHandoff(b, c, reply.handoff, reply.handoffCategory, cls ? cls.tags : undefined)) out.push(publicMsg(x));
  }
  return json(request, { messages: out, mode: c.mode, session, ...handoffState(c) });
}
