// De social-agent: beantwoordt DM's en reacties op de eigen Facebook-pagina en het eigen Instagram-account.
// Hij leest de toon, antwoordt zelf als hij het weet, laat ruis liggen, en zet wat hij niet weet stil
// en vastgezet in het Telegram-onderwerp "Mail en social". We reageren alleen op wat binnenkomt.
import { db, approvedKnowledge } from './db.js';
import { claude, parse } from './mailagent.js';
import { accountFor, sendReply } from './meta.js';
import { getSettings, saveSettings } from './settings.js';
import { tg, esc } from './telegram.js';
import { requestOrder, verifyCode } from './verify.js';
import { validEmail } from './http.js';
import { randomBytes } from 'node:crypto';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
export const CHANNELS = { ig_dm: 'Instagram DM', ig_comment: 'Instagram reactie', fb_dm: 'Facebook bericht', fb_comment: 'Facebook reactie' };

async function compose(b, item, history, learned) {
  const isPublic = item.channel.endsWith('_comment');
  const system = `You are ${b.name}'s social media team (${b.site}) answering a ${CHANNELS[item.channel]}. Read the tone of the person and match it: warm and light for compliments and curiosity, calm and empathetic for frustration. Write like a friendly human brand account, in the person's language, short (1 to 3 sentences for comments, up to 5 for DMs), no hashtags, at most one emoji and only if it fits.

Rules:
- Only state facts from the knowledge base below. Never invent prices, discounts, stock, delivery dates or medical claims.
${isPublic ? '- This is a PUBLIC comment: never ask for or mention order numbers, addresses or personal details. For order problems, returns or complaints, reply briefly and kindly and invite them to send a DM or email ' + b.email + '.\n' : '- This is a private message. For order questions (status, parcel, tracking) ask for the order number (from the order confirmation email, e.g. 1042; never write a # before numbers, Instagram turns it into a hashtag link) and the email address used for the order, then call lookup_order. A 6-digit code is then emailed to that address if it belongs to the order: ask them to type it here and call verify_order_code. Only share order details returned after verification. Never reveal or guess an email, name, address or phone number tied to an order, and never say whether an order number exists. Share the tracking link when available.\n'}- Never promise refunds, replacements or discounts.

Decide one action:
- "reply": you can answer well. Also for compliments (thank them) and simple product questions.
- "handoff": you do not know the answer, it needs the team (refund, damaged item, dispute, press or partnership), or the person is very upset. Still write a short holding reply in "reply" if it is a public comment (for example inviting them to DM), and a one-line question in Dutch for the team in "question".
- "ignore": spam, bots, tagging friends without a question, emoji-only, or nothing to answer.

Reply only JSON: {"action":"reply"|"handoff"|"ignore","reply":"text","question":"(handoff only)","category":"product"|"order"|"shipping"|"returns"|"complaint"|"compliment"|"other","sentiment":"positive"|"neutral"|"negative","reason":"one short Dutch line for the team"}

# Approved answers from the team
${learned.map((k) => `Q: ${k.question}\nA: ${k.answer}`).join('\n\n') || '(none)'}

# Advice guide
${b.advice}

# Knowledge base
${b.kb}`;
  const hist = history.map((h) => `${h.reply ? `PERSON: ${h.text}\nUS: ${h.reply}` : `PERSON: ${h.text}`}`).join('\n');
  const user = `${hist ? `Earlier in this conversation:\n${hist}\n\n` : ''}${item.author_name || 'Someone'} wrote:\n${item.text}`;
  const text = isPublic ? await claude(MODEL, system, user, 600) : await withOrderTools(b, item, system, user);
  return parse(text)
    || { action: 'handoff', question: 'De agent kon dit bericht niet verwerken.', reason: 'Fout bij het opstellen' };
}

// DM's: orderstatus opzoeken met dezelfde e-mailcode als in de websitechat.
const ORDER_TOOLS = [
  { name: 'lookup_order', description: 'Start an order lookup with the order number and the email address used for the order. A 6-digit code is emailed to that address if it matches; details come only after verify_order_code.', input_schema: { type: 'object', properties: { order_number: { type: 'string' }, email: { type: 'string' } }, required: ['order_number', 'email'] } },
  { name: 'verify_order_code', description: 'Check the 6-digit code the person received by email. On success returns order status, items and tracking.', input_schema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
];

// Elk DM-gesprek krijgt een (gesloten) ticket als anker voor de verificatiecodes.
async function anchorFor(b, item) {
  const page = `social:${item.channel}:${item.thread_id}`;
  const found = await db.one('conversations', { brand: `eq.${b.key}`, page_url: `eq.${page}` });
  return found || db.insert('conversations', { brand: b.key, page_url: page, status: 'resolved', token: randomBytes(24).toString('hex'), name: item.author_name || null });
}

async function withOrderTools(b, item, system, user) {
  const messages = [{ role: 'user', content: user }];
  let c = null;
  for (let turn = 0; turn < 4; turn++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system, tools: ORDER_TOOLS, messages }),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const out = await r.json();
    const uses = out.content.filter((x) => x.type === 'tool_use');
    if (out.stop_reason !== 'tool_use' || !uses.length) return out.content.map((x) => x.text || '').join('').trim();
    messages.push({ role: 'assistant', content: out.content });
    c = c || await anchorFor(b, item);
    const results = [];
    for (const u of uses) {
      let res;
      if (u.name === 'lookup_order') {
        const email = String(u.input.email || '').trim().toLowerCase();
        res = validEmail(email) ? await requestOrder(b, c, u.input.order_number, email).catch(() => ({ error: 'Order lookup failed. Hand over to the team.' })) : { error: 'Ask for the email address used for this order.' };
      } else if (u.name === 'verify_order_code') res = await verifyCode(b, c, u.input.code).catch(() => ({ error: 'Verification failed. Hand over to the team.' }));
      else res = { error: 'unknown tool' };
      if (res.verified) c = await db.one('conversations', { id: `eq.${c.id}` });
      results.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(res) });
    }
    messages.push({ role: 'user', content: results });
  }
  return '';
}

