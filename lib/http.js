import { BRANDS } from './brands.js';

// CORS: alleen de eigen sites van de merken mogen de chat-API aanroepen.
export function cors(request) {
  const origin = request.headers.get('origin') || '';
  const allowed = Object.values(BRANDS).flatMap((b) => b.origins);
  if (process.env.EXTRA_ORIGINS) allowed.push(...process.env.EXTRA_ORIGINS.split(',').map((s) => s.trim()));
  return allowed.includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : {};
}

export const json = (request, data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(request) } });

export const preflight = (request) => new Response(null, { status: 204, headers: cors(request) });

export const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
export const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e);

// Alleen de velden die de browser van de klant mag zien.
export const publicMsg = (m) => ({ id: m.id, role: m.role, author: m.role === 'human' ? m.author : null, content: m.content, cards: m.cards || null, at: m.created_at });

// Winkelwagen zoals de site die doorgeeft: [{ name, variant, qty, price }] plus totaal. Alles opgeschoond en begrensd.
export function cleanCart(cart) {
  if (!cart || typeof cart !== 'object' || !Array.isArray(cart.items)) return null;
  const items = cart.items.slice(0, 20).map((i) => ({
    name: clean(i && i.name, 120), variant: clean(i && i.variant, 80) || null,
    qty: Math.max(1, Math.min(99, parseInt(i && i.qty, 10) || 1)), price: clean(i && i.price, 30) || null,
  })).filter((i) => i.name);
  return { items, total: clean(cart.total, 30) || null, at: new Date().toISOString() };
}
