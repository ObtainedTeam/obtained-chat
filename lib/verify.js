// Verificatie voor orderstatus: een 6-cijferige code naar het e-mailadres dat op de order staat.
// Zo kan iemand met een willekeurig ordernummer niets zien van andermans bestelling.
//  - De code komt nooit in de chat of bij de AI terecht; alleen een hash staat in de database.
//  - Code 15 minuten geldig, maximaal 5 pogingen per code, maximaal 3 codes per ticket per uur.
//  - Het antwoord is altijd hetzelfde, of het ordernummer nu bestaat of niet (geen nummers raden).
//  - Na verificatie blijft dit ticket 2 uur gekoppeld aan die ene order.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { db, conv } from './db.js';
import { findOrder, orderSummary, orderNumber } from './shopify.js';
import { mailCode } from './mail.js';

const CODE_TTL = 15 * 60e3, VERIFIED_TTL = 2 * 3600e3, MAX_ATTEMPTS = 5, MAX_CODES_PER_HOUR = 3;
const secret = () => process.env.VERIFY_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
const hash = (convId, order, code) => createHmac('sha256', secret()).update(`${convId}|${order}|${code}`).digest('hex');

const SENT = 'If this order number and email address belong together, a 6-digit code has just been sent to that email address. Ask the customer to type the code here. It is valid for 15 minutes. Tell them to check spam if it does not arrive.';

// Stap 1: klant geeft ordernummer en het e-mailadres van de order.
export async function requestOrder(b, c, rawNumber, email) {
  const num = orderNumber(rawNumber);
  if (!num) return { error: 'No valid order number. Ask for the number from the order confirmation email, e.g. #1042.' };

  // Al geverifieerd voor deze order in dit ticket: direct tonen.
  if (c.verified_order === num && c.verified_until && new Date(c.verified_until) > new Date()) {
    const o = await findOrder(b, num);
    return o ? { verified: true, ...orderSummary(o) } : { error: 'Order could not be loaded right now. Hand over to the team.' };
  }

  // Zonder mailkoppeling kan er geen code uit: meteen naar het team, zonder te laten merken of de order bestaat.
  if (!b.brevoKey()) return { error: 'Order lookup is not available right now. Hand over to the team.' };

  const since = new Date(Date.now() - 3600e3).toISOString();
  const recent = await db.select('verification_codes', { conversation_id: `eq.${c.id}`, created_at: `gte.${since}`, select: 'id' });
  if (recent.length >= MAX_CODES_PER_HOUR) return { error: 'Too many code requests in this chat. Hand over to the team so they can help by email.' };

  let o;
  try { o = await findOrder(b, num); } catch (e) { console.error('shopify', b.key, e.message); return { error: 'Order lookup is not available right now. Hand over to the team.' }; }

  // Bestaat de order niet, dan doen we alsof er een code is verstuurd (zodat nummers raden niets oplevert),
  // maar slaan een code op die nooit kan kloppen.
  const code = String(randomInt(0, 1e6)).padStart(6, '0');
  // Alleen als het opgegeven e-mailadres bij de order hoort; anders lijkt het voor de klant precies hetzelfde.
  const target = o && o.email && o.email.toLowerCase() === String(email || '').toLowerCase() ? o.email : null;
  await db.insert('verification_codes', {
    conversation_id: c.id, order_name: num,
    code_hash: target ? hash(c.id, num, code) : 'none',
    expires_at: new Date(Date.now() + CODE_TTL).toISOString(),
  });
  if (target) {
    const ok = await mailCode(b, target, num, code).catch(() => false);
    if (!ok) return { error: 'The verification email could not be sent right now. Hand over to the team.' };
  }
  return { codeSent: true, note: SENT };
}

// Stap 2: klant typt de code.
export async function verifyCode(b, c, rawCode) {
  const code = String(rawCode || '').replace(/\D/g, '');
  const [row] = await db.select('verification_codes', {
    conversation_id: `eq.${c.id}`, used: 'eq.false', expires_at: `gt.${new Date().toISOString()}`, order: 'id.desc', limit: '1',
  });
  if (!row) return { verified: false, note: 'No valid code is pending (expired or never requested). Offer to send a new code by asking for the order number again.' };
  if (row.attempts >= MAX_ATTEMPTS) return { verified: false, note: 'Too many wrong attempts. Offer to send a new code, or hand over to the team.' };

  const good = code.length === 6 && row.code_hash !== 'none' &&
    timingSafeEqual(Buffer.from(hash(c.id, row.order_name, code)), Buffer.from(row.code_hash));
  if (!good) {
    await db.update('verification_codes', { id: `eq.${row.id}` }, { attempts: row.attempts + 1 });
    return { verified: false, note: `Wrong code. ${MAX_ATTEMPTS - row.attempts - 1} attempts left.` };
  }
  await db.update('verification_codes', { id: `eq.${row.id}` }, { used: true });
  await conv.patch(c.id, { verified_order: row.order_name, verified_until: new Date(Date.now() + VERIFIED_TTL).toISOString() });
  await conv.add(c.id, 'system', `Order #${row.order_name} verified.`);
  const o = await findOrder(b, row.order_name);
  return o ? { verified: true, ...orderSummary(o) } : { verified: true, error: 'Order could not be loaded right now. Hand over to the team.' };
}
