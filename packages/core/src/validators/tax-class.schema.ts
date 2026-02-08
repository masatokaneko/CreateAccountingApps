import { z } from 'zod';

const taxCodeSchema = z.string().min(1).max(20);
const taxNameSchema = z.string().min(1).max(100);

const rateSchema = z
  .string()
  .regex(/^\d+(?:\.\d{1,4})?$/, { message: 'rate must be numeric with up to 4 decimals' })
  .refine((value) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= 0 && numeric < 1;
  }, { message: 'rate must be between 0 and 1' });

const taxTypeSchema = z.enum(['sales', 'purchase', 'both']);
const calcMethodSchema = z.enum(['exclusive', 'inclusive']);
const roundingSchema = z.enum(['round_down', 'round_up', 'round_half_up']);

export const createTaxClassSchema = z.object({
  tax_code: taxCodeSchema,
  tax_name: taxNameSchema,
  rate: rateSchema,
  tax_type: taxTypeSchema.optional(),
  calc_method: calcMethodSchema.optional(),
  rounding: roundingSchema.optional(),
});

export const updateTaxClassSchema = z
  .object({
    tax_code: taxCodeSchema.optional(),
    tax_name: taxNameSchema.optional(),
    rate: rateSchema.optional(),
    tax_type: taxTypeSchema.optional(),
    calc_method: calcMethodSchema.optional(),
    rounding: roundingSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type CreateTaxClassInput = z.infer<typeof createTaxClassSchema>;
export type UpdateTaxClassInput = z.infer<typeof updateTaxClassSchema>;
