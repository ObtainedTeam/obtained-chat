// Versleuteling voor opgeslagen tokens (bijv. de Gmail-koppeling), met een sleutel uit de omgeving.
import { createCipheriv, createDecipheriv, createHash, randomBytes, createHmac } from 'node:crypto';
const key = () => createHash('sha256').update(String(process.env.VERIFY_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY)).digest();
export function seal(text) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((x) => x.toString('base64url')).join('.');
}
export function open(sealed) {
  const [iv, tag, enc] = String(sealed).split('.').map((x) => Buffer.from(x, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', key(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
// Ondertekende, kortlevende waarde (bijv. de OAuth-state), zodat niemand anders een koppeling kan starten.
export const sign = (v) => `${v}.${createHmac('sha256', key()).update(v).digest('base64url')}`;
export function unsign(s) {
  const i = String(s).lastIndexOf('.'); if (i < 0) return null;
  const v = s.slice(0, i);
  return sign(v) === s ? v : null;
}
