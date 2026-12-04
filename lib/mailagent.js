// De mailagent: leest de info@-inbox van een merk, scheidt ruis van klantvragen, en
// beantwoordt korte vragen zelf (als dat aanstaat) of maakt een concept voor het team.
// Wat hij niet weet, komt stil en vastgezet in het Telegram-onderwerp "Mail en social".
import { db, approvedKnowledge } from './db.js';
import { listIds, getMessage, getThread, sendReply, label, sentSamples } from './gmail.js';
import { customerContext } from './shopify.js';
import { getSettings, saveSettings } from './settings.js';
import { tg, esc } from './telegram.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
const FAST = process.env.ANTHROPIC_FAST_MODEL || 'claude-haiku-5-5';
export const MAIL_CATEGORIES = ['order-status', 'shipping', 'returns', 'refund', 'product', 'sizing', 'complaint', 'damaged-item', 'payment', 'other'];
const SENSITIVE = ['returns', 'refund', 'complaint', 'damaged-item', 'payment'];

export async function claude(model, system, user, max) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: max, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  return (await r.json()).content.map((x) => x.text || '').join('').trim();
}
export const parse = (t) => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; } };

// Duidelijke ruis herkennen we zonder AI.
function obviousNoise(b, m) {
  const e = m.fromEmail;
  if (!e || e === b.email || e.endsWith(`@${b.email.split('@')[1]}`)) return true;
  if (/(no-?reply|mailer-daemon|postmaster|notifications?@|newsletter|marketing@|bounce)/i.test(e)) return true;
  if (/(shopify\.com|facebookmail\.com|google\.com|stripe\.com|paypal\.|klaviyo|mailchimp|meta\.com)$/i.test(e)) return true;
  if (m.autoSubmitted && m.autoSubmitted !== 'no') return true;
  if (/bulk|list/i.test(m.precedence)) return true;
  return false;
}

async function triage(b, m) {
  const out = parse(await claude(FAST,
    `You sort the inbox of ${b.name} (${b.site}), a webshop. Decide if this email is from a (potential) customer with a question or issue that needs a reply, or noise (sales pitches, SEO/marketing offers, partnership or influencer spam, suppliers, notifications, newsletters, spam, automated mail). Reply only JSON: {"kind":"customer"|"noise","category":one of ${JSON.stringify(MAIL_CATEGORIES)},"sentiment":"positive"|"neutral"|"negative","complexity":"simple"|"complex"}. simple = one clear question that a short factual answer solves.`,
    `From: ${m.fromName} <${m.fromEmail}>\nSubject: ${m.subject}\n\n${m.body.slice(0, 3000)}`, 120));
  if (!out) return { kind: 'customer', category: 'other', sentiment: 'neutral', complexity: 'complex' };
  return {
    kind: out.kind === 'noise' ? 'noise' : 'customer',
    category: MAIL_CATEGORIES.includes(out.category) ? out.category : 'other',
    sentiment: ['positive', 'neutral', 'negative'].includes(out.sentiment) ? out.sentiment : 'neutral',
    complexity: out.complexity === 'simple' ? 'simple' : 'complex',
  };
}

