// Bericht van de klant: opslaan, doorzetten naar Telegram en (als de agent aan zet is) beantwoorden.
import { timingSafeEqual } from 'node:crypto';
import { brand } from '../lib/brands.js';
import { conv } from '../lib/db.js';
import { tg, controls, esc } from '../lib/telegram.js';
import { runAgent } from '../lib/agent.js';
import { mailHandoff, ticketCode } from '../lib/mail.js';
import { startTicket, isClosed, topicTitle } from '../lib/tickets.js';
import { json, preflight, clean, publicMsg } from '../lib/http.js';
import { getSettings, withinOfficeHours } from '../lib/settings.js';
import { classify, summarize } from '../lib/insights.js';
import { emit } from '../lib/hooks.js';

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
    const n = await startTicket(b, { name: c.name, email: c.email, page: c.page_url, previous: c.id, greet: false });
    const note = await conv.add(n.c.id, 'system', `New ticket ${ticketCode(b, n.c)} started.`);
    out.push(publicMsg(note));
    session = { id: n.c.id, token: n.token, ticket: ticketCode(b, n.c) };
    c = await conv.get(n.c.id);
  }
  if (c.message_count >= MAX_MESSAGES) return json(request, { error: `This chat is full. Please email ${b.email}.` }, 429);

  const m = await conv.add(c.id, 'customer', text);
  await conv.patch(c.id, { message_count: c.message_count + 1 });
  out.push(publicMsg(m));
  const t = tg(b);
  const withTeam = c.mode === 'human';
  // Melding alleen als het ticket bij het team ligt (doorgezet of overgenomen).
  await t.send(c.topic_id, `👤 <b>${esc(c.name)}:</b> ${esc(text)}`, null, { notify: withTeam });

  if (teamActive(c)) return json(request, { messages: out, mode: 'human', session });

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
    reply = { text: `Sorry, I'm having trouble right now. I've passed your question to the team; they'll reply here or by email to ${c.email}.`, cards: [], handoff: c.status === 'handoff' ? null : 'Agent storing' };
  }
  if (reply.text || reply.cards.length) {
    const a = await conv.add(c.id, 'agent', reply.text || '', reply.cards.length ? { cards: reply.cards } : {});
    out.push(publicMsg(a));
    const cardLine = reply.cards.length ? `\n🛍 Getoond: ${reply.cards.map((x) => esc(x.name)).join(', ')}` : '';
    await t.send(c.topic_id, `🤖 ${esc(reply.text)}${cardLine}`);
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

  if (reply.handoff && c.status !== 'handoff') {
    const open = withinOfficeHours(st.office_hours);
    const transcript = await conv.messages(c.id);
    const summary = await summarize(c.name, transcript).catch(() => '');
    const tags = reply.handoffCategory === 'unknown_answer' ? [...new Set([...(cls ? cls.tags : c.tags || []), 'unanswered'])] : undefined;
    await conv.patch(c.id, { status: 'handoff', mode: 'human', handoff_at: new Date().toISOString(), handoff_reason: reply.handoff, handoff_category: reply.handoffCategory || 'other', summary, ...(tags ? { tags } : {}) });
    c.summary = summary;
    const s = await conv.add(c.id, 'system', open ? 'The team has been notified and will reply here or by email.' : `Our team is offline right now. They'll reply by email to ${c.email} as soon as they're back.`);
    out.push(publicMsg(s));
    await t.rename(c.topic_id, topicTitle(b, c, '🔴'));
    await t.send(c.topic_id, `🚨 <b>Doorgezet naar het team</b> (${esc(ticketCode(b, c))})\nReden: ${esc(reply.handoff)}${summary ? `\n\n<b>Samenvatting</b>\n${esc(summary)}` : ''}\n\nTyp hier om de klant te antwoorden, of antwoord op de mail.`, controls(c.id), { notify: true });
    await mailHandoff(b, c, reply.handoff, await conv.messages(c.id)).catch((e) => console.error('mail', e));
    await emit(b.key, 'ticket.handoff', { ticket: ticketCode(b, c), name: c.name, email: c.email, reason: reply.handoff, summary });
  }
  return json(request, { messages: out, mode: reply.handoff ? 'human' : c.mode, session });
}
