// Koppelingen controleren en (opnieuw) aanmelden: Telegram-webhooks en de Shopify-orderwebhook.
// Te starten via de knop in het dashboard (Beheer) of via /api/setup?key=SETUP_KEY.
import { BRANDS, brand } from './brands.js';
import { ensureOrderWebhook, customerContext } from './shopify.js';
import { ensureAppWebhooks, metaApp, metaStatus } from './meta.js';

export async function runSetup(base) {
  const report = {};
  for (const key of Object.keys(BRANDS)) {
    const b = brand(key);
    const token = b.secret('telegramToken');
    const r = {};
    if (token && process.env.TELEGRAM_WEBHOOK_SECRET) {
      const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: `${base}/api/telegram?brand=${key}`, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'] }),
        signal: AbortSignal.timeout(8000),
      }).then((x) => x.json()).catch((e) => ({ ok: false, description: e.message }));
      r.telegram = res.ok ? 'gekoppeld' : `mislukt: ${res.description}`;
    } else r.telegram = 'token ontbreekt';
    // Shopify: werkt het ophalen van gegevens (client id + secret), en staat de orderwebhook aan?
    try {
      await customerContext(b, 'test@example.com');
      r.shopify = 'werkt';
      r.shopifyWebhook = await ensureOrderWebhook(b, `${base}/api/shopify?brand=${key}`).catch((e) => `mislukt: ${e.message}`);
    } catch (e) { r.shopify = `werkt niet: ${e.message}`; }
    r.brevo = b.brevoKey() ? 'sleutel aanwezig' : 'sleutel ontbreekt';
    report[key] = r;
  }
  if (metaApp().id) report.meta = await ensureAppWebhooks(`${base}/api/meta`).catch((e) => `mislukt: ${e.message}`);
  if (metaApp().id) report.metaStatus = await metaStatus().catch((e) => `mislukt: ${e.message}`);
  return report;
}
