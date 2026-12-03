// Teamacties, gedeeld door Telegram en het dashboard, zodat beide altijd hetzelfde doen en loggen.
import { brand } from './brands.js';
import { db, conv } from './db.js';
import { tg, controls, esc } from './telegram.js';
import { distill } from './agent.js';

import { topicTitle } from './tickets.js';
import { emit } from './hooks.js';
import { ticketCode } from './mail.js';

const title = (icon, c) => topicTitle(brand(c.brand), c, icon);

// Teamlid stuurt een bericht naar de klant. via = 'telegram' | 'dashboard'.
export async function teamReply(c, author, text, via) {
  const b = brand(c.brand);
  const first = c.mode !== 'human' || c.handled_by !== author;
  const m = await conv.add(c.id, 'human', text, { author });
  const now = new Date().toISOString();
  await conv.patch(c.id, { mode: 'human', handled_by: author, last_team_at: now, ...(c.first_team_at ? {} : { first_team_at: now }), ...(c.assigned_to ? {} : { assigned_to: author }), status: c.status === 'resolved' ? 'open' : c.status });
  if (first) {
    await conv.add(c.id, 'system', `${author} from the ${b.name} team joined the chat.`);
    await tg(b).rename(c.topic_id, title('🟡', c));
  }
  if (via === 'dashboard') await tg(b).send(c.topic_id, `💬 <b>${esc(author)}</b> (dashboard): ${esc(text)}`);
  return m;
}

export async function takeOver(c, author) {
  const b = brand(c.brand);
  await conv.patch(c.id, { mode: 'human', handled_by: author, last_team_at: new Date().toISOString(), ...(c.assigned_to ? {} : { assigned_to: author }) });
  await conv.add(c.id, 'system', `${author} from the ${b.name} team joined the chat.`);
  await tg(b).rename(c.topic_id, title('🟡', c));
  await tg(b).send(c.topic_id, `🙋 <b>${esc(author)}</b> heeft het gesprek overgenomen. De agent zwijgt nu.`);
}

export async function backToAgent(c, author) {
  const b = brand(c.brand);
  await conv.patch(c.id, { mode: 'agent', status: 'open' });
  await conv.add(c.id, 'system', `You're chatting with the AI assistant again.`);
  await tg(b).rename(c.topic_id, title('🟢', c));
  await tg(b).send(c.topic_id, `🤖 <b>${esc(author)}</b> heeft het gesprek teruggegeven aan de agent.`);
}

export async function resolve(c, author) {
  const b = brand(c.brand);
  await conv.patch(c.id, { status: 'resolved', resolved_by: author, mode: 'agent', resolved_at: new Date().toISOString() });
  await emit(b.key, 'ticket.resolved', { ticket: ticketCode(b, c), email: c.email, by: author });
  await conv.add(c.id, 'system', 'This ticket has been closed. A new message starts a new ticket.');
  await tg(b).rename(c.topic_id, title(c.purchased ? '💰' : '✅', c));
  await tg(b).send(c.topic_id, `✅ Afgehandeld door <b>${esc(author)}</b>.`);
  // Leerlus: stel een herbruikbaar vraag-en-antwoord voor ter goedkeuring.
  const k = await distill(b, await conv.messages(c.id)).catch(() => null);
  if (k) {
    const row = await db.insert('knowledge', { brand: b.key, question: k.question, answer: k.answer, source_conversation: c.id });
    await tg(b).send(c.topic_id, `🧠 <b>Voorstel voor de kennisbank</b>\nV: ${esc(k.question)}\nA: ${esc(k.answer)}`, [[
      { text: '👍 Opnemen', callback_data: `kbok:${row.id}` },
      { text: '👎 Negeren', callback_data: `kbno:${row.id}` },
    ]]);
  }
}

export async function decideKnowledge(id, ok, author) {
  const rows = await db.update('knowledge', { id: `eq.${id}`, status: 'eq.pending' }, { status: ok ? 'approved' : 'rejected', decided_by: author });
  return rows && rows[0];
}

export { controls };

// Ticket toewijzen aan een teamlid (of loskoppelen met null).
export async function assign(c, to, by) {
  const b = brand(c.brand);
  await conv.patch(c.id, { assigned_to: to || null });
  if (to) await tg(b).send(c.topic_id, `👤 Toegewezen aan <b>${esc(to)}</b> door ${esc(by)}.`);
}
