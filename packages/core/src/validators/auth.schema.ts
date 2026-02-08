import { z } from 'zod';

const roleSchema = z.enum(['admin', 'editor', 'viewer', 'ai_agent']);

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(8),
  new_password: z.string().min(8),
});

export const createUserSchema = z.object({
  username: z.string().min(1).max(100),
  email: z.string().email().optional(),
  password: z.string().min(8),
  role: roleSchema.optional(),
  must_change_password: z.boolean().optional(),
  is_active: z.boolean().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const createApiKeySchema = z.object({
  name: z.string().min(1).max(100).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
