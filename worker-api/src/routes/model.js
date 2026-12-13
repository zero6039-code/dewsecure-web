import { Hono } from 'hono';
import { verifyDeviceToken } from './device.js';

const modelRoute = new Hono();
const RATE_MAX_PER_DAY = 15;

async function rateLimit(c, iid) {
  const cache = caches.default;
  const key = new Request(`https://ratelimit.internal/model/${encodeURIComponent(iid)}`);
  const now = Math.floor(Date.now() / 1000);
  let count = 0, windowStart = now;
  const cached = await cache.match(key);
  if (cached) {
    try {
      const d = await cached.json();
      if (now - d.windowStart < 86400) { count = d.count; windowStart = d.windowStart; }
    } catch {}
  }
  if (count >= RATE_MAX_PER_DAY) return false;
  await cache.put(key, new Response(JSON.stringify({ count: count + 1, windowStart }), { headers: { 'Cache-Control': 'max-age=86400' } }));
  return true;
}

modelRoute.get('/download-model', async (c) => {
  const token = c.req.header('X-Device-Token');
  const payload = await verifyDeviceToken(token, c.env.DEVICE_TOKEN_SECRET);
  if (!payload) return c.json({ error: 'Unauthorized: invalid device token' }, 401);

  const allowed = await rateLimit(c, payload.iid);
  if (!allowed) return c.json({ error: 'Rate limited' }, 429);

  const type = c.req.query('type') || 'classifier'; // 'classifier' | 'phish'
  let modelFileName, metaFileName, contentType, filename;

  if (type === 'phish') {
    modelFileName = 'canary/phishscout_local.json';
    metaFileName = 'canary/phish_model_meta.json'; 
    contentType = 'application/json';
    filename = 'phishscout_local.json';
  } else {
    const isJson = (c.req.query('format') || 'onnx') === 'json';
    modelFileName = isJson ? 'canary/weights.json' : 'canary/classifier_int8.onnx';
    metaFileName = 'canary/model_meta.json';
    contentType = isJson ? 'application/json' : 'application/octet-stream';
    filename = isJson ? 'weights.json' : 'classifier_int8.onnx';
  }

  const [modelObj, metaObj] = await Promise.all([
    c.env.R2_BUCKET.get(modelFileName),
    metaFileName ? c.env.R2_BUCKET.get(metaFileName) : Promise.resolve(null)
  ]);
  if (!modelObj) return c.json({ error: 'Model not found' }, 404);

  const etag = modelObj.httpEtag;
  if (c.req.header('If-None-Match') === etag) return new Response(null, { status: 304 });

  let v = '', sha = '', sig = '';
  if (metaObj) {
    try {
      const meta = JSON.parse(await metaObj.text());
      v = meta.trainedAt || '';
      const isJsonReq = (type !== 'phish' && (c.req.query('format') || 'onnx') === 'json');
      if (isJsonReq) {
        sha = meta.jsonSha256 || '';
        sig = meta.jsonSignature || '';
      } else {
        sha = meta.sha256 || '';
        sig = meta.signature || '';
      }
    } catch {}
  }

  return new Response(modelObj.body, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(modelObj.size),
      'ETag': etag,
      'Cache-Control': 'private, no-cache',
      'Vary': 'X-Device-Token',
      'X-Model-Version': v,
      'X-Model-Sha256': sha,
      'X-Model-Signature': sig,
      'X-Model-Channel': 'canary'
    }
  });
});

export default modelRoute;
