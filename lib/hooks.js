// Uitgaande webhook (optioneel, in te stellen per merk): stuurt gebeurtenissen naar bijv. een helpdesk of Zapier.
import { getSettings } from './settings.js';

export async function emit(brand, event, data) {
  const s = await getSettings(brand).catch(() => null);
  if (!s || !s.webhook_url || !/^https:\/\//.test(s.webhook_url)) return;
  await fetch(s.webhook_url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, brand, at: new Date().toISOString(), data }),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}
