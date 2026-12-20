import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const milkTypeSchema = z.enum(['cow', 'buffalo', 'mixed']);
export const sessionSchema = z.enum(['morning', 'evening']);
export const pricingMethodSchema = z.enum(['per_liter', 'per_kg', 'per_kg_fat', 'fat_snf']);
export const paymentMethodSchema = z.enum(['cash', 'upi', 'bank_transfer', 'card', 'online', 'COD']);

export type MilkType = z.infer<typeof milkTypeSchema>;
export type SessionType = z.infer<typeof sessionSchema>;
export type WholesalePricingMethod = z.infer<typeof pricingMethodSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

// ─── Inventory Schemas & Types ──────────────────────────────────────────────

export const openingStockSchema = z.object({
  batchDate: z.string().regex(dateRegex, 'Invalid date (YYYY-MM-DD)'),
  session: sessionSchema,
  milkType: milkTypeSchema,
  qtyLiters: z.coerce.number().positive('Quantity must be > 0'),
  notes: z.string().max(500).optional(),
});
export type OpeningStockInput = z.infer<typeof openingStockSchema>;

export const addStockSchema = openingStockSchema.extend({
  referenceType: z.string().max(50).optional(),
});
export type AddStockInput = z.infer<typeof addStockSchema>;

export const importCollectionSchema = z.object({
  collectionId: z.string().uuid('Invalid collectionId'),
  milkType: milkTypeSchema,
  notes: z.string().max(500).optional(),
});
export type ImportCollectionInput = z.infer<typeof importCollectionSchema>;

export const mixMilkSchema = z.object({
  sources: z
    .array(z.object({ batchId: z.string().uuid(), qtyLiters: z.coerce.number().positive() }))
    .min(2, 'At least 2 source batches are required'),
  targetDate: z.string().regex(dateRegex, 'Invalid date (YYYY-MM-DD)'),
  targetSession: sessionSchema,
  resultingQtyLiters: z.coerce.number().positive('Resulting quantity must be > 0'),
  notes: z.string().max(500).optional(),
});
export type MixMilkInput = z.infer<typeof mixMilkSchema>;

export const carryForwardSchema = z.object({
  sourceBatchId: z.string().uuid(),
  targetDate: z.string().regex(dateRegex, 'Invalid date (YYYY-MM-DD)'),
  targetSession: sessionSchema,
  qtyLiters: z.coerce.number().positive('Quantity must be > 0'),
  notes: z.string().max(500).optional(),
});
export type CarryForwardInput = z.infer<typeof carryForwardSchema>;

export const wastageSchema = z.object({
  batchId: z.string().uuid(),
  qtyLiters: z.coerce.number().positive('Quantity must be > 0'),
  reason: z.string().trim().min(2, 'Reason is required').max(300),
  notes: z.string().max(500).optional(),
});
export type WastageInput = z.infer<typeof wastageSchema>;

export const adjustStockSchema = z.object({
  batchId: z.string().uuid(),
  direction: z.enum(['in', 'out']),
  qtyLiters: z.coerce.number().positive('Quantity must be > 0'),
  reason: z.string().trim().min(2, 'Reason is required').max(300),
});
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

