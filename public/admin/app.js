/* Klantchat dashboard: inbox, gesprek met klant- en ordercontext, analytics, AI-beheer, widget en beheer. */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }).catch(() => {});
(async function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BR = { flipnsleep: { dot: 'fns', name: "flip'nsleep", code: 'FNS' }, bugaway: { dot: 'ba', name: 'Bug Away', code: 'BA' } };
  const ICONS = {
    social: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8v.5z"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    userx: '<circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 13.3-6"/><path d="m17 17 5 5M22 17l-5 5"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
    brain: '<path d="M12 5a3 3 0 1 0-5.99.14 4 4 0 0 0-2.53 5.77A4 4 0 0 0 6 18a3 3 0 0 0 6 0Z"/><path d="M12 5a3 3 0 1 1 5.99.14 4 4 0 0 1 2.53 5.77A4 4 0 0 1 18 18a3 3 0 0 1-6 0Z"/><path d="M12 5v13"/>',
    widget: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    send: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>',
  };
  const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const TOPIC_NL = { 'order-status': 'Orderstatus', shipping: 'Verzending', returns: 'Retour', refund: 'Terugbetaling', sizing: 'Maat', filling: 'Vulling', 'product-info': 'Productinfo', 'pricing-deals': 'Prijs en deals', discount: 'Korting', complaint: 'Klacht', 'damaged-item': 'Beschadigd', payment: 'Betaling', other: 'Overig', unanswered: 'Onbeantwoord' };
  const topicName = (t) => TOPIC_NL[t] || t;
  const CAT_NL = { customer_request: 'Klant vroeg erom', negative_sentiment: 'Ontevreden klant', unknown_answer: 'AI wist het niet', returns_refunds: 'Retour of refund', order_problem: 'Probleem met order', keyword: 'Trefwoord', other: 'Overig' };
  const nl = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
  const nlDay = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });
  const nlFull = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const when = (t) => { const d = new Date(t); return sameDay(d, new Date()) ? nl.format(d) : nlDay.format(d); };
  const initials = (n) => String(n || '?').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const tk = (c) => `${BR[c.brand].code}-${c.ticket_no ?? ''}`;
  const pct = (v) => (v == null ? '–' : `${Math.round(v * 100)}%`);

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600);
  }

  // Inloggen
  const cfg = await fetch('/api/admin?action=config').then((r) => r.json());
  const sb = supabase.createClient(cfg.supabaseUrl, cfg.anonKey);
  let token = null;
  sb.auth.onAuthStateChange((_e, s) => { if (s) token = s.access_token; });
  async function api(action, { q = '', body } = {}) {
    const r = await fetch(`/api/admin?action=${action}${q}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) { await sb.auth.signOut(); location.reload(); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok && j.error) toast(j.error === 'forbidden' ? 'Alleen eigenaren mogen dit' : j.error);
    return j;
  }

  const S = {
    me: null, role: 'owner', team: [], topics: [], view: 'inbox', inbox: 'active', brand: '', tag: '', q: '',
    list: [], sel: null, data: null, lastMsg: 0, mode: 'reply', correcting: null, customer: {}, settings: {},
    seen: new Set(), first: true, aiTab: 'knowledge', setBrand: 'flipnsleep', days: 30, test: [],
    mailStatus: 'todo', mailCat: '', mailSel: null, socStatus: 'all', socChannel: '', socSel: null,
  };
  const owner = () => S.role === 'owner';

  const { data: sess } = await sb.auth.getSession();
  if (sess.session) boot(sess.session); else $('#login').hidden = false;
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { data, error } = await sb.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
    if (error) { $('#loginErr').textContent = 'Inloggen mislukt. Controleer je e-mail en wachtwoord.'; return; }
    boot(data.session);
  });

  async function boot(session) {
    token = session.access_token;
    const m = await api('me');
    if (!m.name) { $('#login').hidden = false; $('#loginErr').textContent = 'Dit account heeft geen toegang.'; await sb.auth.signOut(); return; }
    S.me = m.name; S.role = m.role; S.team = m.team; S.topics = m.topics;
    $('#login').hidden = true; $('#app').hidden = false;
    $('#me').innerHTML = `<span class="avatar">${esc(initials(S.me))}</span><span>${esc(S.me)}</span><button class="btn ghost" type="button" id="logout" aria-label="Uitloggen" title="Uitloggen">${ic('out')}</button>`;
    $('#logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };
    const n = $('#notify');
    const setN = () => { n.innerHTML = `${ic('bell')}<span>${'Notification' in window && Notification.permission === 'granted' ? 'Meldingen staan aan' : 'Meldingen aanzetten'}</span>`; };
    setN(); n.onclick = async () => { if ('Notification' in window) { await Notification.requestPermission(); setN(); } };
    await Promise.all(Object.keys(BR).map(loadSettings));
    if (location.hash === '#mail' || location.hash === '#social') { S.view = location.hash.slice(1); history.replaceState(null, '', location.pathname); }
    renderNav(); route();
    await refresh();
    setInterval(() => S.view === 'inbox' && refresh(), 5000);
    setInterval(() => S.view === 'inbox' && S.sel && loadThread(false), 3000);
  }

  async function loadSettings(b) {
    const r = await api('settings', { q: `&brand=${b}` });
    if (r.settings) S.settings[b] = r.settings;
  }

  // Navigatie
  const INBOX = [
    ['active', 'Alle actieve', 'inbox'], ['open', 'Bij de AI', 'bot'], ['waiting', 'Wachtend op team', 'clock'],
    ['mine', 'Aan mij toegewezen', 'user'], ['unassigned', 'Niet toegewezen', 'userx'], ['resolved', 'Opgelost', 'check'], ['bought', 'Gekocht', 'bag'],
  ];
  const VIEWS = [['mail', 'Mail', 'mail'], ['social', 'Social', 'social'], ['analytics', 'Analytics', 'chart'], ['ai', 'AI en kennis', 'brain'], ['widget', 'Chatwidget', 'widget'], ['admin', 'Beheer', 'settings']];
  const stateOf = (c) => (c.status === 'resolved' ? 'resolved' : c.status === 'handoff' || c.mode === 'human' ? 'waiting' : 'open');
  function filtered() {
    return S.list.filter((c) => {
      const st = stateOf(c);
      if (S.tag && !(c.tags || []).includes(S.tag)) return false;
      switch (S.inbox) {
        case 'active': return st !== 'resolved';
        case 'open': return st === 'open';
        case 'waiting': return st === 'waiting';
        case 'resolved': return st === 'resolved';
        case 'mine': return c.assigned_to === S.me && st !== 'resolved';
        case 'unassigned': return !c.assigned_to && st === 'waiting';
        case 'bought': return c.purchased;
        default: return true;
      }
    });
  }
  function count(key) {
    const save = S.inbox; S.inbox = key; const n = filtered().length; S.inbox = save; return n;
  }
  function renderNav() {
    const cur = (on) => `aria-current="${on}"`;
    $('#navInbox').innerHTML = INBOX.map(([k, label, i]) => `<button class="nav-item" data-inbox="${k}" ${cur(S.view === 'inbox' && S.inbox === k)}>${ic(i)}<span>${label}</span><span class="count">${S.list.length ? count(k) || '' : ''}</span></button>`).join('');
    $('#navBrand').innerHTML = [['', 'Beide merken'], ['flipnsleep', "flip'nsleep"], ['bugaway', 'Bug Away']].map(([k, l]) =>
      `<button class="nav-item" data-brand="${k}" ${cur(S.brand === k)}>${k ? `<span class="dot ${BR[k].dot}"></span>` : ic('inbox')}<span>${l}</span></button>`).join('');
    const used = [...new Set(S.list.flatMap((c) => c.tags || []))].sort();
    $('#navTags').innerHTML = used.length ? used.map((t) => `<button class="nav-item" data-tag="${esc(t)}" ${cur(S.tag === t)}>${ic('tag')}<span>${esc(topicName(t))}</span><span class="count">${S.list.filter((c) => (c.tags || []).includes(t) && stateOf(c) !== 'resolved').length || ''}</span></button>`).join('')
      : '<p class="hint" style="padding:4px 8px;margin:0">Verschijnen vanzelf zodra er gesprekken zijn</p>';
    $('#navViews').innerHTML = VIEWS.map(([k, l, i]) => `<button class="nav-item" data-view="${k}" ${cur(S.view === k)}>${ic(i)}<span>${l}</span></button>`).join('');
    $$('[data-inbox]').forEach((b) => (b.onclick = () => { S.view = 'inbox'; S.inbox = b.dataset.inbox; S.tag = ''; route(); }));
    $$('[data-brand]').forEach((b) => (b.onclick = () => { S.brand = b.dataset.brand; S.setBrand = S.brand || S.setBrand; refresh(); route(); }));
    $$('[data-tag]').forEach((b) => (b.onclick = () => { S.view = 'inbox'; S.tag = S.tag === b.dataset.tag ? '' : b.dataset.tag; route(); }));
    $$('[data-view]').forEach((b) => (b.onclick = () => { S.view = b.dataset.view; S.sel = null; route(); }));
  }

  function route() {
    const app = $('#app');
    app.classList.remove('show-nav');
    app.classList.toggle('wide-view', S.view !== 'inbox');
    app.classList.toggle('no-ctx', S.view === 'inbox' && !S.sel);
    app.classList.toggle('has-sel', S.view !== 'inbox' || !!S.sel);
    renderNav();
    if (S.view === 'inbox') { renderList(); if (S.sel) loadThread(true); else { $('#paneMain').innerHTML = `<div class="empty">${S.list.length ? 'Kies een ticket' : 'Nog geen tickets'}</div>`; $('#paneCtx').innerHTML = ''; } }
    else if (S.view === 'mail') viewMail();
    else if (S.view === 'social') viewSocial();
    else if (S.view === 'analytics') viewAnalytics();
    else if (S.view === 'ai') viewAI();
    else if (S.view === 'widget') viewWidget();
    else if (S.view === 'admin') viewAdmin();
  }

  function ping(title, body) {
    if (S.first) return;
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body });
    document.title = `• ${title}`; setTimeout(() => (document.title = 'Klantchat'), 6000);
  }

  async function refresh() {
    const qs = `${S.brand ? `&brand=${S.brand}` : ''}${S.q ? `&q=${encodeURIComponent(S.q)}` : ''}`;
    const rows = await api('list', { q: qs });
    if (!Array.isArray(rows)) return;
    for (const c of rows) c.name = c.name || 'Bezoeker';
    for (const c of rows) {
      const k = `${c.id}:${stateOf(c)}`;
      if (!S.seen.has(k)) {
        if (stateOf(c) === 'waiting' && c.status === 'handoff') ping(`Doorgezet: ${c.name}`, `${tk(c)} · ${BR[c.brand].name}`);
        S.seen.add(k);
      }
    }
    S.first = false; S.list = rows;
    renderNav();
    if (S.view === 'inbox') { renderList(); if (!S.sel && $('#paneMain .empty')) $('#paneMain .empty').textContent = S.list.length ? 'Kies een ticket' : 'Nog geen tickets'; }
  }

  // Lijst
  const TITLES = Object.fromEntries(INBOX.map(([k, l]) => [k, l]));
  function wheel(c) {
    const st = stateOf(c);
    if (st === 'resolved') return '<span class="state resolved">Opgelost</span>';
    if (c.mode === 'human' && c.handled_by) return `<span class="state human">Bij ${esc(c.handled_by)}</span>`;
    if (st === 'waiting') return '<span class="state waiting">Wachtend</span>';
    return '<span class="state open">AI</span>';
  }
  function renderList() {
    const pane = $('#paneList');
    const items = filtered();
    if (!$('#listSearch')) {
      pane.innerHTML = `<div class="list-head"><h2><button class="btn ghost back" id="openNav" aria-label="Menu">${ic('menu')}</button><span id="listTitle"></span><span class="mono" id="listCount"></span></h2>
        <div class="search">${ic('search')}<input id="listSearch" type="search" placeholder="Zoeken" aria-label="Zoek op naam, e-mail, ticket of tekst" autocomplete="off"></div></div><div class="list" id="list"></div>`;
      let t; $('#listSearch').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value.trim(); refresh(); }, 300); });
      $('#openNav').onclick = () => $('#app').classList.add('show-nav');
    }
    $('#listTitle').textContent = S.tag ? topicName(S.tag) : TITLES[S.inbox];
    $('#listCount').textContent = items.length;
    $('#list').innerHTML = items.length ? items.map((c) => `<button class="row" data-id="${c.id}" aria-current="${S.sel === c.id}">
        <span class="dot ${BR[c.brand].dot}" title="${BR[c.brand].name}"></span><span class="name">${esc(c.name)}</span><span class="time">${when(c.updated_at)}</span>
        <span class="sub">${wheel(c)}<span class="mono">${tk(c)}</span><span class="tagline">${esc((c.tags || []).map(topicName).join(', '))}</span>${c.purchased ? `<span title="Gekocht">${ic('bag')}</span>` : ''}</span></button>`).join('')
      : `<div class="empty">${S.q ? 'Niets gevonden' : 'Geen tickets in deze lijst'}</div>`;
    $$('#list .row').forEach((b) => (b.onclick = () => { S.sel = b.dataset.id; S.lastMsg = 0; S.correcting = null; route(); }));
  }

  // Gesprek
  async function loadThread(full) {
    const id = S.sel;
    const r = await api('thread', { q: `&id=${id}` });
    if (id !== S.sel || !r.conversation) return;
    const c = r.conversation;
    c.name = c.name || 'Bezoeker';
    const newest = Math.max(r.messages.length ? r.messages[r.messages.length - 1].id : 0, ...r.notes.map((n) => 1e12 + n.id));
    const changed = full || newest !== S.lastMsg || !$('#thread');
    S.data = r; S.lastMsg = newest;
    if (changed) renderThread(); else renderHead();
    renderCtx();
    const known = S.customer[c.id];
    if (c.email && known !== 'loading' && (!known || known.email !== c.email)) { S.customer[c.id] = 'loading'; api('customer', { q: `&id=${c.id}` }).then((x) => { S.customer[c.id] = { ...x, email: c.email }; if (S.sel === c.id) renderCtx(); }); }
  }

  function renderHead() {
    const { conversation: c } = S.data;
    const human = c.mode === 'human';
    $('#thHead').innerHTML = `<button class="btn ghost back" id="back" aria-label="Terug">${ic('back')}</button>
      <div class="th-title"><b>${esc(c.name)}</b><span><span class="mono">${tk(c)}</span> · ${BR[c.brand].name}${c.email ? ` · ${esc(c.email)}` : ''}</span></div>
      <div class="th-actions">
        <span class="wheel" title="Wie het gesprek voert">${human && c.handled_by ? `<span class="avatar">${esc(initials(c.handled_by))}</span>${esc(c.handled_by)}` : `<span class="avatar ai">AI</span>AI-assistent`}</span>
        <select id="assign" aria-label="Toewijzen"><option value="">Niet toegewezen</option>${S.team.map((t) => `<option ${c.assigned_to === t.name ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
        ${human ? '<button class="btn" data-act="agent">Terug naar AI</button>' : '<button class="btn" data-act="take">Overnemen</button>'}
        ${c.status === 'resolved' ? '' : `<button class="btn primary" data-act="done">${ic('check')}Afhandelen</button>`}
        <button class="btn ghost" id="ctxToggle" aria-label="Klant en orders">${ic('panel')}</button>
      </div>`;
    $('#back').onclick = () => { S.sel = null; route(); };
    $('#ctxToggle').onclick = () => $('#app').classList.toggle('show-ctx');
    $('#assign').onchange = async (e) => { await api('assign', { body: { id: c.id, to: e.target.value || null } }); toast(e.target.value ? `Toegewezen aan ${e.target.value}` : 'Toewijzing verwijderd'); refresh(); loadThread(false); };
    $$('#thHead [data-act]').forEach((b) => (b.onclick = async () => { b.disabled = true; await api(b.dataset.act, { body: { id: c.id } }); if (b.dataset.act === 'done') toast('Ticket afgehandeld'); await loadThread(true); refresh(); }));
  }

  function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }

  function renderThread() {
    const { conversation: c, messages, notes } = S.data;
    const keep = $('#compose') ? $('#compose').value : '';
    const items = [...messages.map((m) => ({ ...m, k: 'm' })), ...notes.map((n) => ({ ...n, k: 'n' }))].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    let lastDay = null, html = '';
    for (const m of items) {
      const d = new Date(m.created_at);
      if (!lastDay || !sameDay(lastDay, d)) { html += `<div class="day">${sameDay(d, new Date()) ? 'Vandaag' : nlFull.format(d)}</div>`; lastDay = d; }
      if (m.k === 'n') { html += `<div class="note-card"><span class="b-who">Interne notitie · ${esc(m.author)} · ${nl.format(d)}</span>${linkify(m.body)}</div>`; continue; }
      if (m.role === 'system') { html += `<div class="event">${esc(m.content)} · ${nl.format(d)}</div>`; continue; }
      const side = m.role === 'customer' ? 'in' : 'out';
      const who = m.role === 'customer' ? c.name : m.role === 'agent' ? 'AI-assistent' : `${m.author || 'Team'}`;
      const cards = m.cards && m.cards.length ? `<div class="pcards">${m.cards.map((p) => `<div class="pcard"><img src="${esc(p.image)}" alt="" loading="lazy" width="168" height="96"><div><b>${esc(p.name)}</b><span class="muted">$${Number(p.price && p.price.usd).toFixed(2)}${p.size ? ` · ${esc(p.size)}` : ''}${p.color ? ` · ${esc(p.color)}` : ''}</span></div></div>`).join('')}</div>` : '';
      html += `<div class="b-wrap ${side} ${m.role}">${m.content ? `<div class="bubble">${linkify(m.content)}</div>` : ''}${cards}
        <div class="b-meta"><span>${esc(who)} · ${nl.format(d)}</span>${m.role === 'agent' && owner() && m.content ? `<button data-correct="${m.id}">Corrigeer</button>` : ''}</div></div>`;
      if (S.correcting === m.id) html += `<form class="correct" id="correctForm"><label>Wat had de AI moeten antwoorden?<textarea rows="3" id="correctText" required>${esc(m.content)}</textarea></label><span class="hint">Wordt opgeslagen als goedgekeurde kennis voor ${BR[c.brand].name}. De AI gebruikt dit voortaan.</span><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" type="button" id="correctCancel">Annuleren</button><button class="btn primary">Opslaan</button></div></form>`;
    }
    $('#paneMain').innerHTML = `<header class="th-head" id="thHead"></header><div class="thread" id="thread" role="log">${html}</div>
      <form class="composer ${S.mode === 'note' ? 'note' : ''}" id="cform">
        <div class="c-tabs" role="tablist"><button type="button" class="c-tab" role="tab" data-mode="reply" aria-selected="${S.mode === 'reply'}">Antwoord</button><button type="button" class="c-tab" role="tab" data-mode="note" aria-selected="${S.mode === 'note'}">Interne notitie</button>
        <span class="c-tools"><button type="button" class="btn ghost" id="canned">Standaardantwoord</button><button type="button" class="btn ghost" id="discount">Kortingscode</button></span></div>
        <div class="c-row"><textarea id="compose" rows="1" placeholder="${S.mode === 'note' ? 'Alleen zichtbaar voor het team' : `Bericht aan ${esc(String(c.name).split(' ')[0])}`}" aria-label="Bericht"></textarea><button class="send" id="sendBtn" aria-label="Versturen">${ic('send')}</button></div></form>`;
    renderHead();
    const th = $('#thread'); th.scrollTop = th.scrollHeight;
    const ta = $('#compose'); ta.value = keep;
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'; };
    ta.addEventListener('input', grow); grow();
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#cform').requestSubmit(); } });
    $$('.c-tab').forEach((b) => (b.onclick = () => { S.mode = b.dataset.mode; renderThread(); $('#compose').focus(); }));
    $('#cform').onsubmit = async (e) => {
      e.preventDefault(); const text = ta.value.trim(); if (!text) return;
      $('#sendBtn').disabled = true; ta.value = '';
      await api(S.mode === 'note' ? 'note' : 'send', { body: { id: c.id, text } });
      await loadThread(true); refresh();
    };
    const st = S.settings[c.brand] || {};
    menuFor($('#canned'), (st.canned || []).map((x) => ({ title: x.title, sub: x.body, value: x.body })), 'Nog geen standaardantwoorden. Voeg ze toe onder Beheer.', (v) => { ta.value = v; grow(); ta.focus(); });
    menuFor($('#discount'), (st.discounts || []).map((x) => ({ title: x.code, sub: x.label, value: `Here's a discount code for you: ${x.code}${x.label ? ` (${x.label})` : ''}. Just enter it at checkout.` })), 'Nog geen kortingscodes. Voeg ze toe onder Beheer.', (v) => { S.mode = 'reply'; ta.value = v; grow(); ta.focus(); });
    $$('[data-correct]').forEach((b) => (b.onclick = () => { S.correcting = +b.dataset.correct; renderThread(); }));
    if ($('#correctForm')) {
      $('#correctCancel').onclick = () => { S.correcting = null; renderThread(); };
      $('#correctForm').onsubmit = async (e) => { e.preventDefault(); await api('correct', { body: { messageId: S.correcting, answer: $('#correctText').value } }); S.correcting = null; toast('Opgeslagen als kennis'); renderThread(); };
    }
  }

  function menuFor(btn, items, emptyText, onPick) {
    btn.onclick = (e) => {
      e.stopPropagation(); closeMenus();
      const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
      m.innerHTML = items.length ? items.map((x, i) => `<button type="button" role="menuitem" data-i="${i}">${esc(x.title)}${x.sub ? `<small>${esc(String(x.sub).slice(0, 90))}</small>` : ''}</button>`).join('') : `<p class="hint" style="padding:8px 10px;margin:0">${emptyText}</p>`;
      document.body.appendChild(m);
      const r = btn.getBoundingClientRect();
      m.style.left = `${Math.min(r.left, innerWidth - 260)}px`; m.style.top = `${r.top - m.offsetHeight - 8}px`;
      $$('button', m).forEach((b) => (b.onclick = () => { onPick(items[+b.dataset.i].value); closeMenus(); }));
    };
  }
  function closeMenus() { $$('.menu').forEach((m) => m.remove()); }
  document.addEventListener('click', closeMenus);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenus(); $('#app').classList.remove('show-ctx', 'show-nav'); } });

  // Context: samenvatting, klant, orders, tags, details, eerdere tickets, privacy
  // Winkelwagen zoals de klant die had bij zijn laatste bericht.
  function cartHtml(cart) {
    if (!cart || !cart.items || !cart.items.length) return '<p class="hint">Leeg bij het laatste bericht.</p>';
    return `<ul class="cart">${cart.items.map((i) => `<li><span>${i.qty}× ${esc(i.name)}${i.variant ? `<small>${esc(i.variant)}</small>` : ''}</span>${i.price ? `<span class="mono">${esc(i.price)}</span>` : ''}</li>`).join('')}</ul>${cart.total ? `<div class="cart-total"><span>Totaal</span><span class="mono">${esc(cart.total)}</span></div>` : ''}${cart.at ? `<p class="hint" style="margin:6px 0 0">Bijgewerkt ${nl.format(new Date(cart.at))}</p>` : ''}`;
  }

  function renderCtx() {
    const { conversation: c, history } = S.data;
    const cu = S.customer[c.id];
    const tags = c.tags || [];
    let orders = c.email ? '<p class="hint">Bestellingen laden…</p>' : '<p class="hint">De klant heeft nog geen e-mailadres gegeven.</p>', profile = '';
    if (c.email && cu && cu !== 'loading') {
      if (cu.error) orders = '<p class="hint">Shopify is nu niet bereikbaar.</p>';
      else {
        profile = cu.customer ? `<dl class="kv"><dt>Klant sinds</dt><dd>${nlDay.format(new Date(cu.customer.since))} ${new Date(cu.customer.since).getFullYear()}</dd><dt>Bestellingen</dt><dd class="mono">${cu.customer.orders}</dd><dt>Totaal besteed</dt><dd class="mono">${esc(cu.customer.spent)}</dd>${cu.customer.place ? `<dt>Plaats</dt><dd>${esc(cu.customer.place)}</dd>` : ''}</dl><p style="margin:8px 0 0;font-size:12px"><a href="${esc(cu.customer.url)}" target="_blank" rel="noopener">Klant openen in Shopify</a></p>`
          : '<p class="hint">Nog geen klant in Shopify met dit e-mailadres.</p>';
        orders = cu.orders.length ? cu.orders.map((o) => `<div class="order"><div class="order-top"><b>${esc(o.name)}</b><span class="mono">${esc(o.total)}</span></div>
          <span class="muted" style="font-size:12px">${nlDay.format(new Date(o.placed))} · ${esc(o.fulfillment === 'FULFILLED' ? 'Verzonden' : o.fulfillment === 'UNFULFILLED' ? 'Nog niet verzonden' : o.fulfillment)}${o.cancelled ? ' · Geannuleerd' : ''}</span>
          <ul>${o.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          ${o.tracking.map((t) => `<span style="font-size:12px">${esc(t.carrier || 'Track & trace')}: ${t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.number || 'volgen')}</a>` : esc(t.number || '')}</span>`).join('')}
          <span class="links"><a href="${esc(o.url)}" target="_blank" rel="noopener">Openen</a><a href="${esc(o.returnUrl)}" target="_blank" rel="noopener">Retour starten</a><a href="${esc(o.refundUrl)}" target="_blank" rel="noopener">Terugbetalen</a></span></div>`).join('')
          : '<p class="hint">Geen bestellingen met dit e-mailadres.</p>';
      }
    }
    const allTags = [...new Set([...S.topics, 'unanswered', ...tags])];
    $('#paneCtx').innerHTML = `
      <section class="ctx"><h3>Samenvatting<button class="btn" id="sumBtn">${c.summary ? 'Vernieuwen' : 'Maken'}</button></h3>${c.summary ? `<p class="summary">${esc(c.summary)}</p>` : '<p class="hint">Wordt automatisch gemaakt bij doorzetten.</p>'}${c.handoff_reason ? `<p class="hint" style="margin:8px 0 0">Doorgezet: ${esc(c.handoff_reason)}${c.handoff_category ? ` (${esc(CAT_NL[c.handoff_category] || c.handoff_category)})` : ''}</p>` : ''}</section>
      <section class="ctx"><h3>Klant</h3><dl class="kv"><dt>Naam</dt><dd>${esc(c.name)}</dd><dt>E-mail</dt><dd>${c.email ? esc(c.email) : '<span class="muted">Nog niet gegeven</span>'}</dd></dl>${profile ? `<div style="margin-top:8px">${profile}</div>` : ''}</section>
      <section class="ctx"><h3>Bestellingen</h3>${orders}</section>
      <section class="ctx"><h3>Winkelwagen</h3>${cartHtml(c.cart)}</section>
      <section class="ctx"><h3>Onderwerpen</h3><div class="chips">${allTags.map((t) => `<button class="chip" data-t="${esc(t)}" aria-pressed="${tags.includes(t)}">${esc(topicName(t))}</button>`).join('')}</div></section>
      <section class="ctx"><h3>Ticket</h3><dl class="kv"><dt>Gestart</dt><dd>${nlDay.format(new Date(c.created_at))}, ${nl.format(new Date(c.created_at))}</dd><dt>Toegewezen</dt><dd>${esc(c.assigned_to || '–')}</dd><dt>Stemming</dt><dd>${esc({ positive: 'Positief', neutral: 'Neutraal', negative: 'Negatief' }[c.sentiment] || '–')}</dd><dt>Beoordeling</dt><dd>${c.csat ? `${c.csat} van 5${c.csat_comment ? ` · ${esc(c.csat_comment)}` : ''}` : '–'}</dd><dt>Gekocht</dt><dd>${c.purchased ? esc(c.order_total || 'Ja') : 'Nee'}</dd><dt>Geverifieerd</dt><dd>${c.verified_order ? `#${esc(c.verified_order)}` : '–'}</dd><dt>Pagina</dt><dd>${c.page_url ? `<a href="${esc(c.page_url)}" target="_blank" rel="noopener">${esc(c.page_url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40))}</a>` : '–'}</dd></dl></section>
      <section class="ctx"><h3>Eerdere tickets</h3>${history.length ? history.map((h) => `<button class="hist" data-id="${h.id}"><b class="mono">${BR[c.brand].code}-${h.ticket_no}</b><span>${nlDay.format(new Date(h.created_at))} · ${h.status === 'resolved' ? 'Opgelost' : 'Open'}${h.summary ? ` · ${esc(h.summary.slice(0, 80))}` : ''}</span></button>`).join('') : '<p class="hint">Geen</p>'}</section>
      ${owner() && c.email ? `<section class="ctx"><h3>Privacy</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="exp">Gegevens exporteren</button><button class="btn danger" id="del">Gegevens verwijderen</button></div></section>` : ''}`;
    $('#sumBtn').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'Bezig…'; await api('summarize', { body: { id: c.id } }); loadThread(false); };
    $$('#paneCtx .chip').forEach((b) => (b.onclick = async () => {
      const t = b.dataset.t; const next = tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t];
      await api('tags', { body: { id: c.id, tags: next } }); refresh(); loadThread(false);
    }));
    $$('#paneCtx .hist').forEach((b) => (b.onclick = () => { S.sel = b.dataset.id; S.inbox = 'active'; route(); }));
    if ($('#exp')) { $('#exp').onclick = () => exportData(c.brand, c.email); $('#del').onclick = () => eraseData(c.brand, c.email); }
  }

  async function exportData(brand, email) {
    const r = await api('export', { q: `&brand=${brand}&email=${encodeURIComponent(email)}` });
    if (!r.tickets) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }));
    a.download = `chatgegevens-${brand}-${email}.json`; a.click();
    toast(`${r.tickets.length} tickets geëxporteerd`);
  }
  async function eraseData(brand, email) {
    const typed = prompt(`Alle chats, berichten en notities van ${email} bij ${BR[brand].name} worden definitief verwijderd. Dit kan niet ongedaan worden gemaakt.\n\nTyp het e-mailadres ter bevestiging:`);
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== email.toLowerCase()) { toast('E-mailadres klopt niet, niets verwijderd'); return; }
    const r = await api('erase', { body: { brand, email, confirm: email.toLowerCase() } });
    if (r.deleted != null) { toast(`${r.deleted} tickets verwijderd`); S.sel = null; await refresh(); route(); }
  }

  // Weergaven
  function shell(title, sub, extra = '') {
    $('#paneMain').innerHTML = `<div class="view"><div class="view-inner"><div class="view-head"><button class="btn ghost back" id="openNav2" aria-label="Menu">${ic('menu')}</button><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</div><div id="vbody" class="view-inner" style="max-width:none;margin:0;width:100%"></div></div></div>`;
    $('#openNav2').onclick = () => $('#app').classList.add('show-nav');
    return $('#vbody');
  }
  const brandSeg = (key = 'setBrand', both = false) => `<div class="seg" role="group" aria-label="Merk">${(both ? [['', 'Beide']] : []).concat([['flipnsleep', "flip'nsleep"], ['bugaway', 'Bug Away']]).map(([k, l]) => `<button type="button" data-seg="${key}" data-v="${k}" aria-pressed="${S[key] === k}">${l}</button>`).join('')}</div>`;
  function bindSeg(after) { $$('[data-seg]').forEach((b) => (b.onclick = () => { S[b.dataset.seg] = b.dataset.v; after(); })); }

  async function viewAnalytics() {
    const extra = `<div class="seg" role="group" aria-label="Periode">${[7, 30, 90].map((d) => `<button type="button" data-days="${d}" aria-pressed="${S.days === d}">${d} dagen</button>`).join('')}</div>`;
    const body = shell('Analytics', `${S.brand ? BR[S.brand].name : 'Beide merken'}, laatste ${S.days} dagen`, extra);
    $$('[data-days]').forEach((b) => (b.onclick = () => { S.days = +b.dataset.days; viewAnalytics(); }));
    body.innerHTML = '<p class="hint">Laden…</p>';
    const a = await api('analytics', { q: `&days=${S.days}${S.brand ? `&brand=${S.brand}` : ''}` });
    if (S.view !== 'analytics') return;
    const rev = Object.entries(a.revenue || {}).map(([cur, v]) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: cur }).format(v)).join(' en ') || '–';
    const maxT = Math.max(1, ...a.byDay.map((d) => d.total));
    const W = 720, H = 240, pad = 28, bw = (W - pad) / a.byDay.length;
    const bars = a.byDay.map((d, i) => {
      const x = pad + i * bw + bw * 0.18, w = Math.max(2, bw * 0.64);
      const ht = (d.total / maxT) * (H - 24), ha = (d.ai / maxT) * (H - 24);
      return `<rect x="${x}" y="${H - ht}" width="${w}" height="${ht}" rx="2" fill="var(--line-2)"><title>${d.day}: ${d.total} gesprekken, ${d.ai} door AI</title></rect><rect x="${x}" y="${H - ha}" width="${w}" height="${ha}" rx="2" fill="var(--accent)"/>`;
    }).join('');
    const grid = [0.25, 0.5, 0.75, 1].map((f) => `<line x1="${pad}" x2="${W}" y1="${H - f * (H - 24)}" y2="${H - f * (H - 24)}" stroke="var(--line)"/><text x="0" y="${H - f * (H - 24) + 4}" font-size="11" fill="var(--t3)" font-family="var(--mono)">${Math.round(f * maxT)}</text>`).join('');
    const ticks = a.byDay.map((d, i) => (i % Math.ceil(a.byDay.length / 6) === 0 ? `<text x="${pad + i * bw}" y="${H + 18}" font-size="11" fill="var(--t3)" font-family="var(--mono)">${nlDay.format(new Date(d.day))}</text>` : '')).join('');
    const tmax = Math.max(1, ...a.topics.map((t) => t[1]));
    const hmax = Math.max(1, ...a.handoffReasons.map((t) => t[1]));
    body.innerHTML = `
      <div class="stats">
        <div class="stat"><span>Gesprekken</span><b>${a.conversations}</b><small>${a.purchases} met aankoop</small></div>
        <div class="stat"><span>Door AI opgelost</span><b>${pct(a.aiResolved)}</b><small>${pct(a.handoffRate)} doorgezet naar team</small></div>
        <div class="stat"><span>Reactietijd team</span><b>${a.medianTeamResponseMin == null ? '–' : a.medianTeamResponseMin < 60 ? `${Math.round(a.medianTeamResponseMin)} min` : `${(a.medianTeamResponseMin / 60).toFixed(1)} uur`}</b><small>mediaan na doorzetten</small></div>
        <div class="stat"><span>Tevredenheid</span><b>${a.csat == null ? '–' : `${a.csat.toFixed(1)}`}<span style="font-size:15px;color:var(--t3);font-weight:400"> / 5</span></b><small>${a.ratings} beoordelingen</small></div>
      </div>
      <div class="grid-2">
        <div class="panel chart"><h2>Gesprekken per dag</h2><svg viewBox="0 -8 ${W} ${H + 28}" role="img" aria-label="Gesprekken per dag">${grid}${bars}${ticks}</svg>
          <div class="legend"><span><i style="background:var(--accent)"></i>Door AI opgelost</span><span><i style="background:var(--line-2)"></i>Doorgezet naar team</span></div></div>
        <div class="panel"><h2>Meest gevraagd</h2>${a.topics.length ? `<div class="bars">${a.topics.map(([t, n]) => `<div class="bar"><span>${esc(topicName(t))}</span><span class="n">${n}</span><div class="track"><div class="fill" style="width:${(n / tmax) * 100}%"></div></div></div>`).join('')}</div>` : '<p class="hint">Nog geen onderwerpen</p>'}</div>
      </div>
      <div class="grid-2">
        <div class="panel"><h2>Omzet uit chat</h2><dl class="kv" style="grid-template-columns:160px 1fr"><dt>Omzet</dt><dd class="mono">${esc(rev)}</dd><dt>Conversie</dt><dd class="mono">${pct(a.conversion)}</dd><dt>Aankopen</dt><dd class="mono">${a.purchases}</dd></dl><p class="hint" style="margin:12px 0 0">Een aankoop telt mee als de klant binnen 30 dagen na de chat bestelt met hetzelfde e-mailadres.</p></div>
        <div class="panel"><h2>Waarom doorgezet</h2>${a.handoffReasons.length ? `<div class="bars">${a.handoffReasons.sort((x, y) => y[1] - x[1]).map(([t, n]) => `<div class="bar"><span>${esc(CAT_NL[t] || t)}</span><span class="n">${n}</span><div class="track"><div class="fill" style="width:${(n / hmax) * 100}%"></div></div></div>`).join('')}</div>` : '<p class="hint">Nog niets doorgezet</p>'}</div>
      </div>
      ${a.mail || a.social ? `<div class="grid-2">
        <div class="panel"><h2>Mail</h2><dl class="kv" style="grid-template-columns:200px 1fr"><dt>Klantmails</dt><dd class="mono">${a.mail.total}</dd><dt>Zelf beantwoord door AI</dt><dd class="mono">${a.mail.agent}</dd><dt>Beantwoord door team</dt><dd class="mono">${a.mail.team}</dd><dt>Concepten klaar</dt><dd class="mono">${a.mail.drafts}</dd><dt>Nog open</dt><dd class="mono">${a.mail.open}</dd><dt>Ruis weggefilterd</dt><dd class="mono">${a.mail.noise}</dd></dl></div>
        <div class="panel"><h2>Social</h2><dl class="kv" style="grid-template-columns:200px 1fr"><dt>Berichten en reacties</dt><dd class="mono">${a.social.total}</dd><dt>Zelf beantwoord door AI</dt><dd class="mono">${a.social.agent}${a.social.total ? ` (${pct(a.social.agent / a.social.total)})` : ''}</dd><dt>Beantwoord door team</dt><dd class="mono">${a.social.team}</dd><dt>Nog open</dt><dd class="mono">${a.social.open}</dd><dt>Genegeerd (spam, emoji)</dt><dd class="mono">${a.social.ignored}</dd><dt>Negatieve toon</dt><dd class="mono">${a.social.negative}</dd>${Object.entries(a.social.byChannel).map(([k, n]) => `<dt>${esc({ ig_dm: 'Instagram DM', ig_comment: 'Instagram reactie', fb_dm: 'Facebook bericht', fb_comment: 'Facebook reactie' }[k] || k)}</dt><dd class="mono">${n}</dd>`).join('')}</dl></div>
      </div>` : ''}`;
  }

  async function viewAI() {
    const tabs = [['knowledge', 'Kennis'], ['tone', 'Toon en grenzen'], ['rules', 'Doorzetregels'], ['test', 'Testen'], ['unanswered', 'Onbeantwoord']];
    const extra = `<div class="seg" role="tablist">${tabs.map(([k, l]) => `<button type="button" data-tab="${k}" aria-pressed="${S.aiTab === k}">${l}</button>`).join('')}</div>`;
    const body = shell('AI en kennis', 'Wat de assistent weet, hoe hij praat en wanneer hij doorzet', extra);
    $$('[data-tab]').forEach((b) => (b.onclick = () => { S.aiTab = b.dataset.tab; viewAI(); }));
    const st = () => S.settings[S.setBrand];
    if (S.aiTab === 'knowledge') {
      const rows = await api('knowledge');
      const KIND = { faq: 'Veelgestelde vraag', policy: 'Beleid', product: 'Productinfo' };
      const mine = (Array.isArray(rows) ? rows : []).filter((k) => k.brand === S.setBrand).sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
      body.innerHTML = `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">${brandSeg()}<span class="hint">De basiskennis (producten, prijzen, verzending, retour) staat in de kennisbank van het merk. Wat je hier toevoegt gaat daarboven en wint bij verschil.</span></div>
        ${owner() ? `<form class="panel form" id="kbNew"><h2>Nieuwe kennis</h2><div class="form-row"><label>Soort<select name="kind">${Object.entries(KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><span></span></div><label>Vraag of onderwerp<input name="question" required maxlength="500" placeholder="Bijv. Kan ik mijn bestelling nog wijzigen?"></label><label>Antwoord<textarea name="answer" rows="3" required maxlength="3000"></textarea></label><div><button class="btn primary">Toevoegen</button></div></form>` : ''}
        <div class="panel"><h2>${mine.filter((k) => k.status === 'pending').length ? 'Voorstellen en actieve kennis' : 'Actieve kennis'}</h2>${mine.length ? mine.map((k) => `<div class="kb-item" data-id="${k.id}"><div><div class="q">${esc(k.question)}</div><div class="meta">${k.status === 'pending' ? 'Voorstel uit een afgehandeld gesprek' : `${KIND[k.kind] || 'Kennis'}${k.decided_by ? ` · ${esc(k.decided_by)}` : ''}`}</div></div><div class="a">${esc(k.answer)}</div>
          ${owner() ? `<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${k.status === 'pending' ? '<button class="btn primary" data-k="ok">Goedkeuren</button>' : '<button class="btn" data-k="edit">Bewerken</button>'}<button class="btn ghost" data-k="no">${k.status === 'pending' ? 'Negeren' : 'Verwijderen'}</button></div>` : ''}</div>`).join('') : '<p class="hint">Nog niets voor dit merk</p>'}</div>`;
      bindSeg(viewAI);
      if ($('#kbNew')) $('#kbNew').onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target); await api('knowledge', { body: { create: true, brand: S.setBrand, kind: f.get('kind'), question: f.get('question'), answer: f.get('answer') } }); toast('Kennis toegevoegd'); viewAI(); };
      $$('.kb-item').forEach((el) => {
        const id = el.dataset.id;
        const k = mine.find((x) => String(x.id) === id);
        el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = async () => {
          if (b.dataset.k === 'ok') { await api('knowledge', { body: { id, ok: true } }); toast('Goedgekeurd'); viewAI(); }
          else if (b.dataset.k === 'no') { await api('knowledge', { body: { id, reject: true } }); viewAI(); }
          else {
            el.innerHTML = `<label style="grid-column:1/-1">Vraag<input value="${esc(k.question)}" data-f="q"></label><label style="grid-column:1/-1">Antwoord<textarea rows="4" data-f="a">${esc(k.answer)}</textarea></label><div style="grid-column:1/-1;display:flex;gap:8px"><button class="btn primary" data-s>Opslaan</button><button class="btn ghost" data-c>Annuleren</button></div>`;
            $('[data-c]', el).onclick = viewAI;
            $('[data-s]', el).onclick = async () => { await api('knowledge', { body: { edit: true, id, kind: k.kind, question: $('[data-f=q]', el).value, answer: $('[data-f=a]', el).value } }); toast('Opgeslagen'); viewAI(); };
          }
        }));
      });
    } else if (S.aiTab === 'tone') {
      const s = st();
      body.innerHTML = `${brandSeg()}<form class="panel form" id="toneForm"><label>Toon<span class="hint">Hoe de assistent klinkt. Hij antwoordt altijd in de taal van de klant.</span><textarea name="tone" rows="3">${esc(s.tone)}</textarea></label>
        <label>Grenzen<span class="hint">Wat de assistent nooit doet of belooft. Gaat voor alles.</span><textarea name="boundaries" rows="4">${esc(s.boundaries)}</textarea></label>${owner() ? '<div><button class="btn primary">Opslaan</button></div>' : ''}</form>`;
      bindSeg(viewAI);
      $('#toneForm').onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target); await save({ tone: f.get('tone'), boundaries: f.get('boundaries') }); };
    } else if (S.aiTab === 'rules') {
      const s = st();
      body.innerHTML = `${brandSeg()}<form class="panel form" id="rulesForm"><h2>Altijd doorzetten bij deze woorden</h2><label>Trefwoorden<span class="hint">Komma-gescheiden. Bevat een klantbericht een van deze woorden, dan gaat het ticket naar het team.</span><input name="kw" value="${esc((s.handoff_keywords || []).join(', '))}"></label>
        <p class="hint" style="margin:0">Daarnaast zet de AI zelf door als de klant om een mens vraagt, ontevreden is, het antwoord niet weet, bij retour en refund, en bij problemen met een bestelling.</p>
        <p class="hint" style="margin:0">Na doorzetten ziet de klant een timer van 15 minuten. Antwoordt niemand binnen die tijd, dan hoort de klant dat het antwoord per e-mail komt en krijgen jullie een melding in Telegram.</p>${owner() ? '<div><button class="btn primary">Opslaan</button></div>' : ''}</form>`;
      bindSeg(viewAI);
      $('#rulesForm').onsubmit = async (e) => {
        e.preventDefault(); const f = new FormData(e.target);
        await save({ handoff_keywords: String(f.get('kw')).split(',').map((x) => x.trim()).filter(Boolean)});
      };
    } else if (S.aiTab === 'test') {
      body.innerHTML = `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${brandSeg()}<span class="hint">Praat met de assistent zoals een klant. Er wordt niets opgeslagen en orders zijn uitgeschakeld.</span><button class="btn ghost" id="testReset" style="margin-left:auto">Opnieuw</button></div>
        <div class="test-chat"><div class="thread" id="testLog"></div><form class="composer" id="testForm"><div class="c-row"><textarea id="testText" rows="1" placeholder="Stel een vraag" aria-label="Testvraag"></textarea><button class="send" aria-label="Versturen">${ic('send')}</button></div></form></div>`;
      bindSeg(() => { S.test = []; viewAI(); });
      const draw = () => { $('#testLog').innerHTML = S.test.map((m) => m.role === 'customer' ? `<div class="b-wrap in"><div class="bubble">${linkify(m.content)}</div></div>` : `<div class="b-wrap out agent">${m.content ? `<div class="bubble">${linkify(m.content)}</div>` : ''}${m.note ? `<div class="b-meta">${esc(m.note)}</div>` : ''}</div>`).join(''); $('#testLog').scrollTop = 1e6; };
      draw();
      $('#testReset').onclick = () => { S.test = []; draw(); };
      const ta = $('#testText');
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#testForm').requestSubmit(); } });
      $('#testForm').onsubmit = async (e) => {
        e.preventDefault(); const text = ta.value.trim(); if (!text) return; ta.value = '';
        S.test.push({ role: 'customer', content: text }); S.test.push({ role: 'agent', content: '', note: 'Denkt na…' }); draw();
        const r = await api('test', { body: { brand: S.setBrand, messages: S.test.filter((m) => m.content) } });
        S.test.pop();
        const notes = [r.cards && r.cards.length ? `Toont: ${r.cards.map((c) => c.name).join(', ')}` : '', r.handoff ? `Zou doorzetten: ${r.handoff}` : ''].filter(Boolean).join(' · ');
        S.test.push({ role: 'agent', content: r.text || '', note: notes }); draw();
      };
    } else {
      const rows = await api('unanswered');
      body.innerHTML = `<div class="panel"><h2>Vragen die de AI niet kon beantwoorden</h2><p class="hint" style="margin:-4px 0 12px">Voeg het juiste antwoord toe als kennis, dan weet de assistent het de volgende keer.</p>${Array.isArray(rows) && rows.length ? rows.map((c) => `<button class="hist" data-id="${c.id}"><b><span class="mono">${tk(c)}</span> · ${esc(c.name)}</b><span>${nlDay.format(new Date(c.created_at))} · ${esc(c.summary || c.handoff_reason || '')}</span></button>`).join('') : '<p class="hint">Niets, de assistent kon tot nu toe alles beantwoorden of doorzetten om een andere reden.</p>'}</div>`;
      $$('.hist', body).forEach((b) => (b.onclick = () => { S.view = 'inbox'; S.inbox = 'active'; S.sel = b.dataset.id; route(); }));
    }
  }

  // Mail: binnengekomen mail per merk, met het concept of antwoord van de agent.
  const MAIL_CAT_NL = { 'order-status': 'Orderstatus', shipping: 'Verzending', returns: 'Retour', refund: 'Terugbetaling', product: 'Product', sizing: 'Maat', complaint: 'Klacht', 'damaged-item': 'Beschadigd', payment: 'Betaling', other: 'Overig' };
  const MAIL_ST_NL = { draft: 'Concept klaar', handoff: 'Vraag aan team', new: 'Nieuw', sent: 'Verstuurd', ignored: 'Genegeerd', noise: 'Ruis' };
  async function viewMail() {
    const mb = S.brand || S.setBrand;
    const extra = `<div class="seg" role="group" aria-label="Status">${[['todo', 'Te doen'], ['sent', 'Verstuurd'], ['ignored', 'Genegeerd'], ['noise', 'Ruis']].map(([k, l]) => `<button type="button" data-ms="${k}" aria-pressed="${S.mailStatus === k}">${l}</button>`).join('')}</div>`;
    const body = shell('Mail', `${S.brand ? BR[S.brand].name : 'Beide merken'} · info@-inbox`, extra);
    $$('[data-ms]').forEach((b) => (b.onclick = () => { S.mailStatus = b.dataset.ms; S.mailSel = null; viewMail(); }));
    body.innerHTML = '<p class="hint">Laden…</p>';
    const r = await api('mails', { q: `&status=${S.mailStatus}${S.brand ? `&brand=${S.brand}` : ''}${S.mailCat ? `&category=${S.mailCat}` : ''}` });
    if (S.view !== 'mail' || !r.rows) return;
    const linked = Object.fromEntries((r.accounts || []).map((a) => [a.brand, a]));
    const st = S.settings[mb] || {};
    const conn = ['flipnsleep', 'bugaway'].map((k) => linked[k]
      ? `<span class="chip" title="Laatst gecontroleerd ${linked[k].last_check ? when(linked[k].last_check) : 'nog niet'}"><span class="dot ${BR[k].dot}"></span>${esc(linked[k].email)}</span>`
      : owner() ? `<button class="btn" data-gconnect="${k}" type="button">Koppel Gmail ${BR[k].name}</button>` : `<span class="chip">${BR[k].name} niet gekoppeld</span>`).join('');
    body.innerHTML = `<div class="mail-top"><div class="chips">${conn}</div>
        ${owner() ? `<label class="switch"><input type="checkbox" id="autoReply" ${st.mail_autoreply ? 'checked' : ''}><span>Korte vragen zelf beantwoorden (${BR[mb].name})</span></label>` : ''}</div>
      <div class="chips" role="group" aria-label="Categorie"><button class="chip" data-mc="" aria-pressed="${!S.mailCat}">Alles</button>${r.categories.map((c) => `<button class="chip" data-mc="${c}" aria-pressed="${S.mailCat === c}">${MAIL_CAT_NL[c] || c}</button>`).join('')}</div>
      <div class="mail-grid"><div class="panel mail-list">${r.rows.length ? r.rows.map((m) => `<button class="row" data-mail="${m.id}" aria-current="${S.mailSel === m.id}">
          <span class="dot ${BR[m.brand].dot}"></span><span class="name">${esc(m.from_name || m.from_email)}</span><span class="time">${when(m.received_at)}</span>
          <span class="sub"><span class="tagline">${esc(m.subject || '(geen onderwerp)')}</span></span>
          <span class="sub"><span>${MAIL_ST_NL[m.status] || m.status}</span>${m.category ? `<span>${MAIL_CAT_NL[m.category] || m.category}</span>` : ''}${m.sentiment === 'negative' ? '<span>Ontevreden</span>' : ''}</span></button>`).join('')
        : `<div class="empty">${Object.keys(linked).length ? 'Niets in deze lijst' : 'Koppel eerst een Gmail-inbox'}</div>`}</div>
      <div class="panel mail-detail" id="mailDetail"><div class="empty">Kies een mail</div></div></div>`;
    $$('[data-mc]').forEach((b) => (b.onclick = () => { S.mailCat = b.dataset.mc; viewMail(); }));
    $$('[data-mail]').forEach((b) => (b.onclick = () => { S.mailSel = +b.dataset.mail; $$('[data-mail]').forEach((x) => x.setAttribute('aria-current', x === b)); openMail(S.mailSel); }));
    $$('[data-gconnect]').forEach((b) => (b.onclick = async () => { const x = await api('gmail_connect', { body: { brand: b.dataset.gconnect } }); if (x.url) location.href = x.url; }));
    if ($('#autoReply')) $('#autoReply').onchange = async (e) => { const save0 = S.setBrand; S.setBrand = mb; await save({ mail_autoreply: e.target.checked }); S.setBrand = save0; };
    if (S.mailSel) openMail(S.mailSel);
  }
  async function openMail(id) {
    const box = $('#mailDetail');
    box.innerHTML = '<p class="hint">Laden…</p>';
    const r = await api('mail', { q: `&id=${id}` });
    if (!r.mail || S.mailSel !== id) return;
    const m = r.mail;
    const open = ['draft', 'handoff', 'new'].includes(m.status);
    box.innerHTML = `<div class="mail-head"><b>${esc(m.subject || '(geen onderwerp)')}</b><span class="muted">${esc(m.from_name || '')} &lt;${esc(m.from_email)}&gt; · ${nlDay.format(new Date(m.received_at))}, ${nl.format(new Date(m.received_at))}${m.verified_sender ? '' : ' · afzender niet geverifieerd'}</span></div>
      ${m.reason ? `<p class="summary">${esc(m.reason)}</p>` : ''}
      <div class="mail-body">${linkify(m.body || '')}</div>
      ${r.orders && r.orders.length ? `<details class="mail-orders"><summary>${r.orders.length} bestelling${r.orders.length > 1 ? 'en' : ''} van deze klant</summary>${r.orders.map((o) => `<div class="order"><div class="order-top"><b>${esc(o.name)}</b><span class="mono">${esc(o.total)}</span></div><span class="muted" style="font-size:12px">${nlDay.format(new Date(o.placed))} · ${esc(o.fulfillment)}</span><span class="links"><a href="${esc(o.url)}" target="_blank" rel="noopener">Openen</a><a href="${esc(o.returnUrl)}" target="_blank" rel="noopener">Retour starten</a><a href="${esc(o.refundUrl)}" target="_blank" rel="noopener">Terugbetalen</a></span></div>`).join('')}</details>` : ''}
      ${open ? `<label class="mail-reply">Antwoord<span class="hint">${m.status === 'handoff' ? 'De agent wist het antwoord niet. Typ het antwoord, of antwoord in Telegram op het vastgezette bericht.' : 'Voorstel van de agent. Pas aan waar nodig; zo gaat hij de deur uit.'}</span><textarea id="mailText" rows="12">${esc(m.draft || '')}</textarea></label>
        <div class="mail-actions"><button class="btn primary" id="mailSend" type="button">Versturen</button><button class="btn" id="mailIgnore" type="button">Geen antwoord nodig</button><button class="btn ghost" id="mailNoise" type="button">Is ruis</button></div>`
      : m.draft ? `<div class="mail-sent"><span class="hint">${m.status === 'sent' ? `Verstuurd${m.handled_by ? ` door ${esc(m.handled_by === 'agent' ? 'de agent' : m.handled_by)}` : ''}${m.sent_at ? `, ${nlDay.format(new Date(m.sent_at))} ${nl.format(new Date(m.sent_at))}` : ''}` : esc(MAIL_ST_NL[m.status] || '')}</span><div class="mail-body">${linkify(m.draft)}</div></div>` : ''}`;
    if (!open) return;
    const done = (msg) => { toast(msg); S.mailSel = null; viewMail(); };
    $('#mailSend').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'Versturen…'; const x = await api('mail_send', { body: { id, text: $('#mailText').value } }); if (x.ok) done('Verstuurd'); else { e.target.disabled = false; e.target.textContent = 'Versturen'; } };
    $('#mailIgnore').onclick = async () => { const x = await api('mail_ignore', { body: { id } }); if (x.ok) done('Gemarkeerd als afgehandeld'); };
    $('#mailNoise').onclick = async () => { const x = await api('mail_noise', { body: { id } }); if (x.ok) done('Gemarkeerd als ruis'); };
  }

  // Social: DM's en reacties op Instagram en Facebook.
  const SOC_ST_NL = { draft: 'Concept klaar', handoff: 'Vraag aan team', new: 'Nieuw', replied: 'Beantwoord', ignored: 'Genegeerd' };
  async function viewSocial() {
    const sb = S.brand || S.setBrand;
    const extra = `<div class="seg" role="group" aria-label="Status">${[['all', 'Alles'], ['todo', 'Te doen'], ['replied', 'Beantwoord'], ['ignored', 'Genegeerd']].map(([k, l]) => `<button type="button" data-ss="${k}" aria-pressed="${S.socStatus === k}">${l}</button>`).join('')}</div>`;
    const body = shell('Social', `${S.brand ? BR[S.brand].name : 'Beide merken'} · Instagram en Facebook`, extra);
    $$('[data-ss]').forEach((b) => (b.onclick = () => { S.socStatus = b.dataset.ss; S.socSel = null; viewSocial(); }));
    body.innerHTML = '<p class="hint">Laden…</p>';
    const r = await api('socials', { q: `&status=${S.socStatus}${S.brand ? `&brand=${S.brand}` : ''}${S.socChannel ? `&channel=${S.socChannel}` : ''}` });
    if (S.view !== 'social' || !r.rows) return;
    const linked = Object.fromEntries((r.accounts || []).map((a) => [a.brand, a]));
    const st = S.settings[sb] || {};
    const conn = ['flipnsleep', 'bugaway'].map((k) => linked[k]
      ? `<span class="chip"><span class="dot ${BR[k].dot}"></span>${esc(linked[k].page_name || '')}${linked[k].ig_username ? ` · @${esc(linked[k].ig_username)}` : ''}</span>`
      : owner() && r.metaReady ? `<button class="btn" data-mconnect="${k}" type="button">Koppel Meta ${BR[k].name}</button>` : `<span class="chip">${BR[k].name} niet gekoppeld</span>`).join('');
    body.innerHTML = `<div class="mail-top"><div class="chips">${conn}</div>
        ${owner() ? `<label class="switch"><input type="checkbox" id="socAuto" ${st.social_autoreply !== false ? 'checked' : ''}><span>Agent antwoordt zelf (${BR[sb].name})</span></label>` : ''}</div>
      <div class="chips" role="group" aria-label="Kanaal"><button class="chip" data-sc="" aria-pressed="${!S.socChannel}">Alle kanalen</button>${Object.entries(r.channels).map(([k, l]) => `<button class="chip" data-sc="${k}" aria-pressed="${S.socChannel === k}">${l}</button>`).join('')}</div>
      <div class="mail-grid"><div class="panel mail-list">${r.rows.length ? r.rows.map((m) => `<button class="row" data-soc="${m.id}" aria-current="${S.socSel === m.id}">
          <span class="dot ${BR[m.brand].dot}"></span><span class="name">${esc(m.author_name || r.channels[m.channel])}</span><span class="time">${when(m.received_at)}</span>
          <span class="sub"><span class="tagline">${esc((m.text || '').slice(0, 90))}</span></span>
          <span class="sub"><span>${r.channels[m.channel]}</span><span>${SOC_ST_NL[m.status] || m.status}</span>${m.sentiment === 'negative' ? '<span>Ontevreden</span>' : ''}</span></button>`).join('')
        : `<div class="empty">${Object.keys(linked).length ? (S.socStatus === 'todo' ? 'Niets te doen: alles is beantwoord' : 'Niets in deze lijst') : 'Koppel eerst Meta'}</div>`}</div>
      <div class="panel mail-detail" id="socDetail"><div class="empty">Kies een bericht</div></div></div>`;
    $$('[data-sc]').forEach((b) => (b.onclick = () => { S.socChannel = b.dataset.sc; viewSocial(); }));
    $$('[data-soc]').forEach((b) => (b.onclick = () => { S.socSel = +b.dataset.soc; $$('[data-soc]').forEach((x) => x.setAttribute('aria-current', x === b)); openSocial(S.socSel); }));
    $$('[data-mconnect]').forEach((b) => (b.onclick = async () => { const x = await api('meta_connect', { body: { brand: b.dataset.mconnect } }); if (x.url) location.href = x.url; }));
    if ($('#socAuto')) $('#socAuto').onchange = async (e) => { const s0 = S.setBrand; S.setBrand = sb; await save({ social_autoreply: e.target.checked }); S.setBrand = s0; };
    if (S.socSel) openSocial(S.socSel);
  }
  async function openSocial(id) {
    const box = $('#socDetail');
    box.innerHTML = '<p class="hint">Laden…</p>';
    const r = await api('social', { q: `&id=${id}` });
    if (!r.item || S.socSel !== id) return;
    const m = r.item;
    const open = ['draft', 'handoff', 'new'].includes(m.status);
    const hist = (r.thread || []).filter((t) => t.id !== m.id).map((t) => `<div class="mail-body">${esc(t.text || '')}${t.reply ? `<div class="hint">Wij: ${esc(t.reply)}</div>` : ''}</div>`).join('');
    box.innerHTML = `<div class="mail-head"><b>${esc(m.author_name || 'Onbekend')}</b><span class="muted">${esc(r.item.channel.replace('_', ' '))} · ${nlDay.format(new Date(m.received_at))}, ${nl.format(new Date(m.received_at))}</span></div>
      ${m.reason ? `<p class="summary">${esc(m.reason)}</p>` : ''}${hist}
      <div class="mail-body">${linkify(m.text || '')}</div>
      ${m.replied_at ? `<div class="mail-sent"><span class="hint">Beantwoord door ${esc(m.handled_by === 'agent' ? 'de agent' : m.handled_by || '')}, ${nlDay.format(new Date(m.replied_at))} ${nl.format(new Date(m.replied_at))}</span><div class="mail-body">${linkify(m.reply || '')}</div></div>` : ''}
      ${open ? `<label class="mail-reply">${m.replied_at ? 'Vervolgantwoord' : 'Antwoord'}<span class="hint">${m.status === 'handoff' ? 'De agent wist het antwoord niet. Typ het antwoord, of antwoord in Telegram op het vastgezette bericht.' : 'Voorstel van de agent. Zo gaat het de deur uit.'}</span><textarea id="socText" rows="6">${m.replied_at ? '' : esc(m.reply || '')}</textarea></label>
        <div class="mail-actions"><button class="btn primary" id="socSend" type="button">Versturen</button><button class="btn" id="socIgnore" type="button">Geen antwoord nodig</button></div>` : ''}`;
    if (!open) return;
    const done = (msg) => { toast(msg); S.socSel = null; viewSocial(); };
    $('#socSend').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'Versturen…'; const x = await api('social_send', { body: { id, text: $('#socText').value } }); if (x.ok) done('Verstuurd'); else { toast(x.error || 'Versturen mislukt'); e.target.disabled = false; e.target.textContent = 'Versturen'; } };
    $('#socIgnore').onclick = async () => { const x = await api('social_ignore', { body: { id } }); if (x.ok) done('Gemarkeerd als afgehandeld'); };
  }

  async function save(patch) {
    const r = await api('settings', { body: { brand: S.setBrand, patch } });
    if (r.settings) { S.settings[S.setBrand] = r.settings; toast('Opgeslagen'); }
  }

  function listEditor(id, items, fields, addLabel) {
    const row = (it = {}) => `<div class="item ${fields.length === 3 ? 't3' : ''}">${fields.map(([k, label, type]) => type === 'area' ? `<textarea data-k="${k}" rows="2" aria-label="${label}" placeholder="${label}">${esc(it[k] ?? '')}</textarea>` : `<input data-k="${k}" ${type === 'number' ? 'type="number" min="0" max="600"' : ''} aria-label="${label}" placeholder="${label}" value="${esc(it[k] ?? '')}">`).join('')}<button type="button" class="btn ghost" data-rm aria-label="Verwijderen">Verwijderen</button></div>`;
    setTimeout(() => {
      const box = $(`#${id}`);
      const bind = () => $$('[data-rm]', box).forEach((b) => (b.onclick = () => b.closest('.item').remove()));
      bind();
      $(`#${id}-add`).onclick = () => { box.insertAdjacentHTML('beforeend', row()); bind(); };
    });
    return `<div class="list-edit" id="${id}">${items.map(row).join('')}</div><div><button type="button" class="btn" id="${id}-add">${addLabel}</button></div>`;
  }
  const readList = (id, num = []) => $$(`#${id} .item`).map((el) => Object.fromEntries($$('[data-k]', el).map((i) => [i.dataset.k, num.includes(i.dataset.k) ? Number(i.value) || 0 : i.value.trim()]))).filter((o) => Object.values(o).some((v) => v));

  function viewWidget() {
    const body = shell('Chatwidget', 'Wat klanten zien op de site');
    const s = S.settings[S.setBrand];
    body.innerHTML = `${brandSeg()}
      <form class="panel form" id="wForm"><h2>Welkomstbericht</h2><label>Eigen tekst<span class="hint">Leeg laten voor de standaardtekst. De melding dat het een AI is staat er altijd onder.</span><textarea name="welcome" rows="3" maxlength="500" placeholder="Bijv. Vragen over je bestelling of welk kussen bij je past? Ik help je graag.">${esc(s.welcome)}</textarea></label>
        <h2 style="margin-top:12px">Proactieve berichten</h2><p class="hint" style="margin:-8px 0 0">Na een aantal seconden op een pagina verschijnt een klein bericht naast de chatknop. Pagina is een deel van het adres, bijvoorbeeld /product of /checkout. "exit" toont het bericht als iemand de pagina wil verlaten.</p>
        ${listEditor('trig', s.triggers || [], [['path', 'Pagina', 'text'], ['delay', 'Seconden', 'number'], ['message', 'Bericht', 'text']], 'Bericht toevoegen')}
        <h2 style="margin-top:12px">Formulier en talen</h2><p class="hint" style="margin:-8px 0 0">De chat vraagt pas om naam en e-mailadres als een vraag naar het team gaat of bij een orderstatus, met een link naar het privacybeleid. De assistent antwoordt automatisch in de taal van de klant. Kleuren en lettertype volgen de huisstijl van ${BR[S.setBrand].name}.</p>
        ${owner() ? '<div><button class="btn primary">Opslaan</button></div>' : ''}</form>`;
    bindSeg(viewWidget);
    $('#wForm').onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target); await save({ welcome: f.get('welcome').trim(), triggers: readList('trig', ['delay']).map((t) => ({ ...t, delay: Math.max(0, Math.min(600, t.delay || 0)) })) }); };
  }

  function viewAdmin() {
    const body = shell('Beheer', 'Team, standaardantwoorden, koppelingen en privacy');
    const s = S.settings[S.setBrand];
    body.innerHTML = `
      <div class="grid-2">
        <div class="panel"><h2>Team</h2>${S.team.map((t) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)"><span class="avatar">${esc(initials(t.name))}</span><span>${esc(t.name)}</span><span class="muted" style="margin-left:auto;font-size:13px">${t.role === 'owner' ? 'Eigenaar' : 'Medewerker'}</span></div>`).join('')}
          <p class="hint" style="margin:12px 0 0">Eigenaren mogen alles. Medewerkers beantwoorden tickets, maar wijzigen geen instellingen, kennis of privacygegevens. Een nieuw teamlid: uitnodigen in Supabase en toevoegen aan ADMIN_USERS in Vercel (met ":agent" voor een medewerker).</p></div>
        <div class="panel"><h2>Koppelingen</h2><dl class="kv" style="grid-template-columns:120px 1fr">
          <dt>Shopify</dt><dd>Gekoppeld, alleen lezen (orders en klanten)</dd><dt>Telegram</dt><dd>Gekoppeld, een groep per merk</dd><dt>E-mail</dt><dd>Via Brevo, voor doorzetten en codes</dd><dt>WhatsApp</dt><dd class="muted">Niet gekoppeld</dd><dt>Helpdesk</dt><dd>Via de webhook hieronder</dd></dl>${owner() ? '<div style="margin-top:12px"><button class="btn" id="setupBtn" type="button">Koppelingen controleren</button></div><div id="setupOut" class="hint" style="margin-top:8px" aria-live="polite"></div>' : ''}</div>
      </div>
      <div style="display:flex;gap:12px;align-items:center">${brandSeg()}<span class="hint">De instellingen hieronder gelden per merk</span></div>
      <form class="panel form" id="aForm">
        <h2>Standaardantwoorden</h2>${listEditor('canned', s.canned || [], [['title', 'Titel', 'text'], ['body', 'Tekst', 'area']], 'Antwoord toevoegen')}
        <h2 style="margin-top:12px">Kortingscodes</h2><p class="hint" style="margin:-8px 0 0">Codes die je met een klik in een gesprek zet. Maak de code eerst aan in Shopify onder Kortingen.</p>${listEditor('disc', s.discounts || [], [['code', 'Code', 'text'], ['label', 'Omschrijving', 'text']], 'Code toevoegen')}
        <h2 style="margin-top:12px">Webhook</h2><label>Adres<span class="hint">Ontvangt een bericht bij een nieuw ticket, doorzetten, afhandelen en een beoordeling. Handig voor een helpdesk of Zapier.</span><input name="webhook" type="url" placeholder="https://" value="${esc(s.webhook_url)}"></label>
        ${owner() ? '<div><button class="btn primary">Opslaan</button></div>' : ''}</form>
      ${owner() ? `<form class="panel form" id="gdpr"><h2>Privacy (AVG)</h2><p class="hint" style="margin:-8px 0 0">Alle chatgegevens van een klant exporteren of definitief verwijderen, op e-mailadres.</p><div class="form-row"><label>E-mailadres<input name="email" type="email" required spellcheck="false"></label><label>Merk<select name="brand"><option value="flipnsleep">flip'nsleep</option><option value="bugaway">Bug Away</option></select></label></div><div style="display:flex;gap:8px"><button class="btn" data-g="exp">Exporteren</button><button class="btn danger" data-g="del">Verwijderen</button></div></form>` : ''}`;
    bindSeg(viewAdmin);
    if ($('#setupBtn')) $('#setupBtn').onclick = async (e) => {
      e.target.disabled = true; $('#setupOut').textContent = 'Controleren…';
      const r = await api('setup', { body: {} });
      const nm = { flipnsleep: "flip'nsleep", bugaway: 'Bug Away' };
      $('#setupOut').innerHTML = Object.entries(r).filter(([k]) => nm[k]).map(([k, v]) => `<p style="margin:0 0 6px"><b>${nm[k]}</b>: Telegram ${esc(v.telegram)} · Shopify ${esc(v.shopify)}${v.shopifyWebhook ? ` · orderwebhook ${esc(v.shopifyWebhook)}` : ''} · Brevo ${esc(v.brevo)}</p>`).join('') + (r.meta ? `<p style="margin:0">Meta-webhooks: ${esc(r.meta)}</p>` : '') + (r.metaStatus ? `<p style="margin:6px 0 0;font-size:13px">${Object.entries(typeof r.metaStatus === 'string' ? { status: r.metaStatus } : r.metaStatus).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join('<br>')}</p>` : '');
      e.target.disabled = false;
    };
    $('#aForm').onsubmit = async (e) => { e.preventDefault(); await save({ canned: readList('canned'), discounts: readList('disc'), webhook_url: e.target.webhook.value.trim() }); };
    if ($('#gdpr')) $$('#gdpr [data-g]').forEach((b) => (b.onclick = (e) => {
      e.preventDefault(); const f = new FormData($('#gdpr')); const email = String(f.get('email')).trim().toLowerCase(); if (!email) return;
      b.dataset.g === 'exp' ? exportData(f.get('brand'), email) : eraseData(f.get('brand'), email);
    }));
  }
})();
