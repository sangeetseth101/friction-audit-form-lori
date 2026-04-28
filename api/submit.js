module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  // Vercel plain functions don't auto-parse the body — read the stream manually
  const raw = await new Promise((resolve, reject) => {
    let buf = '';
    req.on('data', chunk => { buf += chunk; });
    req.on('end', () => resolve(buf));
    req.on('error', reject);
  });

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return res.status(400).json({ error: 'Invalid request' });
  }

  // Server-side honeypot check
  if (payload.b_honeypot) {
    return res.status(200).json({ status: 'ok' });
  }

  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK;
  const secret = process.env.FORM_SECRET_TOKEN;

  if (!webhookUrl || !secret) {
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  // Formula injection sanitization
  const dangerous = /^[=+\-@\t\r]/;
  const clean = {};
  for (const [key, val] of Object.entries(payload)) {
    clean[key] = typeof val === 'string' && dangerous.test(val) ? "'" + val : val;
  }

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        ...clean,
        token: secret,
        submitted_at: new Date().toISOString(),
      }),
    });

    return res.status(200).json({ status: 'success' });
  } catch {
    return res.status(500).json({ error: 'Submission failed' });
  }
};
