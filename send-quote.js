// Receives the contact form and emails it to JETA through Resend.
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const out = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return out(405, { ok: false, error: 'POST only' });
  let d;
  try { d = JSON.parse(event.body || '{}'); } catch (e) { return out(400, { ok: false, error: 'bad request' }); }
  if (d.website) return out(200, { ok: true }); // honeypot: pretend success
  const name = String(d.name || '').trim().slice(0, 200);
  const email = String(d.email || '').trim().slice(0, 200);
  const phone = String(d.phone || '').trim().slice(0, 60);
  const company = String(d.company || '').trim().slice(0, 200);
  const service = String(d.service || '').trim().slice(0, 200);
  const message = String(d.message || '').trim().slice(0, 5000);
  if (!name) return out(400, { ok: false, error: 'name required' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return out(400, { ok: false, error: 'valid email required' });
  const key = process.env.RESEND_API_KEY;
  if (!key) return out(500, { ok: false, error: 'email is not configured yet' });

  const lines = [['Name', name], ['Email', email], ['Phone', phone || '-'], ['Company', company || '-'], ['Service', service || '-']];
  const text = lines.map(l => l[0] + ': ' + l[1]).join('\n') + '\n\nMessage:\n' + (message || '-');
  const html = '<table cellpadding="4">' + lines.map(l => `<tr><td><b>${l[0]}</b></td><td>${esc(l[1])}</td></tr>`).join('') +
    '</table><p><b>Message</b><br>' + esc(message || '-').replace(/\n/g, '<br>') + '</p>';
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || 'JETA Website <forms@jetamro.com>',
        to: [process.env.MAIL_TO || 'info@jetamro.com'],
        reply_to: email,
        subject: 'Website inquiry - ' + (company || name) + (service ? ' - ' + service : ''),
        text, html
      })
    });
    if (!r.ok) return out(502, { ok: false, error: 'the mail service refused it' });
    return out(200, { ok: true });
  } catch (e) {
    return out(502, { ok: false, error: 'could not reach the mail service' });
  }
};
