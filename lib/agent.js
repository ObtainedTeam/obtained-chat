// De AI-agent: Claude met de kennisbank van het merk en drie gereedschappen
// (order opzoeken met e-mailcode, productkaarten tonen, doorzetten naar het team).
import { requestOrder, verifyCode } from './verify.js';
import { approvedKnowledge } from './db.js';
import { getSettings, withinOfficeHours, officeHoursText } from './settings.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

const TOOLS = [
  {
    name: 'lookup_order',
    description: "Start an order status lookup. For security a 6-digit code is emailed to the address used for that order; the details are only released after verify_order_code succeeds. If this chat is already verified for that order, the details are returned directly. Ask for the order number first (in the order confirmation email, e.g. #1042).",
    input_schema: { type: 'object', properties: { order_number: { type: 'string' } }, required: ['order_number'] },
  },
  {
    name: 'verify_order_code',
    description: 'Check the 6-digit code the customer received by email. On success returns the order status, items and tracking.',
    input_schema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] },
  },
  {
    name: 'show_products',
    description: 'Show 1 to 3 product cards (photo, price, link, add-to-cart button) in the chat. Use it whenever you recommend or discuss specific products. For clothing or bedding pass the size and colour you recommend when known.',
    input_schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array', minItems: 1, maxItems: 3,
          items: { type: 'object', properties: { id: { type: 'string' }, size: { type: 'string' }, color: { type: 'string' } }, required: ['id'] },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'handoff_to_human',
    description: 'Pass the conversation to the team (Tom or Yannick). They get a notification and an email. Use it when the customer asks for a person; for returns, refunds, cancellations, address changes, damaged, missing or wrong items; complaints or frustration; anything you cannot answer from the knowledge base; or after two attempts that did not help.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Short reason in Dutch for the team, e.g. "Retour aangevraagd"' },
        category: { type: 'string', enum: ['customer_request', 'negative_sentiment', 'unknown_answer', 'returns_refunds', 'order_problem', 'other'], description: 'Why you hand over. Use unknown_answer when the knowledge base does not cover the question.' },
      },
      required: ['reason', 'category'],
    },
  },
];

function system(b, c, learned, st) {
  const catalog = b.catalog.map((p) => `- ${p.id}: ${p.name}${p.sizes ? ` | sizes: ${p.sizes.join(', ')}` : ''}${p.colors ? ` | colours: ${p.colors.join(', ')}` : ''}`).join('\n');
  const open = withinOfficeHours(st.office_hours);
  const extra = `# Tone of voice (set by the team)\n${st.tone}\n\n# Boundaries (set by the team, always follow)\n${st.boundaries}\n\n# Team availability\nThe team works ${officeHoursText(st.office_hours)}. Right now the team is ${open ? 'online' : 'offline'}.${open ? '' : ' After a handoff, say the team is offline right now and will reply by email to the customer as soon as they are back.'}`
    + (learned.length ? `\n\n# Approved answers from the team (use these, they are up to date)\n${learned.map((k) => `Q: ${k.question}\nA: ${k.answer}`).join('\n\n')}` : '');
  return [
    {
      type: 'text',
      text: `You are ${b.assistantName}, the AI customer service assistant on ${b.site}. You are an AI, not a human; if anyone asks, say so plainly. The customer was told this at the start of the chat.

# Rules
- Reply in the customer's language. Be warm, direct and brief: at most 3 short sentences per question (a chat bubble, not an email), plain text, no markdown headings, no tables. Use a short list only for steps or sizes. Answer only what was asked; offer more detail instead of giving it all. Do not add disclaimers.
- Only state facts from the knowledge base and tool results below. Never invent prices, discounts, stock, delivery dates, policies or health claims. If you do not know, say so and offer to pass the question to the team.
- Never ask for or accept card numbers, passwords or other payment details. If a customer pastes them, tell them not to and do not repeat them.
- Order questions: ask for the order number, then call lookup_order. A code is emailed to the address on that order; when the customer types a 6-digit code, call verify_order_code. Only share order details that verify_order_code (or lookup_order with verified: true) returns. Never reveal or guess an email address, name, address or phone number tied to an order, and never say whether an order number exists. Share the tracking link when available.
- When you recommend or discuss products, call show_products so the customer sees the product with photo and price. Use the product ids from the catalog.
- Hand over with handoff_to_human in the cases described in that tool. After a handoff tell the customer a team member will reply here or by email to ${c.email}. Never say you passed something on unless you call handoff_to_human in this same reply. If the chat events show the team was already notified about this issue, do not hand over again; say the team is on it.
- Lines like [Chat event: ...] and [Team member ...] are context about the chat, not something you said. Do not repeat them.
- You cannot see order numbers or order details without lookup_order; never imply you know them.
- Stay on topic (this shop and its products). Politely decline anything else.
- Mention the current offer when it is relevant to what they are looking at, without pushing.

# Customer
Name: ${c.name}
Email: ${c.email}
Page: ${c.page_url || 'unknown'}

# Product catalog (ids for show_products)
${catalog}

# Advice guide
${b.advice}

# Knowledge base
${b.kb}`,
      cache_control: { type: 'ephemeral' },
    },
    { type: 'text', text: extra },
  ];
}

