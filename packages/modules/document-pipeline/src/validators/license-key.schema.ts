import { z } from 'zod';

export const licenseTypeEnum = z.enum(['perpetual', 'subscription', 'trial', 'oem']);

/** Body schema for POST /pipeline/orders/:orderId/licenses (order_id comes from URL path) */
export const createLicenseKeyBodySchema = z.object({
  product_name: z.string().min(1).max(200),
  product_code: z.string().max(100).nullable().optional(),
  license_type: licenseTypeEnum,
  expires_at: z.string().datetime().nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
}).refine(
  (data) => {
    if (data.license_type === 'subscription' && !data.expires_at) {
      return false;
    }
    return true;
  },
  { message: 'expires_at is required for subscription license type', path: ['expires_at'] },
);

/** Full input including order_id (used by service layer) */
export type CreateLicenseKeyInput = z.infer<typeof createLicenseKeyBodySchema> & { order_id: string };

export const revokeKeySchema = z.object({
  revoke_reason: z.string().min(1).max(2000),
});

export type CreateLicenseKeyBody = z.infer<typeof createLicenseKeyBodySchema>;
export type RevokeKeyInput = z.infer<typeof revokeKeySchema>;
