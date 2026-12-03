// Doorzetten naar het team. De klant ziet een timer van 15 minuten; reageert niemand binnen die tijd,
// dan krijgt de klant te horen dat het antwoord per e-mail komt. Naam en e-mail zijn daarvoor nodig:
// ontbreken ze, dan vraagt de widget er eerst om (handoff_pending) en volgt het doorzetten daarna.
import { conv } from './db.js';
import { tg, controls, esc } from './telegram.js';
import { mailHandoff, ticketCode } from './mail.js';
import { topicTitle } from './tickets.js';
import { summarize } from './insights.js';
import { emit } from './hooks.js';

export const REPLY_WINDOW_MS = 15 * 60e3;
export const hasContact = (c) => Boolean(c.name && c.email);
const display = (c) => c.name || 'Bezoeker';

// Heeft een teamlid na het doorzetten al iets gezegd?
export const answered = (c) => Boolean(c.handoff_at && c.last_team_at && new Date(c.last_team_at) >= new Date(c.handoff_at));

// Wat de widget over het doorzetten moet weten.
export function handoffState(c) {
  return {
    needContact: Boolean(c.handoff_pending) && !hasContact(c),
    deadline: c.handoff_deadline && !c.handoff_expired && !answered(c) && c.status === 'handoff' ? c.handoff_deadline : null,
  };
}

// Returns de systeemberichten die erbij kwamen.
export async function doHandoff(b, c, reason, category, extraTags) {
  const out = [];
  if (!hasContact(c)) {
    if (c.handoff_pending) return out; // formulier staat al klaar
    await conv.patch(c.id, { handoff_pending: { reason, category: category || 'other' } });
    c.handoff_pending = { reason, category };
    out.push(await conv.add(c.id, 'system', 'To pass this to the team, please leave your name and email.'));
    return out;
  }
  const now = Date.now();
  const transcript = await conv.messages(c.id);
  const summary = await summarize(display(c), transcript).catch(() => '');
  const tags = category === 'unknown_answer' ? [...new Set([...(extraTags || c.tags || []), 'unanswered'])] : extraTags;
  await conv.patch(c.id, {
    status: 'handoff', mode: 'human', handoff_at: new Date(now).toISOString(), handoff_deadline: new Date(now + REPLY_WINDOW_MS).toISOString(),
    handoff_expired: false, handoff_pending: null, handoff_reason: reason, handoff_category: category || 'other', summary, ...(tags ? { tags } : {}),
  });
  Object.assign(c, { status: 'handoff', mode: 'human', summary, handoff_at: new Date(now).toISOString(), handoff_deadline: new Date(now + REPLY_WINDOW_MS).toISOString(), handoff_pending: null });
  out.push(await conv.add(c.id, 'system', 'A team member has been notified and will reply here within 15 minutes.'));
  // Eén melding per doorgezette vraag, in een eigen onderwerp met het gesprek tot nu toe.
  const t = tg(b);
  if (!c.topic_id) {
    const topic = await t.createTopic(topicTitle(b, c, '🔴'));
    if (topic) { c.topic_id = topic; await conv.patch(c.id, { topic_id: topic }); }
  } else await t.rename(c.topic_id, topicTitle(b, c, '🔴'));
  const lines = transcript.filter((m) => m.content && m.role !== 'system').slice(-12)
    .map((m) => `${m.role === 'customer' ? '👤' : m.role === 'agent' ? '🤖' : '💬'} ${esc(m.content.slice(0, 300))}`).join('\n');
  const cart = c.cart && c.cart.items && c.cart.items.length ? `\n🛒 ${esc(c.cart.items.map((i) => `${i.qty}× ${i.name}${i.variant ? ` (${i.variant})` : ''}`).join(', '))}` : '';
  await t.send(c.topic_id, `🚨 <b>Nieuwe vraag voor het team</b> (${esc(ticketCode(b, c))}, ${esc(b.name)})\n${esc(c.name)} · ${esc(c.email)}\nReden: ${esc(reason)}${cart}${summary ? `\n\n<b>Samenvatting</b>\n${esc(summary)}` : ''}${lines ? `\n\n<b>Gesprek</b>\n${lines}` : ''}\n\n⏱ De klant wacht 15 minuten in de chat. Typ hier om te antwoorden; vervolgberichten van de klant zie je in het dashboard.`, controls(c.id), { notify: true });
  await mailHandoff(b, c, reason, await conv.messages(c.id)).catch((e) => console.error('mail', e));
  await emit(b.key, 'ticket.handoff', { ticket: ticketCode(b, c), name: c.name, email: c.email, reason, summary });
  return out;
}

// 15 minuten voorbij zonder antwoord van het team: klant hoort dat het per e-mail komt.
export async function checkExpiry(b, c) {
  if (c.status !== 'handoff' || c.handoff_expired || !c.handoff_deadline || answered(c)) return null;
  if (Date.now() < new Date(c.handoff_deadline).getTime()) return null;
  await conv.patch(c.id, { handoff_expired: true });
  c.handoff_expired = true;
  const m = await conv.add(c.id, 'system', `Sorry for the wait. We couldn't reply within 15 minutes, so we'll answer by email at ${c.email} as soon as possible.`);
  await tg(b).send(c.topic_id, `⏰ 15 minuten verstreken zonder antwoord. Beantwoord ${esc(ticketCode(b, c))} per mail aan ${esc(c.email)} (de mail met het gesprek staat in de inbox).`, controls(c.id), { notify: true });
  return m;
}

// Naam en/of e-mail vastleggen (uit het formulier in de widget, of doordat de klant ze in de chat noemde).
export async function setContact(b, c, { name, email }) {
  const patch = {};
  if (name && !c.name) patch.name = name;
  if (email && email !== c.email) patch.email = email;
  if (!Object.keys(patch).length) return false;
  await conv.patch(c.id, patch);
  Object.assign(c, patch);
  const t = tg(b);
  if (c.topic_id) await t.rename(c.topic_id, topicTitle(b, c, c.status === 'handoff' ? '🔴' : '🟢'));
  return true;
}
