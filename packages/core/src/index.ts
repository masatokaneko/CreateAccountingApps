import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { getEnv } from './config/env.js';
import type { AppEnv } from './api/types.js';
import { errorMiddleware } from './api/middleware/error.js';
import { authMiddleware } from './api/middleware/auth.js';
import { rbacMiddleware } from './api/middleware/rbac.js';
import { auditMiddleware } from './api/middleware/audit.js';
import { rateLimitMiddleware } from './api/middleware/rate-limit.js';
import { securityHeadersMiddleware } from './api/middleware/security-headers.js';
import { authRoutes } from './api/routes/auth.js';
import { journalRoutes } from './api/routes/journals.js';
import { accountRoutes } from './api/routes/accounts.js';
import { reportRoutes } from './api/routes/reports.js';
import { aiRoutes } from './api/routes/ai.js';
import { userRoutes } from './api/routes/users.js';
import { apiKeyRoutes } from './api/routes/api-keys.js';
import { auditLogRoutes } from './api/routes/audit-logs.js';
import { rbacRoutes } from './api/routes/rbac.js';
import { pluginRoutes } from './api/routes/plugins.js';
import { documentRoutes } from './api/routes/documents.js';
import { taxClassRoutes } from './api/routes/tax-classes.js';
import { currencyRoutes } from './api/routes/currencies.js';
import { tagRoutes } from './api/routes/tags.js';
import { entityTagRoutes } from './api/routes/entity-tags.js';
import { fiscalPeriodRoutes } from './api/routes/fiscal-periods.js';
import { masterRoutes } from './api/routes/master.js';
import { healthRoutes } from './api/routes/health.js';
import { systemRoutes } from './api/routes/system.js';
import { loadModules } from './module-support/loader.js';
import config from './accounting.config.js';

const env = getEnv();

const app = new Hono<AppEnv>();

app.use('*', securityHeadersMiddleware);
app.use('*', cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use('*', async (c, next) => {
  c.set('requestId', crypto.randomUUID());
  await next();
});
app.use('*', errorMiddleware);
app.use('*', authMiddleware);
app.use('*', rbacMiddleware);
app.use('*', auditMiddleware);
app.use('*', rateLimitMiddleware);

app.route('/', healthRoutes);
app.route('/', authRoutes);
app.route('/', journalRoutes);
app.route('/', accountRoutes);
app.route('/', reportRoutes);
app.route('/', aiRoutes);
app.route('/', userRoutes);
app.route('/', apiKeyRoutes);
app.route('/', auditLogRoutes);
app.route('/', rbacRoutes);
app.route('/', pluginRoutes);
app.route('/', documentRoutes);
app.route('/', taxClassRoutes);
app.route('/', currencyRoutes);
app.route('/', tagRoutes);
app.route('/', entityTagRoutes);
app.route('/', fiscalPeriodRoutes);
app.route('/master', masterRoutes);
app.route('/', systemRoutes);

// Load plugin modules dynamically
await loadModules(app, config.modules);

app.notFound((c) => c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Not Found', request_id: c.get('requestId') ?? crypto.randomUUID() } }, 404));

serve({ fetch: app.fetch, port: env.PORT });

console.log(`API server listening on http://localhost:${env.PORT}`);
