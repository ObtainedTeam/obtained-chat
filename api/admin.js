// API voor het dashboard. Inloggen gaat via Supabase Auth; alleen e-mailadressen in
// ADMIN_USERS ("tom@x.nl:Tom,yannick@x.nl:Yannick") krijgen toegang.
import { db, conv } from '../lib/db.js';
import { teamReply, takeOver, backToAgent, resolve, decideKnowledge } from '../lib/actions.js';
import { clean } from '../lib/http.js';

const out = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function admins() {
  return Object.fromEntries(String(process.env.ADMIN_USERS || '').split(',').map((p) => p.trim().split(':')).filter((p) => p[0]).map(([e, n]) => [e.toLowerCase(), n || e]));
}

async function who(request) {
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: auth } });
  if (!r.ok) return null;
  const u = await r.json();
  return admins()[String(u.email || '').toLowerCase()] || null;
}

const uuid = (s) => /^[0-9a-f-]{36}$/.test(String(s));

export async function GET(request) {
  const u = new URL(request.url);
  const action = u.searchParams.get('action');
  if (action === 'config') return out({ supabaseUrl: process.env.SUPABASE_URL, anonKey: process.env.SUPABASE_ANON_KEY });
  const me = await who(request);
  if (!me) return out({ error: 'auth' }, 401);

  if (action === 'me') return out({ name: me });
  if (action === 'list') {
    const f = { order: 'updated_at.desc', limit: '150', select: 'id,ticket_no,brand,name,email,status,mode,handled_by,resolved_by,purchased,order_name,order_total,message_count,created_at,updated_at' };
    const brandF = u.searchParams.get('brand');
    if (brandF === 'flipnsleep' || brandF === 'bugaway') f.brand = `eq.${brandF}`;
    return out(await db.select('conversations', f));
  }
  if (action === 'thread') {
    const id = u.searchParams.get('id');
    if (!uuid(id)) return out({ error: 'id' }, 400);
    const c = await conv.get(id);
    if (!c) return out({ error: 'not found' }, 404);
    delete c.token;
    const history = await db.select('conversations', { brand: `eq.${c.brand}`, email: `eq.${c.email}`, id: `neq.${c.id}`, order: 'created_at.desc', limit: '20', select: 'id,ticket_no,status,created_at' });
    return out({ conversation: c, messages: await conv.messages(id), history });
  }
  if (action === 'knowledge') {
    return out(await db.select('knowledge', { order: 'id.desc', limit: '200', status: `in.(pending,approved)` }));
  }
  return out({ error: 'action' }, 400);
}

export async function POST(request) {
  const me = await who(request);
  if (!me) return out({ error: 'auth' }, 401);
  const body = await request.json().catch(() => ({}));
  const action = new URL(request.url).searchParams.get('action');

  if (action === 'knowledge') {
    if (body.edit && body.id) {
      const q = clean(body.question, 500), a = clean(body.answer, 2000);
      if (!q || !a) return out({ error: 'empty' }, 400);
      return out(await db.update('knowledge', { id: `eq.${parseInt(body.id, 10)}` }, { question: q, answer: a, status: 'approved', decided_by: me }));
    }
    if (body.create) {
      const q = clean(body.question, 500), a = clean(body.answer, 2000);
      if (!q || !a || !['flipnsleep', 'bugaway'].includes(body.brand)) return out({ error: 'empty' }, 400);
      return out(await db.insert('knowledge', { brand: body.brand, question: q, answer: a, status: 'approved', decided_by: me }));
    }
    if (body.reject) return out(await db.update('knowledge', { id: `eq.${parseInt(body.id, 10)}` }, { status: 'rejected', decided_by: me }));
    return out(await decideKnowledge(parseInt(body.id, 10), Boolean(body.ok), me));
  }

  if (!uuid(body.id)) return out({ error: 'id' }, 400);
  const c = await conv.get(body.id);
  if (!c) return out({ error: 'not found' }, 404);
  if (action === 'send') {
    const text = clean(body.text, 2000);
    if (!text) return out({ error: 'empty' }, 400);
    return out(await teamReply(c, me, text, 'dashboard'));
  }
  if (action === 'take') await takeOver(c, me);
  else if (action === 'agent') await backToAgent(c, me);
  else if (action === 'done') await resolve(c, me);
  else return out({ error: 'action' }, 400);
  return out({ ok: true });
}
