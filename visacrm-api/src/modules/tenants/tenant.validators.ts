import { z } from 'zod';

export const updateTenantSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    domain: z.string().trim().min(3).optional(),
    logoUrl: z.string().trim().url().optional(),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().optional(),
    address: z.string().trim().optional(),
    city: z.string().trim().optional(),
    country: z.string().trim().min(2).optional(),
    timezone: z.string().trim().optional(),
    isActive: z.boolean().optional(),
    maxStaff: z.number().int().positive().optional(),
    maxLeads: z.number().int().positive().optional(),
    maxStorageGB: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;

import { SubscriptionPlan, SubscriptionStatus } from '@visacrm/shared';

export const updateSubscriptionSchema = z.object({
  subscriptionPlan: z.nativeEnum(SubscriptionPlan),
  subscriptionStatus: z.nativeEnum(SubscriptionStatus).optional(),
});

export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
