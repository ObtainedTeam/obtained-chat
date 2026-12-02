// Mail naar het info@-adres van het merk wanneer de agent een gesprek doorzet, via Brevo.
// Reply-to is de klant, dus vanuit de mailbox direct antwoorden kan.
const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function mailHandoff(b, c, reason, transcript) {
  const key = process.env.BREVO_API_KEY;
  if (!key) return false;
  const rows = transcript.map((m) => {
    const who = m.role === 'customer' ? esc(c.name) : m.role === 'human' ? esc(m.author || 'Team') : m.role === 'agent' ? 'AI-agent' : 'Systeem';
    return `<p style="margin:0 0 10px"><b>${who}:</b> ${esc(m.content).replace(/\n/g, '<br>')}</p>`;
  }).join('');
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
    <p><b>Klantvraag doorgezet door de chatagent van ${esc(b.name)}</b></p>
    <p>Naam: ${esc(c.name)}<br>E-mail: ${esc(c.email)}<br>Reden: ${esc(reason)}<br>Pagina: ${esc(c.page_url || '-')}</p>
    <hr>${rows}<hr>
    <p style="color:#777">Antwoord op deze mail gaat rechtstreeks naar de klant. In Telegram kun je het gesprek ook live overnemen.</p></div>`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: `${b.name} chat`, email: process.env.BREVO_SENDER_EMAIL || b.email },
      to: [{ email: b.email }],
      replyTo: { email: c.email, name: c.name },
      subject: `Chatvraag van ${c.name}: ${reason}`.slice(0, 150),
      htmlContent: html,
    }),
  });
  return r.ok;
}
