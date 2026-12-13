import { Hono } from 'hono';
const deviceRoute = new Hono();
const TOKEN_TTL_SEC = 24 * 3600;

async function hmacSign(msg, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
export async function signDeviceToken(installationId, secret) {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SEC;
  const payload = `${installationId}.${exp}`;
  const sig = await hmacSign(payload, secret);
  return `${btoa(payload)}.${sig}`;
}
export async function verifyDeviceToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  let payload;
  try { payload = atob(parts[0]); } catch { return null; }
  const expected = await hmacSign(payload, secret);
  if (!timingSafeEqual(parts[1], expected)) return null;
  const [iid, expStr] = payload.split('.');
  const exp = parseInt(expStr, 10);
  if (!iid || !Number.isFinite(exp) || exp < Date.now() / 1000) return null;
  return { iid, exp };
}

deviceRoute.post('/device-register', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const iid = body.installation_id;
  if (typeof iid !== 'string' || iid.length < 16 || iid.length > 128 || !/^[A-Za-z0-9_-]+$/.test(iid)) {
    return c.json({ error: 'invalid installation_id' }, 400);
  }
  const token = await signDeviceToken(iid, c.env.DEVICE_TOKEN_SECRET);
  return c.json({ device_token: token, expires_in: TOKEN_TTL_SEC });
});

export default deviceRoute;
