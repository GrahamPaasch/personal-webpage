import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { rateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { dateAccepted, dateCookie } from '@/lib/datePassword';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Applications from /date. Needs the /date password cookie. Each one is stored
 * in the site DB (table date_applications on 5.8); a cron on .21 emails new
 * rows to Graham and marks them notified.
 */
let pool: Pool | null = null;
function db() {
  const conn = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!conn) throw new Error('DATABASE_URL not set');
  if (!pool) {
    const u = new URL(conn);
    const strict = String(process.env.DATABASE_SSL || '').toLowerCase() === 'strict';
    pool = new Pool({
      host: u.hostname,
      port: Number(u.port || '5432'),
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: u.pathname.replace(/^\//, ''),
      ssl: { rejectUnauthorized: strict },
      connectionTimeoutMillis: 8_000,
    });
  }
  return pool;
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra } });

export async function POST(req: Request) {
  const rl = rateLimit(req, { id: 'date:apply', limit: 5, windowMs: 10 * 60_000 });
  if (!rl.ok) return json({ error: 'too many requests' }, 429, rateLimitHeaders(rl));
  if (!dateAccepted(dateCookie(req))) return json({ error: 'locked' }, 401);

  let body: { data?: Record<string, unknown>; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'body must be JSON' }, 400);
  }
  const data = body.data && typeof body.data === 'object' ? body.data : null;
  const text = typeof body.text === 'string' ? body.text : '';
  if (!data || !text) return json({ error: 'missing data' }, 400);
  if (text.length > 60_000 || JSON.stringify(data).length > 60_000) return json({ error: 'too long' }, 413);
  // Honeypot: bots fill the hidden "website" field. Pretend success.
  if (typeof data.website === 'string' && data.website.trim()) return json({ ok: true }, 201);
  delete data.website;

  try {
    await db().query(
      'INSERT INTO date_applications (id, created_at, data, text) VALUES ($1, now(), $2, $3)',
      [randomUUID(), data, text],
    );
  } catch (e) {
    console.error('date-apply insert', e);
    return json({ error: 'storage unavailable' }, 500);
  }
  return json({ ok: true }, 201);
}
