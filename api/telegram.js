// Telegram-webhook (één per merk: /api/telegram?brand=flipnsleep). Telegram stuurt het
// geheim mee in X-Telegram-Bot-Api-Secret-Token; zonder het juiste geheim doen we niets.
import { brand } from '../lib/brands.js';
import { db, conv } from '../lib/db.js';
import { sendTeamAnswer } from '../lib/mailagent.js';
import { sendTeamReply } from '../lib/socialagent.js';
import { tg, controls } from '../lib/telegram.js';
import { teamReply, takeOver, backToAgent, resolve, decideKnowledge } from '../lib/actions.js';

const nameOf = (u) => [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.username || 'Team';
const ok = () => new Response('ok');

export async function POST(request) {
  const b = brand(new URL(request.url).searchParams.get('brand'));
  if (!b || request.headers.get('x-telegram-bot-api-secret-token') !== process.env.TELEGRAM_WEBHOOK_SECRET) return new Response('no', { status: 403 });
  const u = await request.json().catch(() => ({}));
  // Altijd 200 teruggeven: bij een fout blijft Telegram anders hetzelfde bericht opnieuw sturen
  // en komen alle volgende knoppen en antwoorden er niet meer door.
  try { await handle(b, u); } catch (e) { console.error('telegram webhook', e); }
  return ok();
}

async function handle(b, u) {
  const t = tg(b);

  // Hulpcommando om het groeps-ID te vinden bij het instellen.
  const msg = u.message;
  if (msg?.text === '/id' || msg?.text?.startsWith('/id@')) {
    const token = b.secret('telegramToken');
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: msg.chat.id, message_thread_id: msg.message_thread_id, text: `Groeps-ID: ${msg.chat.id}` }),
    });
    return;
  }
  if (String(msg?.chat?.id ?? u.callback_query?.message?.chat?.id) !== b.secret('telegramChat')) return;

  if (u.callback_query) {
    const q = u.callback_query;
    const [act, id] = String(q.data || '').split(':');
    const who = nameOf(q.from);
    if (act === 'kbok' || act === 'kbno') {
      const k = await decideKnowledge(id, act === 'kbok', who);
      await t.answerCallback(q.id, k ? (act === 'kbok' ? 'Opgenomen in de kennisbank' : 'Genegeerd') : 'Al beslist');
      return;
    }
    if (act === 'noop') { await t.answerCallback(q.id, ''); return; }
    const c = await conv.get(id);
    if (!c) { await t.answerCallback(q.id, 'Gesprek niet gevonden'); return; }
    // Eerst de knop bevestigen (anders blijft hij draaien), daarna het werk; de status komt in de knoppen.
    const label = { take: `🙋 Overgenomen door ${who}`, agent: `🤖 Terug naar de agent (${who})`, done: `✅ Afgehandeld door ${who}` }[act];
    if (!label) { await t.answerCallback(q.id, ''); return; }
    await t.answerCallback(q.id, label);
    if (act === 'take') await takeOver(c, who);
    if (act === 'agent') await backToAgent(c, who);
    if (act === 'done') await resolve(c, who);
    if (q.message) await t.setButtons(q.message.message_id, controls(c.id, label));
    return;
  }

  // Antwoord (reply) op een mailvraag in "Mail en social": de agent maakt er een mail van en verstuurt hem.
  const replied = msg?.reply_to_message?.message_id;
  if (msg && !msg.from?.is_bot && replied && msg.text && !msg.text.startsWith('/')) {
    const srow = await db.one('social_items', { brand: `eq.${b.key}`, tg_message_id: `eq.${replied}` });
    if (srow) {
      if (srow.status === 'replied' && srow.handled_by !== 'agent') { await t.react(msg.message_id, '👌'); return; }
      try { await sendTeamReply(b, srow, msg.text.slice(0, 2000), nameOf(msg.from), { polish: true }); await t.react(msg.message_id, '👍'); }
      catch (e) { console.error('social reply', e.message); await t.react(msg.message_id, '🤔'); }
      return;
    }
    const row = await db.one('emails', { brand: `eq.${b.key}`, tg_message_id: `eq.${replied}` });
    if (row) {
      if (row.status === 'sent') { await t.react(msg.message_id, '👌'); return; }
      await sendTeamAnswer(b, row, msg.text.slice(0, 3000), nameOf(msg.from));
      await t.react(msg.message_id, '👍');
      return;
    }
  }

  // Gewoon bericht in een onderwerp = antwoord aan de klant.
  if (msg && !msg.from?.is_bot && msg.message_thread_id && msg.text && !msg.text.startsWith('/')) {
    const c = await conv.byTopic(b.key, msg.message_thread_id);
    if (!c) { await t.react(msg.message_id, '🤔'); return; }
    await teamReply(c, nameOf(msg.from), msg.text.slice(0, 2000), 'telegram');
    await t.react(msg.message_id, '👍'); // stil teken dat het in de chat van de klant staat
  }
}