const toCard = (b, item) => {
  const p = b.catalog.find((x) => x.id === item.id);
  if (!p) return null;
  return {
    id: p.id, type: p.type, name: p.name, short: p.short, image: p.image, url: p.url,
    price: p.price, compareAt: p.compareAt || null,
    size: p.sizes && p.sizes.includes(item.size) ? item.size : (p.sizes && p.sizes.length === 1 ? p.sizes[0] : null),
    color: p.colors && p.colors.includes(item.color) ? item.color : (p.colors && p.colors.length === 1 ? p.colors[0] : null),
    sizes: p.sizes || null, colors: p.colors || null,
  };
};

// history: [{role:'customer'|'agent'|'human', content}]
export async function runAgent(b, c, history, opts = {}) {
  const [learned, st] = await Promise.all([approvedKnowledge(b.key).catch(() => []), getSettings(b.key)]);
  const messages = [];
  for (const m of history) {
    if (!m.content) continue;
    // Systemmeldingen (doorgezet, teamlid erbij) gaan mee als context, zodat de agent weet wat er al gebeurd is.
    const role = m.role === 'customer' ? 'user' : 'assistant';
    const text = m.role === 'human' ? `[Team member ${m.author || ''}]: ${m.content}`
      : m.role === 'system' ? `[Chat event: ${m.content}]` : m.content;
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content += `\n\n${text}`;
    else messages.push({ role, content: text });
  }
  if (!messages.length || messages[0].role !== 'user') messages.unshift({ role: 'user', content: '(chat started)' });

  const cards = [];
  let handoff = null, handoffCategory = null;
  let text = '';
  for (let turn = 0; turn < 5; turn++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system: system(b, c, learned, st), tools: TOOLS, messages }),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}: ${await r.text()}`);
    const out = await r.json();
    text = out.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n').trim();
    const uses = out.content.filter((x) => x.type === 'tool_use');
    if (out.stop_reason !== 'tool_use' || !uses.length) break;
    messages.push({ role: 'assistant', content: out.content });
    const results = [];
    for (const u of uses) {
      let res;
      if (opts.test && (u.name === 'lookup_order' || u.name === 'verify_order_code')) res = { error: 'Test mode: order lookups are disabled. Say what you would do.' };
      else if (u.name === 'lookup_order') res = await requestOrder(b, c, u.input.order_number).catch(() => ({ error: 'Order lookup failed. Hand over to the team.' }));
      else if (u.name === 'verify_order_code') res = await verifyCode(b, c, u.input.code).catch(() => ({ error: 'Verification failed. Hand over to the team.' }));
      else if (u.name === 'show_products') {
        const shown = (u.input.items || []).map((i) => toCard(b, i)).filter(Boolean);
        cards.push(...shown);
        res = { shown: shown.map((s) => s.name) };
      } else if (u.name === 'handoff_to_human') {
        handoff = u.input.reason || 'Vraag voor het team';
        handoffCategory = u.input.category || 'other';
        res = { ok: true, note: 'The team has been notified.' };
      } else res = { error: 'unknown tool' };
      results.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(res) });
    }
    messages.push({ role: 'user', content: results });
  }
  return { text, cards: cards.slice(0, 3), handoff, handoffCategory };
}

// Na afhandeling: vat het gesprek samen tot een herbruikbaar vraag-en-antwoord, of niets.
export async function distill(b, transcript) {
  const convo = transcript.filter((m) => m.role !== 'system').map((m) => `${m.role === 'customer' ? 'Customer' : m.role === 'human' ? 'Team' : 'Agent'}: ${m.content}`).join('\n');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, max_tokens: 400,
      system: `You maintain the FAQ of ${b.name}. From a finished support chat, extract at most one general question and answer that would help future customers, in English, based only on what was said (especially by the team). No personal data, order numbers or names. If nothing is reusable or the answer is already obvious from a standard FAQ, reply with NONE. Otherwise reply as JSON: {"question": "...", "answer": "..."}`,
      messages: [{ role: 'user', content: convo.slice(-12000) }],
    }),
  });
  if (!r.ok) return null;
  const t = (await r.json()).content?.[0]?.text?.trim() || '';
  if (t.startsWith('NONE')) return null;
  try { const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); return j.question && j.answer ? j : null; } catch { return null; }
}
