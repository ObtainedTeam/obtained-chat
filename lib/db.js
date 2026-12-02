// Dunne laag over de Supabase REST-API (PostgREST), met de service-role-sleutel uit Vercel.
// Alle filters gaan via URLSearchParams, dus waarden worden nooit in een query geplakt.
const url = () => `${process.env.SUPABASE_URL}/rest/v1`;
// Nieuwe Supabase-sleutels (sb_secret_...) gaan alleen in de apikey-header; oude JWT-sleutels ook als Bearer.
const headers = (extra = {}) => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    apikey: key,
    ...(key && !key.startsWith('sb_') ? { Authorization: `Bearer ${key}` } : {}),
    'Content-Type': 'application/json',
    ...extra,
  };
};

async function req(path, opts = {}) {
  const r = await fetch(`${url()}/${path}`, { ...opts, headers: headers(opts.headers) });
  if (!r.ok) throw new Error(`db ${r.status}: ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const qs = (o) => new URLSearchParams(o).toString();

export const db = {
  async insert(table, row) {
    const [out] = await req(table, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } });
    return out;
  },
  async update(table, filter, patch) {
    return req(`${table}?${qs(filter)}`, { method: 'PATCH', body: JSON.stringify(patch), headers: { Prefer: 'return=representation' } });
  },
  async select(table, filter = {}) {
    return req(`${table}?${qs({ select: '*', ...filter })}`);
  },
  async one(table, filter) {
    const rows = await this.select(table, { ...filter, limit: '1' });
    return rows[0] || null;
  },
};

export const conv = {
  get: (id) => db.one('conversations', { id: `eq.${id}` }),
  byTopic: (brand, topicId) => db.one('conversations', { brand: `eq.${brand}`, topic_id: `eq.${topicId}` }),
  patch: (id, patch) => db.update('conversations', { id: `eq.${id}` }, { ...patch, updated_at: new Date().toISOString() }),
  messages: (id, afterId = 0) => db.select('messages', { conversation_id: `eq.${id}`, id: `gt.${afterId}`, order: 'id.asc' }),
  add: (id, role, content, extra = {}) => db.insert('messages', { conversation_id: id, role, content, ...extra }),
};

export async function approvedKnowledge(brand) {
  return db.select('knowledge', { brand: `eq.${brand}`, status: 'eq.approved', order: 'id.asc', limit: '200' });
}
