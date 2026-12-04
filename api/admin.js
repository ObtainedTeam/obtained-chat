// API voor het dashboard. Inloggen gaat via Supabase Auth; alleen e-mailadressen in
// ADMIN_USERS krijgen toegang: "tom@x.nl:Tom,yannick@x.nl:Yannick" (iedereen eigenaar) of
// "piet@x.nl:Piet:agent" voor een medewerker die geen instellingen, kennis of AVG-acties mag doen.
import { db, conv } from '../lib/db.js';
import { brand, BRANDS } from '../lib/brands.js';
import { teamReply, takeOver, backToAgent, resolve, decideKnowledge, assign } from '../lib/actions.js';
import { customerContext } from '../lib/shopify.js';
import { getSettings, saveSettings, DEFAULTS } from '../lib/settings.js';
import { runSetup } from '../lib/setup.js';
import { runAgent } from '../lib/agent.js';
import { summarize, TOPICS } from '../lib/insights.js';
import { clean } from '../lib/http.js';
import { tg } from '../lib/telegram.js';
import { authUrl, googleCreds, sendReply, label } from '../lib/gmail.js';
import { sendTeamAnswer, learnStyle, unpinFor, MAIL_CATEGORIES } from '../lib/mailagent.js';
import { sign } from '../lib/crypt.js';
import { loginUrl, metaApp } from '../lib/meta.js';
import { sendTeamReply, CHANNELS } from '../lib/socialagent.js';

const out = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function team() {
  return String(process.env.ADMIN_USERS || '').split(',').map((p) => p.trim().split(':')).filter((p) => p[0])
    .map(([e, n, role]) => ({ email: e.toLowerCase(), name: n || e, role: role === 'agent' ? 'agent' : 'owner' }));
}

async function who(request) {
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: auth } });
  if (!r.ok) return null;
  const u = await r.json();
  return team().find((t) => t.email === String(u.email || '').toLowerCase()) || null;
}

const uuid = (s) => /^[0-9a-f-]{36}$/.test(String(s));
const brandKey = (s) => (s in BRANDS ? s : null);
const LIST_FIELDS = 'id,ticket_no,brand,name,email,status,mode,handled_by,assigned_to,tags,sentiment,handoff_category,purchased,order_total,csat,message_count,created_at,updated_at';
// PostgREST-filters mogen geen komma's of haakjes bevatten in vrije tekst.
const term = (s) => clean(s, 80).replace(/[,()*%\\]/g, ' ').trim();

