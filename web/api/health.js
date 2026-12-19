// Check table access without retrieving user content.
module.exports = async function health(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).end();
  }
  const revision = process.env.VERCEL_GIT_COMMIT_SHA || 'local';
  try {
    const url = new URL('/rest/v1/board_posts?select=id&limit=1', process.env.SUPABASE_URL);
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!key) throw Error('Missing configuration');
    const db = await fetch(url, {
      method: 'HEAD', headers: { apikey: key }, redirect: 'error',
      signal: AbortSignal.timeout(6000)
    });
    if (!db.ok) throw Error('Database unavailable');
    return res.status(200).json({ ok: true, database: 'connected', revision });
  } catch {
    return res.status(503).json({ ok: false, database: 'unavailable', revision });
  }
};