async function compose(b, m, thread, orders, style, learned) {
  const catalog = b.catalog.map((p) => `- ${p.name}: ${p.url}`).join('\n');
  const system = `You answer customer emails for ${b.name} (${b.site}) as the ${b.name} customer service team. Write like the team does (style guide below): warm, human, concise, in the customer's language, plain text email with a greeting and a short sign-off "${b.name} team". Read the tone of the customer and respond to it: calm and empathetic when they are upset, light when they are friendly.

Rules:
- Only state facts from the knowledge base, the order data and the thread. Never invent prices, dates, stock, policies or medical claims. If you are not sure, do not guess: choose "handoff".
- Never promise refunds, replacements, discounts or exceptions yourself; for those write a draft for the team to approve.
- Order data may only be used if it is provided below (the sender's address was verified).
- Do not mention that you are an AI unless asked; the team reviews and sends drafts.

Decide one action:
- "reply": you can fully answer with confidence.
- "draft": a reply is needed but the team should check it first (returns, refunds, complaints, disputes, long threads, anything involving money or exceptions). Still write the best proposed email, based on how the team handled similar cases.
- "handoff": you do not know the answer or need information only the team has. Write a one-line question in Dutch for the team in "question".
- "noise": it is not a customer question after all (sales pitch, partnership, SEO, spam, supplier, wrong address). No reply needed.

Reply only JSON: {"action":"reply"|"draft"|"handoff"|"noise","reply":"the email text","question":"(handoff only)","reason":"one short Dutch line for the team about what you did"}

# Style guide and example replies from the team
${style || '(no style guide yet: write warm, short, personal emails)'}

# Approved answers from the team
${learned.map((k) => `Q: ${k.question}\nA: ${k.answer}`).join('\n\n') || '(none)'}

# Product links
${catalog}

# Advice guide
${b.advice}

# Knowledge base
${b.kb}`;
  const hist = thread.slice(-8).map((t) => `--- ${t.sent ? 'TEAM' : 'CUSTOMER'} (${t.date}) ---\n${t.body}`).join('\n\n');
  const user = `Customer: ${m.fromName} <${m.fromEmail}>\nSubject: ${m.subject}\n\nOrder data: ${orders ? JSON.stringify(orders).slice(0, 4000) : 'not available (sender not verified or no orders found); ask for the order number if needed'}\n\nThread so far (oldest first):\n${hist}\n\nLatest email:\n${m.body}`;
  return parse(await claude(MODEL, system, user, 1200)) || { action: 'handoff', question: 'De agent kon deze mail niet verwerken.', reason: 'Fout bij het opstellen' };
}

// Het Telegram-onderwerp "Mail en social" (eenmalig aangemaakt, id in de instellingen).
async function mailTopic(b) {
  const st = await getSettings(b.key);
  if (st.mail_topic) return st.mail_topic;
  const id = await tg(b).createTopic('📧 Mail en social');
  if (id) await saveSettings(b.key, { mail_topic: id }, 'systeem');
  return id;
}

export async function postToTeam(b, row, question) {
  const t = tg(b), topic = await mailTopic(b);
  const r = await t.send(topic, `📧 <b>${esc(row.from_name || row.from_email)}</b> · ${esc(row.subject || '')}\n\n${esc((row.body || '').slice(0, 700))}\n\n❓ <b>${esc(question || 'Vraag voor het team')}</b>\n\nAntwoord op dit bericht (swipe → reply), dan maakt de agent er een nette mail van en verstuurt hem.`, null, { quiet: true });
  const mid = r && r.ok ? r.result.message_id : null;
  if (mid) { await t.pin(mid); await db.update('emails', { id: `eq.${row.id}` }, { tg_message_id: mid }); }
}

export async function unpinFor(b, row) {
  if (row.tg_message_id) await tg(b).unpin(row.tg_message_id);
}

