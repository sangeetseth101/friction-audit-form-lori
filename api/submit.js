module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  let payload;
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid request' });
  }

  // Server-side honeypot check (#7)
  if (payload.b_honeypot) {
    return res.status(200).json({ status: 'ok' });
  }

  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK;
  const secret = process.env.FORM_SECRET_TOKEN;

  if (!webhookUrl || !secret) {
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  // Formula injection sanitization (#4)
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
