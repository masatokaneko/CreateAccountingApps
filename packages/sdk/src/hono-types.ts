export type AuthUser = {
  userId: string;
  username: string;
  email: string;
  role: string;
  isActive: boolean;
};

export type AuthType = 'jwt' | 'api_key' | 'none';

export type AppVariables = {
  user?: AuthUser;
  authType?: AuthType;
  requestId?: string;
  validatedBody?: unknown;
  audit?: {
    action: string;
    targetTable: string;
    targetId: string;
    oldValues?: unknown;
    newValues?: unknown;
    ipAddress?: string | null;
  };
  requiredRoles?: string[];
};

export type AppEnv = {
  Variables: AppVariables;
};
