import { ApiError } from '@accounting/sdk';
import { licenseKeyRepo } from '../repositories/license-key.repo.js';
import { orderRepo } from '../repositories/order.repo.js';
import type { CreateLicenseKeyInput, RevokeKeyInput } from '../validators/license-key.schema.js';

const ISSUABLE_ORDER_STATUSES = ['confirmed', 'fulfilled', 'completed'];

export const licenseKeyService = {
  async list(
    filters: Parameters<typeof licenseKeyRepo.findAll>[0],
    pagination: Parameters<typeof licenseKeyRepo.findAll>[1],
  ) {
    return licenseKeyRepo.findAll(filters, pagination);
  },

  async get(id: string) {
    const key = await licenseKeyRepo.findById(id);
    if (!key) throw new ApiError('NOT_FOUND', 'License key not found');
    return key;
  },

  async listByOrder(orderId: string) {
    const order = await orderRepo.findById(orderId);
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found');
    return licenseKeyRepo.findByOrderId(orderId);
  },

  /**
   * BRL-02: issue only when order is confirmed or later
   * BRL-01: key_value auto-generated
   */
  async issue(input: CreateLicenseKeyInput, createdBy?: string) {
    const order = await orderRepo.findById(input.order_id);
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found');
    if (!ISSUABLE_ORDER_STATUSES.includes(order.status)) {
      throw new ApiError('CONFLICT', `Cannot issue license key: order is in '${order.status}' status`);
    }

    const keyValue = licenseKeyRepo.generateKeyValue();

    return licenseKeyRepo.create({
      orderId: input.order_id,
      keyValue,
      productName: input.product_name,
      productCode: input.product_code ?? null,
      licenseType: input.license_type,
      status: 'issued',
      issuedAt: new Date(),
      expiresAt: input.expires_at ? new Date(input.expires_at) : null,
      metadata: input.metadata ?? {},
      createdBy: createdBy ?? null,
    });
  },

  async activate(id: string) {
    const existing = await licenseKeyRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'License key not found');
    if (existing.status !== 'issued') {
      throw new ApiError('CONFLICT', 'Only issued license keys can be activated');
    }

    const updated = await licenseKeyRepo.updateStatus(id, 'active', {
      activatedAt: new Date(),
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'License key not found');
    return updated;
  },

  /**
   * BRL-04: revoked keys cannot be re-activated
   */
  async revoke(id: string, input: RevokeKeyInput) {
    const existing = await licenseKeyRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'License key not found');
    if (existing.status !== 'issued' && existing.status !== 'active') {
      throw new ApiError('CONFLICT', `Cannot revoke license key in '${existing.status}' status`);
    }

    const updated = await licenseKeyRepo.updateStatus(id, 'revoked', {
      revokedAt: new Date(),
      revokeReason: input.revoke_reason,
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'License key not found');
    return updated;
  },

  /**
   * Physical delete — only for issued (unused) keys
   */
  async delete(id: string) {
    const existing = await licenseKeyRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'License key not found');
    if (existing.status !== 'issued') {
      throw new ApiError('CONFLICT', 'Only issued (unused) license keys can be deleted');
    }

    const deleted = await licenseKeyRepo.delete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'License key not found');
    return deleted;
  },
};
