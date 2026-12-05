import { z } from 'zod';

export const generateSchema = z.object({
  userId: z.string().min(1, 'Customer is required'),
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Billing month is required'),
  force: z.boolean().optional(),
  isEarlyBilling: z.boolean().optional(),
  billingCutoffDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Must be YYYY-MM-DD')
    .optional(),
  notes: z.string().optional(),
});

export type GenerateInvoiceInput = z.infer<typeof generateSchema>;

export const bulkGenerateSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
  force: z.boolean().optional(),
  isEarlyBilling: z.boolean().optional(),
  billingCutoffDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Must be YYYY-MM-DD')
    .optional(),
});

export type BulkGenerateInput = z.infer<typeof bulkGenerateSchema>;

export const voidSchema = z.object({
  voidReason: z.string().min(1, 'Reason is required'),
});

export type VoidInvoiceInput = z.infer<typeof voidSchema>;

export const regenerateSchema = z.object({
  notes: z.string().optional(),
});

export type RegenerateInvoiceInput = z.infer<typeof regenerateSchema>;