export async function GET(request) {
  const u = new URL(request.url);
  const q = (k) => u.searchParams.get(k);
  const action = q('action');
  if (action === 'config') return out({ supabaseUrl: process.env.SUPABASE_URL, anonKey: process.env.SUPABASE_ANON_KEY });
  const me = await who(request);
  if (!me) return out({ error: 'auth' }, 401);

  if (action === 'me') return out({ name: me.name, role: me.role, team: team().map((t) => ({ name: t.name, role: t.role })), topics: TOPICS });

  // Mail: lijst per merk en status, en de gekoppelde inboxen.
  if (action === 'mails') {
    const f = { order: 'received_at.desc', limit: '200', select: 'id,brand,from_name,from_email,subject,received_at,kind,category,sentiment,complexity,status,reason,handled_by,sent_at' };
    if (brandKey(q('brand'))) f.brand = `eq.${q('brand')}`;
    const st = q('status');
    if (st === 'todo') f.status = 'in.(draft,handoff,new)';
    else if (['sent', 'ignored', 'noise'].includes(st)) f.status = `eq.${st}`;
    if (MAIL_CATEGORIES.includes(q('category'))) f.category = `eq.${q('category')}`;
    const [rows, accounts] = await Promise.all([db.select('emails', f), db.select('mail_accounts', { select: 'brand,email,last_check,connected_at' })]);
    return out({ rows, accounts, categories: MAIL_CATEGORIES, google: Object.fromEntries(Object.keys(BRANDS).map((k) => [k, Boolean(googleCreds(brand(k)).id && googleCreds(brand(k)).secret)])) });
  }
  // Social: DM's en reacties per merk en kanaal.
  if (action === 'socials') {
    const f = { order: 'received_at.desc', limit: '200', select: 'id,brand,channel,author_name,text,received_at,category,sentiment,status,reason,reply,handled_by,replied_at' };
    if (brandKey(q('brand'))) f.brand = `eq.${q('brand')}`;
    if (q('channel') in CHANNELS) f.channel = `eq.${q('channel')}`;
    const st = q('status');
    if (st === 'todo') f.status = 'in.(draft,handoff,new)';
    else if (['replied', 'ignored'].includes(st)) f.status = `eq.${st}`;
    const [rows, accounts] = await Promise.all([db.select('social_items', f), db.select('social_accounts', { select: 'brand,page_name,ig_username,connected_at' })]);
    return out({ rows, accounts, channels: CHANNELS, metaReady: Boolean(metaApp().id && metaApp().secret) });
  }
  if (action === 'social') {
    const row = await db.one('social_items', { id: `eq.${parseInt(q('id'), 10) || 0}` });
    if (!row) return out({ error: 'not found' }, 404);
    const thread = row.channel.endsWith('_dm') ? await db.select('social_items', { brand: `eq.${row.brand}`, thread_id: `eq.${row.thread_id}`, order: 'received_at.asc', select: 'id,text,reply,received_at,status' }) : [];
    return out({ item: row, thread });
  }
  if (action === 'mail') {
    const row = await db.one('emails', { id: `eq.${parseInt(q('id'), 10) || 0}` });
    if (!row) return out({ error: 'not found' }, 404);
    const thread = await db.select('emails', { thread_id: `eq.${row.thread_id}`, order: 'received_at.asc', select: 'id,from_name,body,received_at,status,draft,sent_at,handled_by' });
    let orders = null;
    if (row.from_email) { try { orders = (await customerContext(brand(row.brand), row.from_email)).orders.slice(0, 5); } catch { orders = null; } }
    return out({ mail: row, thread, orders });
  }

  if (action === 'list') {
    const f = { order: 'updated_at.desc', limit: '200', select: LIST_FIELDS };
    if (brandKey(q('brand'))) f.brand = `eq.${q('brand')}`;
    const st = q('status');
    if (st === 'open') { f.status = 'eq.open'; f.mode = 'eq.agent'; }
    else if (st === 'waiting') { f.status = 'neq.resolved'; f.or = '(status.eq.handoff,mode.eq.human)'; }
    else if (st === 'resolved') f.status = 'eq.resolved';
    else if (st === 'active') f.status = 'neq.resolved';
    if (q('assigned') === 'me') f.assigned_to = `eq.${me.name}`;
    else if (q('assigned') === 'none') f.assigned_to = 'is.null';
    if (q('tag') && /^[a-z-]{2,30}$/.test(q('tag'))) f.tags = `cs.{${q('tag')}}`;
    if (q('purchased') === '1') f.purchased = 'eq.true';
    const s = term(q('q') || '');
    if (s) {
      const num = s.replace(/^(fns|ba)-?/i, '');
      const ors = [`name.ilike.*${s}*`, `email.ilike.*${s}*`];
      if (/^\d+$/.test(num)) ors.push(`ticket_no.eq.${num}`);
      const hits = await db.select('messages', { content: `ilike.*${s}*`, select: 'conversation_id', limit: '100' });
      const ids = [...new Set(hits.map((h) => h.conversation_id))].slice(0, 80);
      if (ids.length) ors.push(`id.in.(${ids.join(',')})`);
      const combined = `(${ors.join(',')})`;
      if (f.or) { f.and = `(or${f.or},or${combined})`; delete f.or; } else f.or = combined;
    }
    return out(await db.select('conversations', f));
  }

  if (action === 'thread') {
    const id = q('id');
    if (!uuid(id)) return out({ error: 'id' }, 400);
    const c = await conv.get(id);
    if (!c) return out({ error: 'not found' }, 404);
    delete c.token;
    const [messages, notes, history] = await Promise.all([
      conv.messages(id),
      db.select('notes', { conversation_id: `eq.${id}`, order: 'id.asc' }),
      db.select('conversations', { brand: `eq.${c.brand}`, email: `eq.${c.email}`, id: `neq.${c.id}`, order: 'created_at.desc', limit: '20', select: 'id,ticket_no,status,summary,tags,created_at' }),
    ]);
    return out({ conversation: c, messages, notes, history });
  }

  if (action === 'customer') {
    const c = uuid(q('id')) ? await conv.get(q('id')) : null;
    if (!c) return out({ error: 'id' }, 400);
    try { return out(await customerContext(brand(c.brand), c.email)); } catch (e) { return out({ error: 'shopify', detail: e.message }); }
  }

  if (action === 'knowledge') return out(await db.select('knowledge', { order: 'id.desc', limit: '300', status: 'in.(pending,approved)' }));

  if (action === 'unanswered') {
    return out(await db.select('conversations', { or: '(handoff_category.eq.unknown_answer,tags.cs.{unanswered})', order: 'created_at.desc', limit: '100', select: 'id,ticket_no,brand,name,summary,handoff_reason,status,created_at' }));
  }

  if (action === 'settings') {
    const b = brandKey(q('brand'));
    if (!b) return out({ error: 'brand' }, 400);
    const s = await getSettings(b);
    return out({ settings: s, defaults: DEFAULTS });
  }

  if (action === 'analytics') {
    const days = Math.min(365, Math.max(1, parseInt(q('days') || '30', 10)));
    const f = { created_at: `gte.${new Date(Date.now() - days * 864e5).toISOString()}`, limit: '5000', select: 'brand,status,handoff_at,first_team_at,resolved_at,created_at,tags,csat,purchased,purchase_amount,purchase_currency,message_count,handoff_category' };
    if (brandKey(q('brand'))) f.brand = `eq.${q('brand')}`;
    f.select += ',page_url';
    const rows = (await db.select('conversations', f)).filter((r) => r.message_count > 0 && !String(r.page_url || '').startsWith('social:'));
    const n = rows.length;
    // Mail en social: wat de agent zelf beantwoordde, wat naar het team ging en wat ruis was.
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const bf = brandKey(q('brand')) ? { brand: `eq.${q('brand')}` } : {};
    const [mails, socials] = await Promise.all([
      db.select('emails', { ...bf, created_at: `gte.${since}`, limit: '5000', select: 'status,kind,handled_by,category' }).catch(() => []),
      db.select('social_items', { ...bf, received_at: `gte.${since}`, limit: '5000', select: 'channel,status,handled_by,sentiment' }).catch(() => []),
    ]);
    const mailReal = mails.filter((m) => m.kind !== 'noise' && m.status !== 'noise');
    const mailStats = { total: mailReal.length, noise: mails.length - mailReal.length, agent: mailReal.filter((m) => m.status === 'sent' && m.handled_by === 'agent').length, team: mailReal.filter((m) => m.status === 'sent' && m.handled_by && m.handled_by !== 'agent').length, drafts: mailReal.filter((m) => m.status === 'draft').length, open: mailReal.filter((m) => m.status === 'handoff' || m.status === 'new').length };
    const socialStats = { total: socials.length, agent: socials.filter((x) => x.status === 'replied' && x.handled_by === 'agent').length, team: socials.filter((x) => x.status === 'replied' && x.handled_by && x.handled_by !== 'agent').length, ignored: socials.filter((x) => x.status === 'ignored').length, open: socials.filter((x) => x.status === 'handoff' || x.status === 'draft').length, negative: socials.filter((x) => x.sentiment === 'negative').length, byChannel: socials.reduce((o, x) => ((o[x.channel] = (o[x.channel] || 0) + 1), o), {}) };
    const handed = rows.filter((r) => r.handoff_at);
    const resp = handed.filter((r) => r.first_team_at).map((r) => (new Date(r.first_team_at) - new Date(r.handoff_at)) / 60e3).filter((m) => m >= 0).sort((a, b) => a - b);
    const rated = rows.filter((r) => r.csat);
    const tags = {};
    for (const r of rows) for (const t of r.tags || []) tags[t] = (tags[t] || 0) + 1;
    const revenue = {};
    for (const r of rows) if (r.purchased && r.purchase_amount) revenue[r.purchase_currency || 'USD'] = (revenue[r.purchase_currency || 'USD'] || 0) + Number(r.purchase_amount);
    const byDay = {};
    for (let i = days - 1; i >= 0; i--) byDay[new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)] = { total: 0, ai: 0 };
    for (const r of rows) { const d = byDay[r.created_at.slice(0, 10)]; if (d) { d.total++; if (!r.handoff_at) d.ai++; } }
    return out({
      days, conversations: n,
      aiResolved: n ? (n - handed.length) / n : null,
      handoffRate: n ? handed.length / n : null,
      medianTeamResponseMin: resp.length ? resp[Math.floor(resp.length / 2)] : null,
      csat: rated.length ? rated.reduce((s, r) => s + r.csat, 0) / rated.length : null, ratings: rated.length,
      conversion: n ? rows.filter((r) => r.purchased).length / n : null, purchases: rows.filter((r) => r.purchased).length,
      revenue, topics: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 10),
      handoffReasons: Object.entries(handed.reduce((o, r) => ((o[r.handoff_category || 'other'] = (o[r.handoff_category || 'other'] || 0) + 1), o), {})),
      byDay: Object.entries(byDay).map(([day, v]) => ({ day, ...v })),
      mail: mailStats, social: socialStats,
    });
  }

  if (action === 'export') {
    if (me.role !== 'owner') return out({ error: 'forbidden' }, 403);
    const email = clean(q('email'), 200).toLowerCase();
    const b = brandKey(q('brand'));
    if (!email || !b) return out({ error: 'email' }, 400);
    const convs = await db.select('conversations', { brand: `eq.${b}`, email: `eq.${email}`, order: 'created_at.asc' });
    const data = [];
    for (const c of convs) {
      delete c.token;
      data.push({ ticket: c, messages: await conv.messages(c.id), notes: await db.select('notes', { conversation_id: `eq.${c.id}` }) });
    }
    return out({ exported_at: new Date().toISOString(), brand: b, email, tickets: data });
  }

  return out({ error: 'action' }, 400);
}