export interface MilkBatch {
  id: string;
  tenantId: string;
  batchDate: string;
  session: SessionType;
  milkType: MilkType;
  initialQtyLiters: string;
  availableQtyLiters: string;
  sourceType: 'opening_stock' | 'manual_addition' | 'collection' | 'mixed' | 'carry_forward';
  parentBatchId: string | null;
  status: 'active' | 'exhausted' | 'closed';
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MilkBatchMovement {
  id: string;
  tenantId: string;
  batchId: string;
  movementType:
    | 'opening_stock'
    | 'stock_addition'
    | 'collection_in'
    | 'mix_out'
    | 'mix_in'
    | 'carry_forward_out'
    | 'carry_forward_in'
    | 'wastage'
    | 'adjustment'
    | 'wholesale_out';
  qtyLiters: string;
  direction: 'in' | 'out';
  referenceType: string | null;
  referenceId: string | null;
  notes: string | null;
  createdAt: string;
  batchDate?: string;
  session?: SessionType;
  milkType?: MilkType;
}

export interface MilkInventorySummary {
  cowLiters: number;
  buffaloLiters: number;
  mixedLiters: number;
  totalLiters: number;
  batches: MilkBatch[];
}

// ─── Buyer Schemas & Types ──────────────────────────────────────────────────

export const createBuyerSchema = z.object({
  name: z.string().trim().min(2, 'Buyer name is required').max(150),
  phone: z.string().trim().min(7, 'Valid phone is required').max(20),
  contactPerson: z.string().trim().max(150).optional(),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  location: z.string().trim().max(300).optional(),
  defaultPricingMethod: pricingMethodSchema.optional(),
  defaultRate: z.coerce.number().nonnegative().optional(),
  defaultSnfRate: z.coerce.number().nonnegative().optional(),
  notes: z.string().max(500).optional(),
});
export type CreateBuyerInput = z.infer<typeof createBuyerSchema>;
export type UpdateBuyerInput = Partial<CreateBuyerInput>;

export interface WholesaleBuyer {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  contactPerson: string | null;
  email: string | null;
  location: string | null;
  isActive: boolean;
  defaultPricingMethod: WholesalePricingMethod | null;
  defaultRate: string | null;
  defaultSnfRate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BuyerBalance {
  totalReceivables: number;
  totalPayments: number;
  totalSettled: number;
  outstandingReceivables: number;
  unallocatedAdvance: number;
  netBalance: number;
}

export const recordBuyerPaymentSchema = z.object({
  paymentDate: z.string().regex(dateRegex, 'Invalid date (YYYY-MM-DD)'),
  amount: z.coerce.number().positive('Amount must be > 0'),
  paymentMethod: paymentMethodSchema,
  paymentRef: z.string().trim().max(150).optional(),
  notes: z.string().max(500).optional(),
  allocations: z
    .array(z.object({ receivableTxnId: z.string().uuid(), amount: z.coerce.number().positive() }))
    .optional(),
});
export type RecordBuyerPaymentInput = z.infer<typeof recordBuyerPaymentSchema>;

export const allocateAdvanceSchema = z.object({
  paymentTxnId: z.string().uuid(),
  allocations: z
    .array(z.object({ receivableTxnId: z.string().uuid(), amount: z.coerce.number().positive() }))
    .min(1, 'At least one allocation is required'),
});
export type AllocateAdvanceInput = z.infer<typeof allocateAdvanceSchema>;

// ─── Sale Schemas & Types ───────────────────────────────────────────────────

export const createSaleSchema = z.object({
  buyerId: z.string().uuid(),
  saleDate: z.string().regex(dateRegex, 'Invalid date (YYYY-MM-DD)'),
  milkType: milkTypeSchema,
  requestedQtyLiters: z.coerce.number().positive('Quantity must be > 0'),
  pricingMethod: pricingMethodSchema,
  appliedRate: z.coerce.number().positive('Rate must be > 0'),
  appliedSnfRate: z.coerce.number().positive().optional(),
  notes: z.string().max(500).optional(),
});
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type UpdateDraftSaleInput = Partial<CreateSaleInput>;

export interface WholesaleSale {
  id: string;
  tenantId: string;
  buyerId: string;
  saleNumber: string;
  saleDate: string;
  milkType: MilkType;
  status: 'draft' | 'dispatched' | 'tested' | 'finalized' | 'cancelled';
  requestedQtyLiters: string;
  dispatchedQtyLiters: string | null;
  acceptedQtyLiters: string | null;
  acceptedWeightKg: string | null;
  acceptedFatPct: string | null;
  acceptedSnfPct: string | null;
  pricingMethod: WholesalePricingMethod;
  appliedRate: string;
  appliedSnfRate: string | null;
  calculatedAmount: string | null;
  finalizedAmount: string | null;
  pricingSnapshot: string | null;
  ledgerTransactionId: string | null;
  dispatchedAt: string | null;
  finalizedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WholesaleSaleAllocation {
  id: string;
  saleId: string;
  batchId: string;
  allocatedQtyLiters: string;
  createdAt: string;
}

export interface WholesaleSaleTest {
  id: string;
  saleId: string;
  reportedFatPct: string | null;
  reportedSnfPct: string | null;
  reportedWeight: string | null;
  weightUnit: 'kg' | 'liters' | null;
  acceptedFatPct: string | null;
  acceptedSnfPct: string | null;
  acceptedWeightKg: string | null;
  acceptedQtyLiters: string | null;
  testStatus: 'pending' | 'reported' | 'accepted' | 'rejected';
  testDate: string;
  notes: string | null;
  createdAt: string;
}