// Eén ronde: nieuwe mails ophalen en verwerken. Hooguit `max` per keer (de rest volgende ronde).
export async function processInbox(b, max = 25) {
  // Schrijfstijl nog niet geleerd (bijv. omdat het koppelen net misging): eerst dat.
  const acc0 = await db.one('mail_accounts', { brand: `eq.${b.key}` });
  if (acc0 && !acc0.style) await learnStyle(b).catch((e) => console.error('style', b.key, e.message));
  const ids = await listIds(b, `in:inbox -from:${b.email} newer_than:3d`, 30);
  const known = new Set(ids.length ? (await db.select('emails', { gmail_id: `in.(${ids.join(',')})`, select: 'gmail_id' })).map((r) => r.gmail_id) : []);
  const todo = ids.filter((id) => !known.has(id)).slice(0, max);
  const st = await getSettings(b.key);
  const acc = await db.one('mail_accounts', { brand: `eq.${b.key}` });
  const learned = await approvedKnowledge(b.key).catch(() => []);
  const done = [];
  for (const id of todo) {
    const m = await getMessage(b, id);
    const base = { brand: b.key, gmail_id: m.id, thread_id: m.threadId, message_id_header: m.messageId, from_email: m.fromEmail, from_name: m.fromName, subject: m.subject, body: m.body, received_at: m.date, verified_sender: m.verified };
    if (obviousNoise(b, m)) { await db.insert('emails', { ...base, kind: 'noise', status: 'noise' }); await label(b, id, 'Agent/Ruis').catch(() => {}); done.push('ruis'); continue; }
    const tri = await triage(b, m);
    if (tri.kind === 'noise') { await db.insert('emails', { ...base, kind: 'noise', status: 'noise', category: tri.category }); await label(b, id, 'Agent/Ruis').catch(() => {}); done.push('ruis'); continue; }

    const thread = await getThread(b, m.threadId).catch(() => []);
    let orders = null;
    if (m.verified) { try { const cx = await customerContext(b, m.fromEmail); orders = cx.orders.slice(0, 3).map(({ url, refundUrl, returnUrl, ...o }) => o); } catch { orders = null; } }
    const c = await compose(b, m, thread, orders, acc && acc.style, learned);
    if (c.action === 'noise') { await db.insert('emails', { ...base, ...tri, kind: 'noise', status: 'noise', reason: c.reason || null }); await label(b, id, 'Agent/Ruis').catch(() => {}); done.push('ruis'); continue; }
    const longThread = thread.length > 2;
    const canSend = st.mail_autoreply && c.action === 'reply' && tri.complexity === 'simple' && !longThread && !SENSITIVE.includes(tri.category) && tri.sentiment !== 'negative' && c.reply;
    const status = canSend ? 'sent' : c.action === 'handoff' ? 'handoff' : 'draft';
    const row = await db.insert('emails', { ...base, ...tri, status, draft: c.reply || null, reason: c.reason || null, ...(canSend ? { sent_at: new Date().toISOString(), handled_by: 'agent' } : {}) });
    if (canSend) {
      await sendReply(b, { to: m.fromEmail, toName: m.fromName, subject: m.subject, text: c.reply, threadId: m.threadId, inReplyTo: m.messageId });
      await label(b, id, 'Agent/Beantwoord').catch(() => {});
    } else {
      await label(b, id, status === 'handoff' ? 'Agent/Team' : 'Agent/Concept').catch(() => {});
      if (status === 'handoff') await postToTeam(b, row, c.question);
    }
    done.push(status);
  }
  // Vastgezette Telegram-berichten van mails die intussen zijn afgehandeld weer losmaken.
  for (const r of await db.select('emails', { brand: `eq.${b.key}`, tg_message_id: 'not.is.null', status: 'neq.handoff', select: 'id,tg_message_id' })) {
    await tg(b).unpin(r.tg_message_id); await db.update('emails', { id: `eq.${r.id}` }, { tg_message_id: null });
  }
  await db.update('mail_accounts', { brand: `eq.${b.key}` }, { last_check: new Date().toISOString() });
  return { new: done.length, done };
}

// Antwoord van het team (uit Telegram of het dashboard) omzetten in een nette mail en versturen.
export async function sendTeamAnswer(b, row, answer, who, { polish = true } = {}) {
  let text = answer;
  if (polish) {
    const acc = await db.one('mail_accounts', { brand: `eq.${b.key}` });
    text = await claude(MODEL, `Turn the team's answer into a short, warm customer email for ${b.name}, in the customer's language, plain text, greeting and sign-off "${b.name} team". Keep every fact and promise exactly as the team wrote it; add nothing new.\n\nStyle guide:\n${(acc && acc.style) || ''}`,
      `Customer email from ${row.from_name}:\n${row.body}\n\nTeam answer (may be in Dutch):\n${answer}`, 800);
  }
  await sendReply(b, { to: row.from_email, toName: row.from_name, subject: row.subject, text, threadId: row.thread_id, inReplyTo: row.message_id_header });
  await db.update('emails', { id: `eq.${row.id}` }, { status: 'sent', draft: text, sent_at: new Date().toISOString(), handled_by: who });
  await label(b, row.gmail_id, 'Agent/Beantwoord').catch(() => {});
  await unpinFor(b, row);
  return text;
}

// Schrijfstijl leren uit verstuurde mails (eenmalig na het koppelen, of opnieuw via het dashboard).
export async function learnStyle(b) {
  const samples = await sentSamples(b, 60);
  if (!samples.length) return null;
  const style = await claude(MODEL, `You study how the ${b.name} team writes to customers. From their sent emails, write a compact style guide (tone, greeting, sign-off, typical length, how they handle returns, refunds, delays, complaints and product questions), followed by 6 to 10 short anonymised example replies for common situations. Remove all names, email addresses, order numbers and personal data. English, max 900 words.`,
    samples.map((s, i) => `#${i + 1} Subject: ${s.subject}\n${s.body}`).join('\n\n').slice(0, 60000), 2500);
  await db.update('mail_accounts', { brand: `eq.${b.key}` }, { style });
  return style;
}
