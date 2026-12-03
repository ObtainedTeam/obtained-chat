// Eenmalig na het invullen van de sleutels: /api/setup?key=SETUP_KEY
// Koppelt de Telegram-bots aan deze backend en laat zien wat er nog ontbreekt.
import { BRANDS, brand } from '../lib/brands.js';
import { ensureOrderWebhook } from '../lib/shopify.js';

export async function GET(request) {
  const u = new URL(request.url);
  if (!process.env.SETUP_KEY || u.searchParams.get('key') !== process.env.SETUP_KEY) return new Response('no', { status: 403 });
  const base = `${u.protocol}//${u.host}`;
  const report = {};
  for (const key of Object.keys(BRANDS)) {
    const b = brand(key);
    const token = b.secret('telegramToken');
    const r = { telegramChat: Boolean(b.secret('telegramChat')), shopify: Boolean(b.secret('shopDomain') && (b.secret('shopToken') || (b.secret('shopClientId') && b.secret('shopClientSecret')))) };
    if (token && process.env.TELEGRAM_WEBHOOK_SECRET) {
      const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: `${base}/api/telegram?brand=${key}`, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'] }),
      }).then((x) => x.json());
      r.telegramWebhook = res.ok ? 'gekoppeld' : res.description;
      const info = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`).then((x) => x.json()).catch(() => null);
      if (info && info.result) r.telegramStatus = { wachtend: info.result.pending_update_count, laatsteFout: info.result.last_error_message || null };
    } else r.telegramWebhook = 'token of TELEGRAM_WEBHOOK_SECRET ontbreekt';
    r.shopifyWebhook = await ensureOrderWebhook(b, `${base}/api/shopify?brand=${key}`).catch((e) => `mislukt: ${e.message}`);
    report[key] = r;
  }
  report.algemeen = {
    supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_ANON_KEY),
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY), brevo: { flipnsleep: Boolean(brand('flipnsleep').brevoKey()), bugaway: Boolean(brand('bugaway').brevoKey()) }, admins: process.env.ADMIN_USERS ? 'ingesteld' : 'ontbreekt',
  };
  return new Response(JSON.stringify(report, null, 2), { headers: { 'Content-Type': 'application/json' } });
}