export async function POST(request) {
  const me = await who(request);
  if (!me) return out({ error: 'auth' }, 401);
  const body = await request.json().catch(() => ({}));
  const action = new URL(request.url).searchParams.get('action');
  const owner = me.role === 'owner';

  if (action === 'knowledge') {
    if (!owner) return out({ error: 'forbidden' }, 403);
    const kind = ['faq', 'policy', 'product'].includes(body.kind) ? body.kind : 'faq';
    if (body.edit && body.id) {
      const qq = clean(body.question, 500), a = clean(body.answer, 3000);
      if (!qq || !a) return out({ error: 'empty' }, 400);
      return out(await db.update('knowledge', { id: `eq.${parseInt(body.id, 10)}` }, { question: qq, answer: a, kind, status: 'approved', decided_by: me.name }));
    }
    if (body.create) {
      const qq = clean(body.question, 500), a = clean(body.answer, 3000);
      if (!qq || !a || !brandKey(body.brand)) return out({ error: 'empty' }, 400);
      return out(await db.insert('knowledge', { brand: body.brand, question: qq, answer: a, kind, status: 'approved', decided_by: me.name }));
    }
    if (body.reject) return out(await db.update('knowledge', { id: `eq.${parseInt(body.id, 10)}` }, { status: 'rejected', decided_by: me.name }));
    return out(await decideKnowledge(parseInt(body.id, 10), Boolean(body.ok), me.name));
  }

  if (action === 'settings') {
    if (!owner) return out({ error: 'forbidden' }, 403);
    const b = brandKey(body.brand);
    if (!b) return out({ error: 'brand' }, 400);
    const p = body.patch || {};
    const okUrl = (s) => !s || /^https:\/\/[^\s]+$/.test(s);
    if ('webhook_url' in p && !okUrl(p.webhook_url)) return out({ error: 'Webhook moet met https:// beginnen' }, 400);
    return out({ settings: await saveSettings(b, p, me.name) });
  }

  if (action === 'test') {
    // Testomgeving: de agent zonder echte klant, zonder opslag en zonder ordertoegang.
    const b = brandKey(body.brand) && brand(body.brand);
    if (!b) return out({ error: 'brand' }, 400);
    const history = (body.messages || []).slice(-20).map((m) => ({ role: m.role === 'customer' ? 'customer' : 'agent', content: clean(m.content, 1500) }));
    const fake = { id: '00000000-0000-0000-0000-000000000000', name: 'Test klant', email: 'test@example.com', page_url: clean(body.page, 200) || b.site };
    const r = await runAgent(b, fake, history, { test: true });
    return out(r);
  }

  if (action === 'correct') {
    // Antwoord van de agent corrigeren: wordt direct goedgekeurde kennis voor dit merk.
    if (!owner) return out({ error: 'forbidden' }, 403);
    const mid = parseInt(body.messageId, 10);
    const [m] = await db.select('messages', { id: `eq.${mid}` });
    if (!m) return out({ error: 'not found' }, 404);
    const c = await conv.get(m.conversation_id);
    const [prev] = await db.select('messages', { conversation_id: `eq.${m.conversation_id}`, role: 'eq.customer', id: `lt.${mid}`, order: 'id.desc', limit: '1' });
    const answer = clean(body.answer, 3000);
    if (!answer) return out({ error: 'empty' }, 400);
    return out(await db.insert('knowledge', { brand: c.brand, question: clean(body.question || prev?.content || '', 500), answer, kind: 'faq', status: 'approved', decided_by: me.name, source_conversation: c.id }));
  }

  // Gmail koppelen: link naar Google (met ondertekende state), terugkomst via /api/google.
  if (action === 'gmail_connect') {
    if (!owner) return out({ error: 'forbidden' }, 403);
    const b = brand(brandKey(body.brand));
    if (!b) return out({ error: 'brand' }, 400);
    if (!googleCreds(b).id) return out({ error: `Zet eerst ${b.ticketPrefix}_GOOGLE_CLIENT_ID en _SECRET in Vercel` }, 400);
    const u = new URL(request.url);
    return out({ url: authUrl(b, `${u.protocol}//${u.host}/api/google`, sign(`${b.key}|${Date.now()}`)) });
  }
  if (action === 'meta_connect') {
    if (!owner) return out({ error: 'forbidden' }, 403);
    const b = brand(brandKey(body.brand));
    if (!b) return out({ error: 'brand' }, 400);
    if (!metaApp().id) return out({ error: 'Zet eerst META_APP_ID en META_APP_SECRET in Vercel' }, 400);
    const u = new URL(request.url);
    return out({ url: loginUrl(`${u.protocol}//${u.host}/api/meta`, sign(`${b.key}|${Date.now()}|`)) });
  }
  if (['social_send', 'social_ignore'].includes(action)) {
    const row = await db.one('social_items', { id: `eq.${parseInt(body.id, 10) || 0}` });
    if (!row) return out({ error: 'not found' }, 404);
    const b = brand(row.brand);
    if (action === 'social_send') {
      const text = clean(body.text, 2000);
      if (!text) return out({ error: 'empty' }, 400);
      try { await sendTeamReply(b, row, text, me.name); } catch (e) { return out({ error: e.message }, 502); }
      return out({ ok: true });
    }
    await db.update('social_items', { id: `eq.${row.id}` }, { status: 'ignored', handled_by: me.name });
    if (row.tg_message_id) await tg(b).unpin(row.tg_message_id);
    return out({ ok: true });
  }
  if (action === 'mail_learn') {
    if (!owner) return out({ error: 'forbidden' }, 403);
    const b = brand(brandKey(body.brand));
    if (!b) return out({ error: 'brand' }, 400);
    return out({ style: await learnStyle(b) });
  }
  if (['mail_send', 'mail_ignore', 'mail_noise'].includes(action)) {
    const row = await db.one('emails', { id: `eq.${parseInt(body.id, 10) || 0}` });
    if (!row) return out({ error: 'not found' }, 404);
    const b = brand(row.brand);
    if (action === 'mail_send') {
      const text = clean(body.text, 8000);
      if (!text) return out({ error: 'empty' }, 400);
      // Uit het dashboard gaat de tekst precies zo de deur uit als hij er staat.
      await sendTeamAnswer(b, row, text, me.name, { polish: false });
      return out({ ok: true });
    }
    await db.update('emails', { id: `eq.${row.id}` }, { status: action === 'mail_noise' ? 'noise' : 'ignored', handled_by: me.name, ...(action === 'mail_noise' ? { kind: 'noise' } : {}) });
    if (action === 'mail_noise') await label(b, row.gmail_id, 'Agent/Ruis').catch(() => {});
    await unpinFor(b, row);
    return out({ ok: true });
  }

  if (action === 'setup') {
    if (!owner) return out({ error: 'forbidden' }, 403);
    const u = new URL(request.url);
    return out(await runSetup(`${u.protocol}//${u.host}`));
  }

  if (action === 'erase') {
    // AVG: alle tickets, berichten en notities van één klant verwijderen. Onomkeerbaar; het dashboard vraagt eerst bevestiging.
    if (!owner) return out({ error: 'forbidden' }, 403);
    const email = clean(body.email, 200).toLowerCase();
    const b = brandKey(body.brand);
    if (!email || !b || body.confirm !== email) return out({ error: 'Bevestig met het e-mailadres' }, 400);
    const rows = await fetch(`${process.env.SUPABASE_URL}/rest/v1/conversations?brand=eq.${b}&email=eq.${encodeURIComponent(email)}`, {
      method: 'DELETE',
      headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, ...(process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` }), Prefer: 'return=representation' },
    }).then((r) => r.json());
    return out({ deleted: Array.isArray(rows) ? rows.length : 0 });
  }

  if (!uuid(body.id)) return out({ error: 'id' }, 400);
  const c = await conv.get(body.id);
  if (!c) return out({ error: 'not found' }, 404);

  if (action === 'send') {
    const text = clean(body.text, 2000);
    if (!text) return out({ error: 'empty' }, 400);
    return out(await teamReply(c, me.name, text, 'dashboard'));
  }
  if (action === 'note') {
    const text = clean(body.text, 2000);
    if (!text) return out({ error: 'empty' }, 400);
    return out(await db.insert('notes', { conversation_id: c.id, author: me.name, body: text }));
  }
  if (action === 'assign') {
    const to = body.to ? team().find((t) => t.name === body.to)?.name : null;
    if (body.to && !to) return out({ error: 'unknown' }, 400);
    await assign(c, to, me.name);
    return out({ ok: true });
  }
  if (action === 'tags') {
    const tags = [...new Set((body.tags || []).map((t) => String(t).toLowerCase().replace(/[^a-z-]/g, '').slice(0, 30)).filter(Boolean))].slice(0, 8);
    await conv.patch(c.id, { tags });
    return out({ tags });
  }
  if (action === 'summarize') {
    const summary = await summarize(c.name, await conv.messages(c.id));
    await conv.patch(c.id, { summary });
    return out({ summary });
  }
  if (action === 'take') await takeOver(c, me.name);
  else if (action === 'agent') await backToAgent(c, me.name);
  else if (action === 'done') await resolve(c, me.name);
  else return out({ error: 'action' }, 400);
  return out({ ok: true });
}
