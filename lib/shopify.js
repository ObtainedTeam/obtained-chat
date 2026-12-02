// Orderstatus uit Shopify (Admin GraphQL, alleen lezen). Een order wordt alleen getoond
// als het e-mailadres van de order gelijk is aan het e-mailadres dat de klant in de chat opgaf.
const VERSION = process.env.SHOPIFY_API_VERSION || '2026-10';

const QUERY = `query($q: String!) {
  orders(first: 1, query: $q) { nodes {
    name createdAt email cancelledAt
    displayFinancialStatus displayFulfillmentStatus
    totalPriceSet { shopMoney { amount currencyCode } }
    lineItems(first: 20) { nodes { title variantTitle quantity } }
    fulfillments(first: 5) { displayStatus estimatedDeliveryAt deliveredAt
      trackingInfo(first: 3) { company number url } }
  } }
}`;

// Twee manieren: een vaste Admin-token (oude custom app) of client-id + secret van een
// Dev Dashboard-app; dan halen we zelf een token op via de client-credentials-grant (24 uur geldig).
const tokens = {};
async function adminToken(b, domain) {
  if (b.secret('shopToken')) return b.secret('shopToken');
  const id = b.secret('shopClientId'), secret = b.secret('shopClientSecret');
  if (!id || !secret) return '';
  const t = tokens[b.key];
  if (t && t.until > Date.now()) return t.value;
  const r = await fetch(`https://${domain}/admin/oauth/access_token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
  });
  if (!r.ok) return '';
  const j = await r.json();
  tokens[b.key] = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in || 3600) - 300) * 1000 };
  return j.access_token;
}

export async function lookupOrder(b, orderNumber, email) {
  const domain = b.secret('shopDomain');
  const token = domain ? await adminToken(b, domain) : '';
  if (!domain || !token) return { error: 'Order lookup is not connected yet. Hand over to the team.' };
  const num = String(orderNumber || '').replace(/[^0-9]/g, '');
  if (!num) return { error: 'No valid order number given.' };
  const r = await fetch(`https://${domain}/admin/api/${VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query: QUERY, variables: { q: `name:#${num}` } }),
  });
  if (!r.ok) return { error: `Shopify error ${r.status}` };
  const o = (await r.json())?.data?.orders?.nodes?.[0];
  if (!o || (o.email || '').toLowerCase() !== String(email).toLowerCase()) {
    return { found: false, note: 'No order with this number for the email address of this chat. Ask the customer to check the number, or to use the email address they ordered with.' };
  }
  return {
    found: true,
    order: o.name,
    placed: o.createdAt,
    cancelled: Boolean(o.cancelledAt),
    payment: o.displayFinancialStatus,
    fulfillment: o.displayFulfillmentStatus,
    total: `${o.totalPriceSet.shopMoney.amount} ${o.totalPriceSet.shopMoney.currencyCode}`,
    items: o.lineItems.nodes.map((l) => `${l.quantity} × ${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}`),
    shipments: o.fulfillments.map((f) => ({
      status: f.displayStatus, estimatedDelivery: f.estimatedDeliveryAt, delivered: f.deliveredAt,
      tracking: f.trackingInfo.map((t) => ({ carrier: t.company, number: t.number, url: t.url })),
    })),
  };
}
