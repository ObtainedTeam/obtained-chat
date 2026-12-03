// Klant vult naam en e-mail in (het formulier verschijnt pas als de vraag naar het team gaat).
import { brand } from '../lib/brands.js';
import { json, preflight, clean, validEmail, publicMsg } from '../lib/http.js';
import { doHandoff, setContact, handoffState } from '../lib/handoff.js';
import { authed } from './message.js';

export const OPTIONS = preflight;
export const maxDuration = 60;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const c = await authed(body.id, body.token);
  if (!c) return json(request, { error: 'session' }, 401);
  const b = brand(c.brand);
  const name = clean(body.name, 80), email = clean(body.email, 200).toLowerCase();
  if (!name || !validEmail(email)) return json(request, { error: 'Please enter your name and a valid email address.' }, 400);
  await setContact(b, c, { name, email });
  const out = [];
  const p = c.handoff_pending;
  if (p && c.status !== 'handoff') for (const x of await doHandoff(b, c, p.reason, p.category)) out.push(publicMsg(x));
  return json(request, { messages: out, mode: c.mode, ...handoffState(c) });
}
