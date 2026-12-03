// Eenmalig na het invullen van de sleutels: /api/setup?key=SETUP_KEY (of de knop in Beheer).
import { runSetup } from '../lib/setup.js';

export async function GET(request) {
  const u = new URL(request.url);
  if (!process.env.SETUP_KEY || u.searchParams.get('key') !== process.env.SETUP_KEY) return new Response('no', { status: 403 });
  const report = await runSetup(`${u.protocol}//${u.host}`);
  return new Response(JSON.stringify(report, null, 2), { headers: { 'Content-Type': 'application/json' } });
}
