import { Hono } from 'hono';
import { cors } from 'hono/cors';
import modelRoute from './routes/model.js';
import deviceRoute from './routes/device.js'; // 新增
import checkoutRoute from './routes/checkout.js';
import webhookRoute from './routes/webhook.js';
import cancelRoute from './routes/cancel.js';
import resumeRoute from './routes/resume.js';
import portalRoute from './routes/portal.js';
import trialRoute from './routes/trial.js';
import intelRoute from './routes/intel.js';
import handoffRoute from './routes/handoff.js';

const app = new Hono();

const ALLOWED_ORIGINS = new Set([
  'https://dewsecure.com',
  'https://www.dewsecure.com',
  'http://localhost:3000',
  'http://127.0.0.1:5500'
]);

const strictCors = cors({
  origin: (origin) => {
    if (!origin) return '*';
    if (ALLOWED_ORIGINS.has(origin)) return origin;
    if (origin.startsWith('chrome-extension://') || origin.startsWith('extension://') || origin.startsWith('moz-extension://')) return origin;
    return undefined;
  },
  allowHeaders: ['Authorization', 'Content-Type', 'stripe-signature', 'If-None-Match', 'X-Device-Token'], // 加入 X-Device-Token
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  exposeHeaders: ['ETag', 'X-Model-Version', 'X-Model-Sha256', 'X-Model-Signature', 'X-Model-Channel'],
});

const publicCors = cors({ origin: '*', allowMethods: ['GET', 'OPTIONS'] });

app.use('/api/intel/*', publicCors);
app.use('/api/intel', publicCors);
app.use('/api/*', strictCors);

app.route('/api', modelRoute);
app.route('/api', deviceRoute); // 挂载设备注册
app.route('/api', checkoutRoute);
app.route('/api', webhookRoute);
app.route('/api', cancelRoute);
app.route('/api', resumeRoute);
app.route('/api', portalRoute);
app.route('/api', trialRoute);
app.route('/api', intelRoute);
app.route('/api', handoffRoute);

export default app;
