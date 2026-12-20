import { api } from '@/lib/api-client';
import type {
  AddStockInput,
  AdjustStockInput,
  AllocateAdvanceInput,
  BuyerBalance,
  CarryForwardInput,
  CreateBuyerInput,
  CreateSaleInput,
  ImportCollectionInput,
  MilkBatch,
  MilkBatchMovement,
  MilkInventorySummary,
  MixMilkInput,
  OpeningStockInput,
  RecordBuyerPaymentInput,
  UpdateBuyerInput,
  UpdateDraftSaleInput,
  WastageInput,
  WholesaleBuyer,
  WholesaleSale,
  WholesaleSaleAllocation,
  WholesaleSaleTest,
} from './schemas';

interface ApiData<T> {
  success: boolean;
  data: T;
}

interface PaginatedData<T> {
  success: boolean;
  data: T[];
  pagination: { page: number; limit: number; total: number };
}

function assertIdempotencyKey(key: string) {
  if (!key || !key.trim() || key.trim().length > 128) {
    throw new Error('A valid Idempotency-Key (1-128 chars) is required for financial operations');
  }
}

export const wholesaleApi = {
  // ─── Inventory ────────────────────────────────────────────────────────────
  getInventorySummary: (params?: { date?: string; session?: string; milkType?: string }) =>
    api.get<ApiData<MilkInventorySummary>>('/api/milk-inventory/summary', params),

  listBatches: (params?: { date?: string; session?: string; milkType?: string; status?: string; page?: number; limit?: number }) =>
    api.get<PaginatedData<MilkBatch>>('/api/milk-inventory/batches', params),

  getBatch: (id: string) =>
    api.get<ApiData<MilkBatch & { movements: MilkBatchMovement[] }>>(`/api/milk-inventory/batches/${id}`),

  listMovements: (params?: { startDate?: string; endDate?: string; session?: string; milkType?: string; movementType?: string; batchId?: string; page?: number; limit?: number }) =>
    api.get<PaginatedData<MilkBatchMovement>>('/api/milk-inventory/movements', params),

  createOpeningStock: (input: OpeningStockInput) =>
    api.post<ApiData<MilkBatch>>('/api/milk-inventory/opening-stock', input),

  addStock: (input: AddStockInput) =>
    api.post<ApiData<MilkBatch>>('/api/milk-inventory/add', input),

  importCollection: (input: ImportCollectionInput) =>
    api.post<ApiData<MilkBatch>>('/api/milk-inventory/import-collection', input),

  mixMilk: (input: MixMilkInput) =>
    api.post<ApiData<{ mixedBatch: MilkBatch; mixingLossLiters: number }>>('/api/milk-inventory/mix', input),

  carryForward: (input: CarryForwardInput) =>
    api.post<ApiData<{ sourceBatchId: string; destinationBatch: MilkBatch }>>('/api/milk-inventory/carry-forward', input),

  recordWastage: (input: WastageInput) =>
    api.post<ApiData<MilkBatch>>('/api/milk-inventory/wastage', input),

  adjustStock: (input: AdjustStockInput) =>
    api.post<ApiData<MilkBatch>>('/api/milk-inventory/adjust', input),

  // ─── Buyers ───────────────────────────────────────────────────────────────
  listBuyers: (params?: { search?: string; isActive?: string; page?: number; limit?: number }) =>
    api.get<PaginatedData<WholesaleBuyer>>('/api/wholesale/buyers', params),

  getBuyer: (id: string) =>
    api.get<ApiData<WholesaleBuyer>>(`/api/wholesale/buyers/${id}`),

  createBuyer: (input: CreateBuyerInput) =>
    api.post<ApiData<WholesaleBuyer>>('/api/wholesale/buyers', input),

  updateBuyer: (id: string, input: UpdateBuyerInput) =>
    api.patch<ApiData<WholesaleBuyer>>(`/api/wholesale/buyers/${id}`, input),

  activateBuyer: (id: string) =>
    api.post<ApiData<WholesaleBuyer>>(`/api/wholesale/buyers/${id}/activate`),

  deactivateBuyer: (id: string) =>
    api.post<ApiData<WholesaleBuyer>>(`/api/wholesale/buyers/${id}/deactivate`),

  getBuyerBalance: (buyerId: string) =>
    api.get<ApiData<BuyerBalance>>(`/api/wholesale/buyers/${buyerId}/balance`),

  listBuyerPayments: (buyerId: string, params?: { startDate?: string; endDate?: string; paymentMethod?: string; page?: number; limit?: number }) =>
    api.get<PaginatedData<Record<string, unknown>>>(`/api/wholesale/buyers/${buyerId}/payments`, params),

  getBuyerLedger: (buyerId: string, params?: { startDate?: string; endDate?: string; txnType?: string; paymentMethod?: string; page?: number; limit?: number }) =>
    api.get<PaginatedData<Record<string, unknown>>>(`/api/wholesale/buyers/${buyerId}/ledger`, params),

  recordBuyerPayment: (buyerId: string, input: RecordBuyerPaymentInput, idempotencyKey: string) => {
    assertIdempotencyKey(idempotencyKey);
    return api.post<ApiData<unknown>>(`/api/wholesale/buyers/${buyerId}/payments`, input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  },

  allocateBuyerAdvance: (buyerId: string, input: AllocateAdvanceInput, idempotencyKey: string) => {
    assertIdempotencyKey(idempotencyKey);
    return api.post<ApiData<unknown>>(`/api/wholesale/buyers/${buyerId}/allocate-advance`, input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  },

  // ─── Sales ────────────────────────────────────────────────────────────────
  listSales: (params?: { buyerId?: string; status?: string; milkType?: string; startDate?: string; endDate?: string; page?: number; limit?: number }) =>
    api.get<PaginatedData<WholesaleSale>>('/api/wholesale/sales', params),

  getSale: (id: string) =>
    api.get<ApiData<WholesaleSale & { allocations: WholesaleSaleAllocation[]; tests: WholesaleSaleTest[] }>>(`/api/wholesale/sales/${id}`),

  createSale: (input: CreateSaleInput) =>
    api.post<ApiData<WholesaleSale>>('/api/wholesale/sales', input),

  updateDraftSale: (id: string, input: UpdateDraftSaleInput) =>
    api.patch<ApiData<WholesaleSale>>(`/api/wholesale/sales/${id}`, input),

  dispatchSale: (id: string, allocations: Array<{ batchId: string; qtyLiters: number }>) =>
    api.post<ApiData<WholesaleSale>>(`/api/wholesale/sales/${id}/dispatch`, { allocations }),

  recordSaleTest: (id: string, input: { testDate: string; reportedFatPct?: number; reportedSnfPct?: number; reportedWeight?: number; weightUnit?: 'kg' | 'liters'; notes?: string }) =>
    api.post<ApiData<WholesaleSaleTest>>(`/api/wholesale/sales/${id}/tests`, input),

  reviewSaleTest: (id: string, testId: string, input: { action: 'accept' | 'reject'; acceptedFatPct?: number; acceptedSnfPct?: number; acceptedWeightKg?: number; acceptedQtyLiters?: number; notes?: string }) =>
    api.post<ApiData<WholesaleSaleTest>>(`/api/wholesale/sales/${id}/tests/${testId}/review`, input),

  calculateSalePrice: (id: string) =>
    api.post<ApiData<{ sale: WholesaleSale; pricing: unknown }>>(`/api/wholesale/sales/${id}/calculate`),

  finalizeSale: (id: string) =>
    api.post<ApiData<{ sale: WholesaleSale; transaction: unknown }>>(`/api/wholesale/sales/${id}/finalize`),
};
