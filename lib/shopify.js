// Orderstatus uit Shopify (Admin GraphQL, alleen lezen).
// Veiligheid: ordergegevens komen pas vrij nadat de klant een eenmalige code heeft ingevoerd
// die naar het e-mailadres OP DE ORDER is gestuurd (zie lib/verify.js). Adres, telefoon en
// e-mailadres van de order geven we nooit terug, ook niet na verificatie.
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
const lastError = {};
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
  // Veilige vingerafdruk (geen geheim): lengte en begin, om een verkeerd geplakte waarde te herkennen.
  const fp = `id ${id.length} tekens, secret ${secret.length} tekens, begint met shpss_: ${secret.startsWith('shpss_')}, bevat bolletjes: ${/[•*]/.test(secret)}`;
  if (!r.ok) { lastError[b.key] = `[${fp}] token ${r.status}: ${(await r.text()).replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400)}`; return ''; }
  const j = await r.json();
  tokens[b.key] = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in || 3600) - 300) * 1000 };
  return j.access_token;
}

async function gql(b, query, variables) {
  const domain = b.secret('shopDomain');
  const token = domain ? await adminToken(b, domain) : '';
  if (!domain || !token) throw new Error(lastError[b.key] || 'shopify not configured');
  const r = await fetch(`https://${domain}/admin/api/${VERSION}/graphql.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
  });
  if (!r.ok) throw new Error(`shopify ${r.status}`);
  return (await r.json()).data;
}

// Alleen voor het dashboard (ingelogd team): klantprofiel en bestellingen op e-mailadres.
export async function customerContext(b, email) {
  const safe = String(email).replace(/["\\]/g, '');
  const d = await gql(b, `query($q: String!) {
    customers(first: 1, query: $q) { nodes { legacyResourceId displayName numberOfOrders amountSpent { amount currencyCode } createdAt defaultAddress { city provinceCode countryCodeV2 } } }
    orders(first: 10, query: $q, sortKey: CREATED_AT, reverse: true) { nodes {
      legacyResourceId name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
      totalPriceSet { shopMoney { amount currencyCode } }
      lineItems(first: 10) { nodes { title variantTitle quantity } }
      fulfillments(first: 3) { displayStatus trackingInfo(first: 2) { company number url } }
    } }
  }`, { q: `email:"${safe}"` });
  const admin = `https://admin.shopify.com/store/${b.adminHandle}`;
  const cu = d.customers.nodes[0];
  return {
    customer: cu ? {
      name: cu.displayName, orders: cu.numberOfOrders, spent: `${cu.amountSpent.amount} ${cu.amountSpent.currencyCode}`, since: cu.createdAt,
      place: cu.defaultAddress ? [cu.defaultAddress.city, cu.defaultAddress.provinceCode, cu.defaultAddress.countryCodeV2].filter(Boolean).join(', ') : null,
      url: `${admin}/customers/${cu.legacyResourceId}`,
    } : null,
    orders: d.orders.nodes.map((o) => ({
      name: o.name, placed: o.createdAt, cancelled: Boolean(o.cancelledAt), payment: o.displayFinancialStatus, fulfillment: o.displayFulfillmentStatus,
      total: `${o.totalPriceSet.shopMoney.amount} ${o.totalPriceSet.shopMoney.currencyCode}`,
      items: o.lineItems.nodes.map((l) => `${l.quantity}× ${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}`),
      tracking: o.fulfillments.flatMap((f) => f.trackingInfo.map((t) => ({ carrier: t.company, number: t.number, url: t.url, status: f.displayStatus }))),
      url: `${admin}/orders/${o.legacyResourceId}`,
      refundUrl: `${admin}/orders/${o.legacyResourceId}/refund`,
      returnUrl: `${admin}/orders/${o.legacyResourceId}/returns/new`,
    })),
  };
}

// Webhook "orders/create" van de app zelf aanmelden (eenmalig, via /api/setup). Bestaat hij al, dan niets.
export async function ensureOrderWebhook(b, url) {
  const d = await gql(b, `{ webhookSubscriptions(first: 20, topics: [ORDERS_CREATE]) { nodes { id endpoint { ... on WebhookHttpEndpoint { callbackUrl } } } } }`);
  if (d.webhookSubscriptions.nodes.some((n) => n.endpoint && n.endpoint.callbackUrl === url)) return 'al aangemeld';
  const r = await gql(b, `mutation($url: URL!) { webhookSubscriptionCreate(topic: ORDERS_CREATE, webhookSubscription: { callbackUrl: $url, format: JSON }) { userErrors { message } } }`, { url });
  const err = r.webhookSubscriptionCreate.userErrors.map((e) => e.message).join('; ');
  return err || 'aangemeld';
}

export const orderNumber = (s) => String(s || '').replace(/[^0-9]/g, '').slice(0, 12);

// Ruwe order inclusief e-mail (alleen voor intern gebruik: code versturen). null = niet gevonden.
export async function findOrder(b, number) {
  const domain = b.secret('shopDomain');
  const token = domain ? await adminToken(b, domain) : '';
  if (!domain || !token) throw new Error(lastError[b.key] || `shopify not configured (domain ${domain ? 'ok' : 'leeg'}, id ${b.secret('shopClientId') ? 'ok' : 'leeg'}, secret ${b.secret('shopClientSecret') ? 'ok' : 'leeg'})`);
  const num = orderNumber(number);
  if (!num) return null;
  const r = await fetch(`https://${domain}/admin/api/${VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query: QUERY, variables: { q: `name:#${num}` } }),
  });
  if (!r.ok) throw new Error(`shopify ${r.status}`);
  const o = (await r.json())?.data?.orders?.nodes?.[0];
  return o && o.name.replace(/[^0-9]/g, '') === num ? o : null;
}

// Wat de agent na verificatie mag zien: status, artikelen en track & trace. Geen persoonsgegevens.
export function orderSummary(o) {
  return {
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
