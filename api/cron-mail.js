// Elke 5 minuten (Vercel Cron): nieuwe mail ophalen en verwerken voor elk merk met een gekoppelde inbox.
import { BRANDS, brand } from '../lib/brands.js';
import { db } from '../lib/db.js';
import { processInbox } from '../lib/mailagent.js';

export const maxDuration = 300;

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  const ok = secret ? request.headers.get('authorization') === `Bearer ${secret}` : /vercel-cron/i.test(request.headers.get('user-agent') || '');
  if (!ok) return new Response('no', { status: 403 });
  const accounts = await db.select('mail_accounts', { select: 'brand' });
  const report = {};
  for (const { brand: key } of accounts) {
    if (!(key in BRANDS)) continue;
    try { report[key] = await processInbox(brand(key)); } catch (e) { console.error('mail', key, e.message); report[key] = { error: e.message }; }
  }
  return new Response(JSON.stringify(report), { headers: { 'Content-Type': 'application/json' } });
}
