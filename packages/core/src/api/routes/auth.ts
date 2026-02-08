import { Hono } from 'hono';
import { z } from 'zod';
import { loginSchema, changePasswordSchema } from '../../validators/auth.schema.js';
import { validate } from '../middleware/validate.js';
import { getValidatedBody, ok } from '../helpers.js';
import { authService } from '../../services/auth.service.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const refreshSchema = z.object({ refresh_token: z.string().min(10) });
const logoutSchema = z.object({ token_id: z.string().uuid().optional(), refresh_token: z.string().min(10).optional() });

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/auth/login', validate(loginSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof loginSchema>>(c);
  const result = await authService.login(body.email, body.password, {
    ipAddress: c.req.header('x-forwarded-for') ?? undefined,
    userAgent: c.req.header('user-agent') ?? undefined,
  });
  return ok(c, result, 200);
});

authRoutes.post('/auth/refresh', validate(refreshSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof refreshSchema>>(c);
  const result = await authService.refreshToken(body.refresh_token);
  return ok(c, result, 200);
});

authRoutes.post('/auth/logout', validate(logoutSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof logoutSchema>>(c);
  if (body.token_id) {
    const result = await authService.logout(body.token_id);
    return ok(c, result, 200);
  }
  if (body.refresh_token) {
    const result = await authService.revokeRefreshToken(body.refresh_token);
    return ok(c, result, 200);
  }
  return ok(c, { revoked: false }, 200);
});

authRoutes.post('/auth/change-password', validate(changePasswordSchema), async (c) => {
  const user = c.get('user');
  const body = getValidatedBody<z.infer<typeof changePasswordSchema>>(c);
  if (!user) throw new ApiError('UNAUTHORIZED', 'Authentication required');
  const result = await authService.changePassword(user.userId, body.current_password, body.new_password);
  return ok(c, result, 200);
});
