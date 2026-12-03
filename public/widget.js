/* Obtained chat widget. Insluiten met:
   <script src="https://CHAT-DOMEIN/widget.js" data-brand="flipnsleep" defer></script>
   De site luistert naar window-event "chat:add-to-cart" om producten in de winkelmand te leggen. */
(function () {
  if (window.__obtainedChat) return;
  window.__obtainedChat = true;
  var script = document.currentScript;
  var BRAND = script.getAttribute('data-brand');
  var API = script.src.replace(/\/widget\.js.*$/, '');
  var THEMES = {
    flipnsleep: { name: "flip'nsleep", ink: '#141040', accent: '#ffb022', accentInk: '#141040', soft: '#d5ebf9', bubble: '#141040', font: "Poppins, system-ui, sans-serif", privacy: 'https://www.flipnsleep.com/privacy', email: 'info@flipnsleep.com' },
    bugaway: { name: 'Bug Away', ink: '#1a2e24', accent: '#4E8065', accentInk: '#ffffff', soft: '#F0F5F2', bubble: '#2C3530', font: "'Archivo Variable', Archivo, system-ui, sans-serif", privacy: 'https://bugawaygear.com/privacy', email: 'info@bugawaygear.com' },
  };
  var T = THEMES[BRAND];
  if (!T) return;
  var KEY = 'oc_' + BRAND;
  var store = {
    get: function () { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    set: function (v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} },
    clear: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
  };
  var session = store.get();
  var msgs = [], lastId = 0, open = false, busy = false, unread = 0, pollTimer = null;

  var host = document.createElement('div');
  host.id = 'obtained-chat';
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' +
    ':host{all:initial}[hidden]{display:none!important}*{box-sizing:border-box;font-family:' + T.font + '}' +
    '.fab{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:250;width:60px;height:60px;border-radius:50%;border:0;cursor:pointer;background:' + T.ink + ';color:#fff;display:grid;place-items:center;box-shadow:0 10px 30px rgba(0,0,0,.25);transition:transform .2s}' +
    '.fab:hover{transform:translateY(-2px)}.fab:focus-visible,button:focus-visible,a:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid ' + T.accent + ';outline-offset:2px}' +
    '.badge{position:absolute;top:-2px;right:-2px;min-width:22px;height:22px;border-radius:11px;background:' + T.accent + ';color:' + T.accentInk + ';font:700 12px/22px system-ui;padding:0 6px}' +
    '.panel{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(max(16px,env(safe-area-inset-bottom)) + 72px);z-index:2147483000;width:380px;max-width:calc(100vw - 32px);height:min(620px,calc(100dvh - 120px));background:#fff;color:#1d1d1f;border-radius:22px;box-shadow:0 24px 70px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;font-size:15px;line-height:1.45}' +
        '@media (max-width:520px){.panel{right:0;left:0;bottom:0;width:100%;max-width:100%;height:100dvh;border-radius:0}.fab.is-open{display:none}}' +
    '.head{background:' + T.ink + ';color:#fff;padding:16px 18px;display:flex;align-items:center;gap:12px}' +
    '.head b{display:block;font-size:16px}.head small{opacity:.8;font-size:12.5px}.head .new{margin-left:auto;background:rgba(255,255,255,.14);border:0;color:#fff;border-radius:16px;padding:0 12px;height:32px;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}.head .new:hover{background:rgba(255,255,255,.24)}.head .x{background:none;border:0;color:#fff;width:40px;height:40px;border-radius:50%;cursor:pointer;font-size:22px}' +
    '.dot{width:10px;height:10px;border-radius:50%;background:#3ddc84;flex:none}' +
    '.log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;background:' + T.soft + '33;overscroll-behavior:contain}' +
    '.m{max-width:85%;padding:10px 14px;border-radius:18px;white-space:pre-wrap;word-wrap:break-word}' +
    '.m a{color:inherit;text-decoration:underline}' +
    '.m.customer{align-self:flex-end;background:' + T.bubble + ';color:#fff;border-bottom-right-radius:6px}' +
    '.m.agent,.m.human{align-self:flex-start;background:#fff;border:1px solid rgba(0,0,0,.08);border-bottom-left-radius:6px}' +
    '.who{display:block;font-size:11.5px;font-weight:600;opacity:.6;margin-bottom:2px}' +
    '.m.human .who{color:' + T.accent + ';opacity:1;filter:brightness(.8)}' +
    '.m.system{align-self:center;background:none;font-size:12.5px;color:#666;text-align:center;padding:2px 8px}' +
    '.log>*{flex-shrink:0}.cards{align-self:stretch;display:flex;gap:10px;overflow-x:auto;padding-bottom:4px}' +
    '.card{flex:0 0 220px;background:#fff;border:1px solid rgba(0,0,0,.08);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}' +
    '.card img{width:100%;height:140px;object-fit:cover;background:' + T.soft + '}' +
    '.card .b{padding:10px 12px;display:flex;flex-direction:column;gap:4px;flex:1}.card .n{font-weight:600;font-size:14px}.card .s{font-size:12.5px;color:#555}' +
    '.card .p{font-weight:700}.card .p s{font-weight:400;color:#888;margin-left:6px}' +
    '.card .acts{display:flex;gap:6px;margin-top:auto;padding-top:6px}' +
    '.btn{flex:1;white-space:nowrap;min-height:40px;border-radius:20px;border:0;cursor:pointer;font-weight:600;font-size:13.5px;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;padding:0 12px}' +
    '.btn.pri{background:' + T.accent + ';color:' + T.accentInk + '}.btn.sec{background:#fff;color:' + T.ink + ';box-shadow:inset 0 0 0 1.5px ' + T.ink + '33}' +
    '.typing{align-self:flex-start;padding:12px 14px;background:#fff;border-radius:18px;border:1px solid rgba(0,0,0,.08)}' +
    '.typing i{display:inline-block;width:7px;height:7px;margin:0 2px;border-radius:50%;background:#999;animation:b 1s infinite}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}' +
    '@keyframes b{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-4px);opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.typing i{animation:none}.fab{transition:none}}' +
    '.foot{border-top:1px solid rgba(0,0,0,.08);padding:10px;display:flex;gap:8px;align-items:flex-end;background:#fff}' +
    'textarea{flex:1;resize:none;border:1.5px solid rgba(0,0,0,.15);border-radius:16px;padding:10px 12px;font-size:15px;max-height:120px;min-height:44px;color:#1d1d1f;background:#fff}' +
    '.send{width:44px;height:44px;border-radius:50%;border:0;background:' + T.ink + ';color:#fff;cursor:pointer;flex:none;display:grid;place-items:center}.send:disabled{opacity:.4;cursor:default}' +
    '.ai{background:' + T.soft + ';border-radius:14px;padding:10px 12px;font-size:13.5px;color:#333}' +
    'label{font-size:13px;font-weight:600;color:#333;display:flex;flex-direction:column;gap:4px}' +
    'input{min-height:46px;border:1.5px solid rgba(0,0,0,.15);border-radius:12px;padding:0 12px;font-size:16px;color:#1d1d1f;background:#fff}' +
    '.err{color:#b3261e;font-size:13px;min-height:1em}.fine{font-size:12px;color:#666}.fine a{color:inherit}' +
    '.nudge{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(max(16px,env(safe-area-inset-bottom)) + 72px);z-index:250;max-width:260px;background:#fff;color:#1d1d1f;border-radius:16px;padding:12px 36px 12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.18);font-size:14px;line-height:1.4;cursor:pointer;border:0;text-align:left;animation:nin .25s ease-out}' +
    '.nudge .nx{position:absolute;top:6px;right:6px;width:28px;height:28px;border:0;background:none;color:#888;font-size:18px;cursor:pointer;border-radius:50%}' +
    '@keyframes nin{from{opacity:0;transform:translateY(6px)}}@media (prefers-reduced-motion:reduce){.nudge{animation:none}}' +
    '.rate{align-self:stretch;background:#fff;border:1px solid rgba(0,0,0,.08);border-radius:16px;padding:12px 14px;text-align:center;font-size:14px}' +
    '.rate .stars{display:flex;justify-content:center;gap:4px;margin-top:8px}.rate .stars button{width:40px;height:40px;border:0;background:none;font-size:24px;line-height:1;cursor:pointer;color:#c7c7cc;border-radius:50%}' +
    '.rate .stars button:hover,.rate .stars button.on{color:' + T.accent + '}' +
    '.timer{display:flex;align-items:center;gap:10px;padding:10px 14px;background:' + T.soft + ';color:' + T.ink + ';font-size:13.5px;border-top:1px solid rgba(0,0,0,.06)}' +
    '.timer b{font-variant-numeric:tabular-nums;font-size:15px}.timer .bar{flex:1;height:4px;border-radius:2px;background:rgba(0,0,0,.1);overflow:hidden}.timer .bar i{display:block;height:100%;background:' + T.ink + ';transform-origin:left;transition:transform 1s linear}' +
    '@media (prefers-reduced-motion:reduce){.timer .bar i{transition:none}}' +
    '.contact{align-self:stretch;background:#fff;border:1px solid rgba(0,0,0,.08);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px}' +
    '.contact p{margin:0;font-size:14px}' +
    '.start{min-height:48px;border-radius:24px;border:0;background:' + T.ink + ';color:#fff;font-weight:600;font-size:15px;cursor:pointer}' +
    '</style>' +
    '<button class="fab" type="button" aria-label="Chat with ' + T.name + '" aria-expanded="false"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span class="badge" hidden></span></button>' +
    '<div class="nudge" role="button" tabindex="0" hidden><span class="nt"></span><button class="nx" type="button" aria-label="Dismiss">\u00d7</button></div>' +
    '<section class="panel" role="dialog" aria-label="' + T.name + ' chat" hidden>' +
    '<div class="head"><span class="dot" aria-hidden="true"></span><div><b>' + T.name + ' support</b><small class="sub">AI assistant \u00b7 team on standby</small></div><button class="new" type="button" hidden>New question</button><button class="x" type="button" aria-label="Close chat">\u00d7</button></div>' +
    '<div class="log" role="log" aria-live="polite"></div>' +
    '<div class="timer" role="status" hidden></div>' +
    '<form class="foot"><textarea rows="1" aria-label="Type your message" placeholder="Type your message\u2026" maxlength="1500"></textarea><button class="send" type="submit" aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg></button></form>' +
    '</section>';

  var $ = function (s) { return root.querySelector(s); };
  var fab = $('.fab'), panel = $('.panel'), timerEl = $('.timer'), log = $('.log'), foot = $('.foot'), ta = $('textarea'), badge = $('.badge'), sub = $('.sub'), newBtn = $('.new'), ticket = null, nudge = $('.nudge'), status = null, rated = false;

  function fv(f, n) { return f.querySelector('[name="' + n + '"]'); }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rich(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }
  function cur() { var c = String(window.__shopCurrency || 'usd').toLowerCase(); return c === 'cad' ? 'cad' : 'usd'; }
  function money(p) { if (!p) return ''; var c = cur(); if (p[c] == null) c = 'usd'; return '$' + Number(p[c]).toFixed(2) + (c === 'cad' ? ' CAD' : ''); }

  function cardHtml(c) {
    var ready = c.type === 'bundle' || ((!c.sizes || c.size) && (!c.colors || c.color));
    var opt = [c.size, c.color].filter(Boolean).join(' \u00b7 ');
    return '<div class="card"><img src="' + esc(c.image) + '" alt="" loading="lazy" width="220" height="140"><div class="b">' +
      '<span class="n">' + esc(c.name) + '</span>' + (c.short ? '<span class="s">' + esc(c.short) + '</span>' : '') +
      (opt ? '<span class="s">' + esc(opt) + '</span>' : '') +
      '<span class="p">' + money(c.price) + (c.compareAt ? '<s>' + money(c.compareAt) + '</s>' : '') + '</span>' +
      '<div class="acts"><a class="btn sec" href="' + esc(c.url) + '">View</a>' +
      (ready ? '<button class="btn pri" type="button" data-add=\'' + esc(JSON.stringify({ id: c.id, type: c.type, size: c.size, color: c.color })) + '\'>Add to cart</button>'
        : '<a class="btn pri" href="' + esc(c.url) + '">Choose size</a>') +
      '</div></div></div>';
  }

  function render() {
    var html = '';
    msgs.forEach(function (m) {
      if (m.role === 'system') { html += '<div class="m system">' + esc(m.content) + '</div>'; return; }
      var who = m.role === 'agent' ? 'AI assistant' : m.role === 'human' ? (m.author || 'Team') + ' \u00b7 ' + T.name + ' team' : '';
      if (m.content) html += '<div class="m ' + m.role + '">' + (who ? '<span class="who">' + esc(who) + '</span>' : '') + rich(m.content) + '</div>';
      if (m.cards && m.cards.length) html += '<div class="cards">' + m.cards.map(cardHtml).join('') + '</div>';
    });
    if (status === 'resolved' && !rated) html += '<div class="rate">How did we do?<div class="stars">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-rate="' + n + '" aria-label="' + n + ' of 5">\u2605</button>'; }).join('') + '</div></div>';
    if (status === 'resolved' && rated === 'just') html += '<div class="m system">Thanks for your feedback.</div>';
    if (needContact) html += '<form class="contact" novalidate><p>So the team can reply, please leave your name and email.</p>' +
      '<label>Your name<input name="name" autocomplete="name" required maxlength="80"></label>' +
      '<label>Email address<input name="email" type="email" autocomplete="email" inputmode="email" spellcheck="false" required maxlength="200"></label>' +
      '<div class="err" aria-live="polite"></div><button class="start" type="submit">Send to the team</button>' +
      '<p class="fine">We only use these to answer your question. See our <a href="' + T.privacy + '" target="_blank" rel="noopener">privacy policy</a>.</p></form>';
    if (busy) html += '<div class="typing" aria-label="Assistant is typing"><i></i><i></i><i></i></div>';
    // Een half ingevuld formulier niet wissen bij een poll.
    var oldForm = log.querySelector('.contact'), keep = oldForm ? { n: fv(oldForm, 'name').value, e: fv(oldForm, 'email').value, f: oldForm.contains(root.activeElement) ? root.activeElement.getAttribute('name') : null } : null;
    log.innerHTML = html;
    var nf = log.querySelector('.contact');
    if (nf && keep) { fv(nf, 'name').value = keep.n; fv(nf, 'email').value = keep.e; if (keep.f) fv(nf, keep.f).focus(); }
    log.scrollTop = log.scrollHeight;
  }

  function add(list) {
    var fresh = 0;
    (list || []).forEach(function (m) {
      if (m.id && msgs.some(function (x) { return x.id === m.id; })) return;
      // Eigen bericht dat al als voorlopige kopie in beeld staat: die kopie vervangen, niet dubbel tonen.
      if (m.role === 'customer') msgs = msgs.filter(function (x) { return !(x.id === 0 && x.role === 'customer' && x.content === m.content); });
      msgs.push(m); if (m.id > lastId) lastId = m.id; if (m.role !== 'customer') fresh++;
    });
    if (fresh && !open) { unread += fresh; badge.textContent = unread; badge.hidden = false; }
    render();
  }

  var mode = 'agent', needContact = false, deadline = null, skew = 0, tick = null;
  function cart() { try { return typeof window.__chatCart === 'function' ? window.__chatCart() : null; } catch (e) { return null; } }
  function handoff(r) {
    if (!r) return;
    if (r.now) skew = new Date(r.now).getTime() - Date.now();
    var nc = Boolean(r.needContact); if (nc !== needContact) { needContact = nc; render(); if (nc && open) setTimeout(function () { var i = log.querySelector('.contact input'); if (i) i.focus(); }, 50); }
    deadline = r.deadline ? new Date(r.deadline).getTime() : null;
    drawTimer();
  }
  function drawTimer() {
    clearTimeout(tick);
    if (!deadline) { timerEl.hidden = true; return; }
    var left = deadline - (Date.now() + skew);
    if (left <= 0) { timerEl.hidden = true; deadline = null; poll(); return; }
    var sec = Math.ceil(left / 1000), mm = Math.floor(sec / 60), ss = sec % 60;
    timerEl.hidden = false;
    timerEl.innerHTML = '<span>A team member will reply within <b>' + mm + ':' + (ss < 10 ? '0' : '') + ss + '</b></span><span class="bar" aria-hidden="true"><i style="transform:scaleX(' + (left / 900000).toFixed(4) + ')"></i></span>';
    tick = setTimeout(drawTimer, 1000);
  }
  function setTicket(t) { if (t) ticket = t; }
  function setMode(m) { if (m) mode = m; sub.textContent = (mode === 'human' ? 'Chatting with the ' + T.name + ' team' : 'AI assistant \u00b7 team on standby') + (ticket ? ' \u00b7 ' + ticket : ''); }
  function useSession(s2) { status = null; rated = false; session = { id: s2.id, token: s2.token }; store.set(session); setTicket(s2.ticket); newBtn.hidden = false; setMode(); schedule(); }

  function req(path, opts) {
    return fetch(API + path, opts).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); });
  }

  function poll() {
    if (!session) return;
    req('/api/poll?id=' + encodeURIComponent(session.id) + '&token=' + encodeURIComponent(session.token) + '&after=' + lastId)
      .then(function (r) { setTicket(r.ticket); var ch = r.status !== status || (r.rated && !rated); status = r.status; if (r.rated && !rated) rated = true; if (ch && !(r.messages || []).length) render(); add(r.messages); setMode(r.mode); handoff(r); })
      .catch(function (e) { if (e && e.error === 'session') { store.clear(); session = null; msgs = []; lastId = 0; needContact = false; deadline = null; drawTimer(); greet(); } });
  }
  function schedule() { clearInterval(pollTimer); if (session) pollTimer = setInterval(poll, open ? 3000 : 20000); }

  // Zonder ticket: alleen de begroeting tonen. Het ticket ontstaat pas bij het eerste bericht.
  var greeting = null;
  function greet() { if (session || msgs.length) return render(); msgs = [{ id: 0, role: 'agent', content: greeting || 'Hi! I\'m the ' + T.name + ' AI assistant. Just so you know: I\'m an AI, not a person. If I can\'t help, I\'ll pass you to the team.\n\nWhat can I do for you?' }]; render(); }

  function toggle(v) {
    nudge.hidden = true;
    open = v; panel.hidden = !v; fab.classList.toggle('is-open', v); fab.setAttribute('aria-expanded', String(v));
    if (v) { unread = 0; badge.hidden = true; if (session) { render(); poll(); } else greet(); setTimeout(function () { ta.focus(); }, 50); }
    else fab.focus();
    schedule();
  }
  fab.addEventListener('click', function () { toggle(!open); });
  $('.x').addEventListener('click', function () { toggle(false); });
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) toggle(false); });

  newBtn.addEventListener('click', function () {
    if (!session || busy) return;
    newBtn.disabled = true;
    req('/api/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brand: BRAND, previous: session, page: location.href, cart: cart() }) })
      .then(function (r) { useSession(r); needContact = false; deadline = null; drawTimer(); msgs.push({ id: 0, role: 'system', content: 'New ticket ' + r.ticket + ' started.' }); add(r.messages); ta.focus(); })
      .catch(function () {})
      .then(function () { newBtn.disabled = false; });
  });

  function send() {
    var text = ta.value.trim();
    if (!text || busy) return;
    ta.value = ''; ta.style.height = '';
    var temp = { id: 0, role: 'customer', content: text };
    msgs.push(temp); busy = true; render();
    var ready = session ? Promise.resolve() : req('/api/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brand: BRAND, page: location.href, cart: cart() }) })
      .then(function (r) { useSession(r); msgs = msgs.filter(function (m) { return m.id || m === temp; }); add(r.messages); msgs = msgs.filter(function (m) { return m !== temp; }); msgs.push(temp); render(); });
    ready.then(function () { return req('/api/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: session.id, token: session.token, text: text, cart: cart() }) }); })
      .then(function (r) { msgs = msgs.filter(function (m) { return m !== temp; }); busy = false; if (r.session) useSession(r.session); add(r.messages); setMode(r.mode); handoff(r); })
      .catch(function (x) { busy = false; msgs.push({ id: 0, role: 'system', content: (x && x.error && x.error.length > 12 ? x.error : 'Message not sent. Please try again or email ' + T.email + '.') }); render(); });
  }
  foot.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; });

  log.addEventListener('submit', function (e) {
    var f = e.target.closest('.contact'); if (!f) return;
    e.preventDefault();
    var err = f.querySelector('.err'), btn = f.querySelector('.start');
    var name = fv(f, 'name').value.trim(), email = fv(f, 'email').value.trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Please enter your name and a valid email address.'; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = 'Sending\u2026';
    req('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: session.id, token: session.token, name: name, email: email }) })
      .then(function (r) { needContact = false; add(r.messages); setMode(r.mode); handoff(r); ta.focus(); })
      .catch(function (x) { err.textContent = (x && x.error) || 'Something went wrong. Please email ' + T.email + '.'; btn.disabled = false; btn.textContent = 'Send to the team'; });
  });

  log.addEventListener('click', function (e) {
    var rb = e.target.closest('[data-rate]');
    if (rb && session) {
      var score = +rb.getAttribute('data-rate');
      req('/api/rate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: session.id, token: session.token, score: score }) }).catch(function () {});
      rated = 'just'; render(); return;
    }
    var b = e.target.closest('[data-add]');
    if (!b) return;
    var d = JSON.parse(b.getAttribute('data-add'));
    window.dispatchEvent(new CustomEvent('chat:add-to-cart', { detail: d }));
    b.textContent = 'Added \u2713'; b.disabled = true;
  });

  if (session) { newBtn.hidden = false; poll(); schedule(); }

  // Proactieve berichten per pagina (instelbaar in het dashboard), hooguit één keer per bezoek.
  var NKEY = 'oc_nudged_' + BRAND, timers = [], lastPath = null;
  function nudged() { try { return sessionStorage.getItem(NKEY); } catch (e) { return '1'; } }
  function showNudge(msg) {
    if (open || nudged() || !msg) return;
    try { sessionStorage.setItem(NKEY, '1'); } catch (e) {}
    nudge.querySelector('.nt').textContent = msg; nudge.hidden = false;
  }
  nudge.addEventListener('click', function (e) { if (e.target.closest('.nx')) { nudge.hidden = true; return; } nudge.hidden = true; toggle(true); });
  nudge.addEventListener('keydown', function (e) { if (e.key === 'Enter') { nudge.hidden = true; toggle(true); } });
  fetch(API + '/api/config?brand=' + BRAND).then(function (r) { return r.json(); }).then(function (c) {
    if (c && c.greeting) { greeting = c.greeting; if (!session && msgs.length === 1 && !msgs[0].id) { msgs = []; greet(); } }
    var trig = (c && c.triggers) || [];
    function arm() {
      if (location.pathname === lastPath) return;
      lastPath = location.pathname; timers.forEach(clearTimeout); timers = [];
      trig.forEach(function (t) {
        if (!t || !t.message) return;
        if (t.path === 'exit') return;
        if (t.path && location.pathname.indexOf(t.path) === -1) return;
        timers.push(setTimeout(function () { showNudge(t.message); }, Math.max(0, +t.delay || 0) * 1000));
      });
    }
    arm(); setInterval(arm, 1000);
    var exit = trig.filter(function (t) { return t && t.path === 'exit' && t.message; })[0];
    if (exit) document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 0) showNudge(exit.message); });
  }).catch(function () {});
})();
