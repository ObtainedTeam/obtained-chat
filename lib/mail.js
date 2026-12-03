// Mail naar het info@-adres van het merk wanneer de agent een gesprek doorzet, via Brevo.
// Reply-to is de klant, dus vanuit de mailbox direct antwoorden kan.
export const ticketCode = (b, c) => `${b.ticketPrefix}-${c.ticket_no ?? '?'}`;
const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function mailHandoff(b, c, reason, transcript) {
  const key = b.brevoKey();
  if (!key) return false;
  const rows = transcript.map((m) => {
    const who = m.role === 'customer' ? esc(c.name) : m.role === 'human' ? esc(m.author || 'Team') : m.role === 'agent' ? 'AI-agent' : 'Systeem';
    return `<p style="margin:0 0 10px"><b>${who}:</b> ${esc(m.content).replace(/\n/g, '<br>')}</p>`;
  }).join('');
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
    <p><b>Ticket ${esc(ticketCode(b, c))}: klantvraag doorgezet door de chatagent van ${esc(b.name)}</b></p>
    <p>Naam: ${esc(c.name)}<br>E-mail: ${esc(c.email)}<br>Reden: ${esc(reason)}<br>Pagina: ${esc(c.page_url || '-')}${c.cart && c.cart.items && c.cart.items.length ? `<br>Winkelwagen: ${c.cart.items.map((i) => esc(`${i.qty}× ${i.name}${i.variant ? ` (${i.variant})` : ''}`)).join(', ')}${c.cart.total ? ` (${esc(c.cart.total)})` : ''}` : ''}</p>${c.summary ? `<p><b>Samenvatting:</b> ${esc(c.summary)}</p>` : ''}
    <hr>${rows}<hr>
    <p style="color:#777">Antwoord op deze mail gaat rechtstreeks naar de klant. In Telegram kun je het gesprek ook live overnemen.</p></div>`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: `${b.name} chat`, email: b.email },
      to: [{ email: b.email }],
      replyTo: { email: c.email, name: c.name },
      subject: `[${ticketCode(b, c)}] Chatvraag van ${c.name}: ${reason}`.slice(0, 150),
      htmlContent: html,
    }),
  });
  if (!r.ok) console.error('brevo', b.key, r.status, (await r.text()).slice(0, 300));
  return r.ok;
}

// Eenmalige code voor het bekijken van een orderstatus, naar het e-mailadres dat op de order staat.
export async function mailCode(b, to, orderNum, code) {
  const key = b.brevoKey();
  if (!key) return false;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:480px">
    <p>Hi,</p>
    <p>Someone asked the ${esc(b.name)} chat assistant for the status of order #${esc(orderNum)}. To confirm it's you, enter this code in the chat:</p>
    <p style="font-size:30px;font-weight:bold;letter-spacing:6px;margin:20px 0">${esc(code)}</p>
    <p>The code is valid for 15 minutes. Didn't ask for this? You can ignore this email; nobody can see your order without this code.</p>
    <p>${esc(b.name)}</p></div>`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: b.name, email: b.email },
      to: [{ email: to }],
      subject: `Your ${b.name} verification code: ${code}`,
      htmlContent: html,
    }),
  });
  if (!r.ok) console.error('brevo', b.key, r.status, (await r.text()).slice(0, 300));
  return r.ok;
}