async function socialTopic(b) {
  const st = await getSettings(b.key);
  if (st.mail_topic) return st.mail_topic;
  const id = await tg(b).createTopic('📧 Mail en social');
  if (id) await saveSettings(b.key, { mail_topic: id }, 'systeem');
  return id;
}

export async function handleItem(b, item) {
  const existing = await db.one('social_items', { external_id: `eq.${item.external_id}` });
  if (existing) return existing;
  const row = await db.insert('social_items', { brand: b.key, ...item });
  if (!item.text || !item.text.trim()) { await db.update('social_items', { id: `eq.${row.id}` }, { status: 'ignored', reason: 'Geen tekst (bijv. alleen een foto of sticker)' }); return row; }
  const history = item.channel.endsWith('_dm')
    ? (await db.select('social_items', { brand: `eq.${b.key}`, thread_id: `eq.${item.thread_id}`, id: `neq.${row.id}`, order: 'received_at.desc', limit: '6' })).reverse()
    : [];
  const learned = await approvedKnowledge(b.key).catch(() => []);
  const c = await compose(b, item, history, learned);
  const acc = await accountFor(b.key);
  const st = await getSettings(b.key);
  const patch = { category: c.category || null, sentiment: c.sentiment || null, reason: c.reason || null, reply: c.reply || null };
  if (c.action === 'ignore') { await db.update('social_items', { id: `eq.${row.id}` }, { ...patch, status: 'ignored' }); return row; }
  const autoSend = st.social_autoreply !== false && acc && c.reply;
  // Bij doorzetten: een publieke reactie krijgt wel meteen een korte vriendelijke reactie (bijv. "stuur ons een DM").
  if (autoSend && (c.action === 'reply' || item.channel.endsWith('_comment'))) {
    try { await sendReply(acc, item, c.reply); Object.assign(patch, { replied_at: new Date().toISOString(), handled_by: 'agent' }); } catch (e) { console.error('meta reply', e.message); patch.reason = `${patch.reason || ''} (versturen mislukt: ${e.message})`.trim(); }
  }
  const status = c.action === 'handoff' ? 'handoff' : patch.replied_at ? 'replied' : 'draft';
  await db.update('social_items', { id: `eq.${row.id}` }, { ...patch, status });
  if (status === 'handoff') await postToTeam(b, { ...row, ...patch }, c.question);
  return row;
}

async function postToTeam(b, row, question) {
  const t = tg(b), topic = await socialTopic(b);
  const r = await t.send(topic, `💬 <b>${esc(CHANNELS[row.channel])}</b> · ${esc(row.author_name || '')}\n\n${esc((row.text || '').slice(0, 600))}${row.replied_at ? `\n\n<i>Al publiek gereageerd:</i> ${esc(row.reply || '')}` : ''}\n\n❓ <b>${esc(question || 'Vraag voor het team')}</b>\n\nAntwoord op dit bericht (swipe → reply), dan stuurt de agent het als antwoord.`, null, { quiet: true });
  const mid = r && r.ok ? r.result.message_id : null;
  if (mid) { await t.pin(mid); await db.update('social_items', { id: `eq.${row.id}` }, { tg_message_id: mid }); }
}

// Antwoord van het team (Telegram of dashboard) plaatsen.
export async function sendTeamReply(b, row, text, who, { polish = false } = {}) {
  let out = text;
  if (polish) out = await claude(MODEL, `Turn the team's answer into a short, warm ${CHANNELS[row.channel]} reply for ${b.name}, in the language the person wrote in. Keep every fact exactly; add nothing new. ${row.channel.endsWith('_comment') ? 'It is public: no personal details.' : ''}`, `They wrote:\n${row.text}\n\nTeam answer (may be Dutch):\n${text}`, 400);
  const acc = await accountFor(b.key);
  if (!acc) throw new Error('Meta niet gekoppeld');
  await sendReply(acc, row, out);
  await db.update('social_items', { id: `eq.${row.id}` }, { status: 'replied', reply: out, replied_at: new Date().toISOString(), handled_by: who });
  if (row.tg_message_id) await tg(b).unpin(row.tg_message_id);
  return out;
}
