import { auditLogRepo } from '../repositories/audit-log.repo.js';

export const auditService = {
  async log(
    userId: string | null,
    action: string,
    targetTable: string,
    targetId: string,
    oldValues?: unknown,
    newValues?: unknown,
    ipAddress?: string | null,
  ) {
    return auditLogRepo.create({
      userId,
      action,
      targetTable,
      targetId,
      oldValues: oldValues ?? null,
      newValues: newValues ?? null,
      ipAddress: ipAddress ?? null,
    });
  },

  async listLogs(filters: Parameters<typeof auditLogRepo.findAll>[0]) {
    return auditLogRepo.findAll(filters);
  },
};
