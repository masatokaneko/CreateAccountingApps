import type { MiddlewareHandler } from 'hono';
import { auditService } from '../../services/audit.service.js';
import type { AppEnv } from '../types.js';

export const auditMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();

  const audit = c.get('audit');
  if (!audit) return;

  const user = c.get('user');
  const ipAddress = audit.ipAddress ?? c.req.header('x-forwarded-for') ?? null;

  await auditService.log(
    user?.userId ?? null,
    audit.action,
    audit.targetTable,
    audit.targetId,
    audit.oldValues,
    audit.newValues,
    ipAddress,
  );
};
