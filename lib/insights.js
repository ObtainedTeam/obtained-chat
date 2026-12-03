// Kleine AI-taken naast het gesprek: onderwerp en sentiment bepalen, en een samenvatting voor het team.
const FAST = process.env.ANTHROPIC_FAST_MODEL || 'claude-haiku-5-5';
export const TOPICS = ['order-status', 'shipping', 'returns', 'refund', 'sizing', 'filling', 'product-info', 'pricing-deals', 'discount', 'complaint', 'damaged-item', 'payment', 'other'];

async function ask(system, user, max = 300, model = FAST) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: max, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!r.ok) return '';
  return (await r.json()).content?.map((x) => x.text || '').join('').trim() || '';
}
const parse = (t) => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; } };

// Onderwerp(en) en sentiment van een klantbericht.
export async function classify(text) {
  const out = parse(await ask(
    `Classify a customer service chat message for a webshop. Reply only JSON: {"tags": [1 or 2 of ${JSON.stringify(TOPICS)}], "sentiment": "positive"|"neutral"|"negative"}`,
    text.slice(0, 2000), 80));
  if (!out) return null;
  return { tags: (out.tags || []).filter((t) => TOPICS.includes(t)).slice(0, 2), sentiment: ['positive', 'neutral', 'negative'].includes(out.sentiment) ? out.sentiment : null };
}

// Samenvatting voor het team in het Nederlands, 2 tot 4 regels.
export async function summarize(name, transcript) {
  const convo = transcript.filter((m) => m.content).map((m) => `${m.role === 'customer' ? name : m.role === 'human' ? `Team (${m.author || ''})` : m.role === 'agent' ? 'AI' : 'Event'}: ${m.content}`).join('\n');
  return ask('Vat dit klantgesprek samen voor een medewerker, in het Nederlands, in maximaal 3 korte zinnen: wat wil de klant, wat is al gezegd of gedaan, wat moet de medewerker nu doen. Geen opsomming, geen aanhef.', convo.slice(-12000), 220);
}
