// GET: newest wishes. POST: add one. DELETE: remove one (its writer, or you with ADMIN_KEY).
// Storage: Upstash Redis. Vercel sets these variables when you connect the database.
const crypto = require('crypto');
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const SHOWN = 120;          // lanterns in the sky at once
const PER_10_MIN = 5;       // wishes per visitor
const BLOCKED = ['fuck\\w*', 'shit\\w*', 'bitch\\w*', 'cunt\\w*', 'nigg\\w*', 'fag\\w*', 'rape\\w*', 'porn\\w*', 'kys', 'kill yourself', 'chuti?ya\\w*', 'madarchod\\w*', 'b[eh]+nchod\\w*',
  ...(process.env.BLOCKED_WORDS || '').split(',').map(w => w.trim()).filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))];
const RUDE = new RegExp(`\\b(${BLOCKED.join('|')})\\b`, 'i');
const LINK = /https?:|www\.|\b[\w-]+\.(com|net|org|io|xyz|in|co|me|app|shop|ru)\b|\S+@\S+|(\d[\s-]?){8,}/i;

const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const pick = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);

async function redis(...commands) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(commands) });
  if (!r.ok) throw new Error('database answered ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

module.exports = async (req, res) => {
  const no = (code, error) => res.status(code).json({ error });
  if (!URL_ || !TOKEN) return no(503, 'The wish database is not connected yet.');
  try {
    if (req.method === 'GET') {
      const [ids, total] = await redis(['ZREVRANGE', 'wish:order', 0, SHOWN - 1], ['ZCARD', 'wish:order']);
      const rows = ids.length ? (await redis(['HMGET', 'wish:all', ...ids]))[0] : [];
      const wishes = rows.filter(Boolean).map(s => { const { keyHash, ...w } = JSON.parse(s); return w; });
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=5');
      return res.status(200).json({ wishes, total });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const id = String(body.id || ''), key = String(body.key || '');
    if (!/^w[a-z0-9]{12}$/.test(id)) return no(400, 'That wish could not be read. Please try again.');

    if (req.method === 'POST') {
      const text = clean(body.text, 120), name = clean(body.name, 24);
      if (!text || key.length < 16) return no(400, 'Write a wish first.');
      if (LINK.test(text + ' ' + name)) return no(400, 'Links, emails and phone numbers can’t go on a lantern.');
      if (RUDE.test(text) || RUDE.test(name)) return no(400, 'Let’s keep the sky kind. Please reword your wish.');
      const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0];
      const slot = 'wish:rate:' + sha(ip + TOKEN).slice(0, 24) + ':' + Math.floor(Date.now() / 600000);
      const [n] = await redis(['INCR', slot], ['EXPIRE', slot, 600]);
      if (n > PER_10_MIN) return no(429, 'That’s a lot of lanterns! Try again in ten minutes.');
      const at = Date.now();
      const wish = { id, text, name, shape: pick(body.shape, 4), pal: pick(body.pal, 5), at, keyHash: sha(key) };
      const [fresh] = await redis(['HSETNX', 'wish:all', id, JSON.stringify(wish)]);
      if (!fresh) return no(409, 'That lantern is already lit.');
      await redis(['ZADD', 'wish:order', at, id]);
      return res.status(201).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      const [saved] = await redis(['HGET', 'wish:all', id]);
      if (!saved) return res.status(200).json({ ok: true });
      const admin = process.env.ADMIN_KEY && same(key, process.env.ADMIN_KEY);
      if (!admin && sha(key) !== JSON.parse(saved).keyHash) return no(403, 'Only the person who lit this lantern can take it down.');
      await redis(['HDEL', 'wish:all', id], ['ZREM', 'wish:order', id]);
      return res.status(200).json({ ok: true });
    }
    return no(405, 'Not allowed.');
  } catch (e) {
    console.error(e);
    return no(500, 'The sky is busy. Please try again in a moment.');
  }
};
