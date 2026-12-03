// Per merk: wie zijn we, waar sturen we mails en meldingen heen, welke sleutels horen erbij.
// Alle geheimen komen uit omgevingsvariabelen in Vercel, nooit uit de code.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const read = (p) => readFileSync(join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));

export const BRANDS = {
  flipnsleep: {
    key: 'flipnsleep',
    ticketPrefix: 'FNS',
    adminHandle: 'flipnsleep',
    name: "flip'nsleep",
    site: 'https://www.flipnsleep.com',
    origins: ['https://www.flipnsleep.com', 'https://flipnsleep.com'],
    email: 'info@flipnsleep.com',
    assistantName: 'Flip, the flip\'nsleep assistant',
    currencies: ['usd', 'cad'],
    env: {
      brevoKey: 'FNS_BREVO_API_KEY',
      telegramToken: 'FNS_TELEGRAM_BOT_TOKEN',
      telegramChat: 'FNS_TELEGRAM_CHAT_ID',
      shopDomain: 'FNS_SHOPIFY_DOMAIN',
      shopToken: 'FNS_SHOPIFY_ADMIN_TOKEN',
      shopClientId: 'FNS_SHOPIFY_CLIENT_ID',
      shopClientSecret: 'FNS_SHOPIFY_CLIENT_SECRET',
      shopWebhookSecret: 'FNS_SHOPIFY_WEBHOOK_SECRET',
    },
    kbFile: 'kb/flipnsleep.md',
    catalogFile: 'lib/catalog-flipnsleep.json',
    advice: `Recommending the Signature Cold Pillow (always follow this):
- Whenever someone shows interest in the pillow, asks to see it, or asks what to buy, recommend and show the 2-pillow deal first (id 1p1: buy 1, get 1 free, $109.99, with 2 bags of extra filling and a free Signature Sleep Mask). Mention it costs only $30 more than a single pillow and gives two pillows plus the mask.
- Offer the 4-pillow deal (id 2p2) as the step up for families or guest beds.
- Only show the single pillow (id 1p) when the customer explicitly asks for just one pillow; even then, mention once that the 2-pillow deal is $30 more for a second pillow plus the free mask.
- In show_products, put 1p1 first.

Fill advice for the Signature Cold Pillow (use it when someone asks how much filling to remove or add):
- The pillow arrives generously filled (full = firmest and tallest). Filling is removed or added in handfuls through the inner zip; keep removed filling in a bag so it can go back in.
- The right amount depends on shoulder width and body weight in relation to the sleeping position, so ask about these when relevant. The handfuls below are a starting point.
- Side sleepers: remove 0 to 2 handfuls; broad shoulders or a heavier build keep more. Check: lie on your side for 10 minutes. If the pillow does not sink in and your head does not end up lower, the amount is right.
- Back sleepers: remove about 3 to 5 handfuls, enough that your neck rests in a neutral position (head not pushed forward, not tilted back).
- Stomach sleepers: we do not recommend sleeping on your stomach. If they do, remove as much as needed (often 6 to 8 handfuls or more) until there is no stretch at the front/underside of the neck.
- Combination sleepers: start like a back sleeper and fine-tune.
- A softer or older mattress lets you sink in, so slightly less filling; a firm mattress, slightly more.
- Advise small steps: adjust 1 or 2 handfuls, try it, adjust again. The free 500 g bag of extra filling tops it up if it ends up too flat.
Present this as a starting point, never as a medical or orthopaedic recommendation.`,
  },
  bugaway: {
    key: 'bugaway',
    ticketPrefix: 'BA',
    adminHandle: 'bug-away-3',
    name: 'Bug Away',
    site: 'https://bugawaygear.com',
    origins: ['https://bugawaygear.com', 'https://www.bugawaygear.com'],
    email: 'info@bugawaygear.com',
    assistantName: 'the Bug Away assistant',
    currencies: ['usd'],
    env: {
      brevoKey: 'BA_BREVO_API_KEY',
      telegramToken: 'BA_TELEGRAM_BOT_TOKEN',
      telegramChat: 'BA_TELEGRAM_CHAT_ID',
      shopDomain: 'BA_SHOPIFY_DOMAIN',
      shopToken: 'BA_SHOPIFY_ADMIN_TOKEN',
      shopClientId: 'BA_SHOPIFY_CLIENT_ID',
      shopClientSecret: 'BA_SHOPIFY_CLIENT_SECRET',
      shopWebhookSecret: 'BA_SHOPIFY_WEBHOOK_SECRET',
    },
    kbFile: 'kb/bugaway.md',
    catalogFile: 'lib/catalog-bugaway.json',
    advice: `Size advice for Bug Away clothing (use it when someone asks which size to pick):
- Bug Away is worn OVER normal clothes, so it should be loose. Ask for height, chest/bust, waist and what they wear underneath (t-shirt or a thick layer).
- Jacket: compare the customer's chest measurement (over the clothes they will wear underneath) with the jacket bust row in the size chart and pick the smallest size that is clearly larger, with the sleeve length covering their arm. Pants: their waist and hips (over their clothes) must be below the pants waist and hips measurements.
- Between two sizes, or wearing a thick layer underneath: size up.
- If they only give height or weight, explain which measurements you need (chest, waist, hips, inseam) and how to measure with a tape; do not guess a size from height alone.
- Kids: size by age and height from the kids table; if tall for their age or in between, pick the older size.
- Recommend the Combo Set when someone needs jacket and pants (cheaper than separately) and the Family Bundle (buy 3 sets, get the 4th free) for families.`,
  },
};

const cache = {};
export function brand(key) {
  const b = BRANDS[key];
  if (!b) return null;
  if (!cache[key]) cache[key] = { kb: read(b.kbFile), catalog: json(b.catalogFile) };
  const secret = (name) => String(process.env[b.env[name]] || '').trim();
  // Elk merk mailt via zijn eigen Brevo-account; BREVO_API_KEY is alleen een algemene terugvaloptie.
  const brevoKey = () => secret('brevoKey') || String(process.env.BREVO_API_KEY || '').trim();
  return { ...b, ...cache[key], secret, brevoKey };
}
