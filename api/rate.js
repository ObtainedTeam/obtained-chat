// Klanttevredenheid: na afhandeling geeft de klant 1 tot 5 sterren (en optioneel een opmerking).
import { conv } from '../lib/db.js';
import { brand } from '../lib/brands.js';
import { tg, esc } from '../lib/telegram.js';
import { json, preflight, clean } from '../lib/http.js';
import { emit } from '../lib/hooks.js';
import { authed } from './message.js';

export const OPTIONS = preflight;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const c = await authed(body.id, body.token);
  if (!c) return json(request, { error: 'session' }, 401);
  const score = parseInt(body.score, 10);
  if (!(score >= 1 && score <= 5)) return json(request, { error: 'score' }, 400);
  const comment = clean(body.comment, 500) || null;
  await conv.patch(c.id, { csat: score, csat_comment: comment });
  const b = brand(c.brand);
  await tg(b).send(c.topic_id, `${'★'.repeat(score)}${'☆'.repeat(5 - score)} Beoordeling van ${esc(c.name)}${comment ? `: ${esc(comment)}` : ''}`);
  await emit(b.key, 'ticket.rated', { email: c.email, score, comment });
  return json(request, { ok: true });
}
