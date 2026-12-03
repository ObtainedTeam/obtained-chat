// Shopify-webhook "Order creation" per merk (/api/shopify?brand=bugaway). Koppelt een bestelling
// aan een chat met hetzelfde e-mailadres uit de laatste 30 dagen en meldt dat in Telegram.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { brand } from '../lib/brands.js';
import { db, conv } from '../lib/db.js';
import { tg, esc } from '../lib/telegram.js';

export async function POST(request) {
  const b = brand(new URL(request.url).searchParams.get('brand'));
  if (!b) return new Response('no', { status: 404 });
  const raw = await request.text();
  const want = createHmac('sha256', b.secret('shopWebhookSecret')).update(raw, 'utf8').digest();
  const got = Buffer.from(request.headers.get('x-shopify-hmac-sha256') || '', 'base64');
  if (!b.secret('shopWebhookSecret') || got.length !== want.length || !timingSafeEqual(got, want)) return new Response('no', { status: 401 });

  const o = JSON.parse(raw);
  const email = String(o.email || o.customer?.email || '').toLowerCase();
  if (!email) return new Response('ok');
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [c] = await db.select('conversations', { brand: `eq.${b.key}`, email: `eq.${email}`, created_at: `gte.${since}`, order: 'created_at.desc', limit: '1' });
  if (!c) return new Response('ok');
  const total = `${o.total_price} ${o.currency}`;
  await conv.patch(c.id, { purchased: true, order_name: o.name, order_total: total, purchase_amount: Number(o.total_price) || null, purchase_currency: o.currency || null });
  await conv.add(c.id, 'system', `Order ${o.name} placed (${total}).`);
  await tg(b).send(c.topic_id, `💰 <b>Gekocht!</b> ${esc(c.name)} bestelde ${esc(o.name)} voor ${esc(total)}.`);
  return new Response('ok');
}
