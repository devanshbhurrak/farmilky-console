import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/utils';
import { queryKeys } from '@/lib/query-keys';
import { wholesaleApi } from './api';
import type {
  AddStockInput,
  AdjustStockInput,
  AllocateAdvanceInput,
  CarryForwardInput,
  CreateBuyerInput,
  CreateSaleInput,
  ImportCollectionInput,
  MixMilkInput,
  OpeningStockInput,
  RecordBuyerPaymentInput,
  UpdateBuyerInput,
  UpdateDraftSaleInput,
  WastageInput,
} from './schemas';

// ─── Inventory Queries & Mutations ──────────────────────────────────────────

export function useMilkInventorySummary(filters?: { date?: string; session?: string; milkType?: string }) {
  return useQuery({
    queryKey: queryKeys.wholesale.inventory.summary(filters ?? {}),
    queryFn: () => wholesaleApi.getInventorySummary(filters),
  });
}

export function useMilkBatches(filters?: { date?: string; session?: string; milkType?: string; status?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: queryKeys.wholesale.inventory.batches(filters ?? {}),
    queryFn: () => wholesaleApi.listBatches(filters),
    placeholderData: keepPreviousData,
  });
}

export function useMilkBatchDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.wholesale.inventory.batchDetail(id),
    queryFn: () => wholesaleApi.getBatch(id),
    enabled: !!id,
  });
}

export function useMilkMovements(filters?: { startDate?: string; endDate?: string; session?: string; milkType?: string; movementType?: string; batchId?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: queryKeys.wholesale.inventory.movements(filters ?? {}),
    queryFn: () => wholesaleApi.listMovements(filters),
    placeholderData: keepPreviousData,
  });
}

function useInventoryMutation<TInput>(
  mutationFn: (input: TInput) => Promise<unknown>,
  successMessage: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.inventory.all() });
      toast.success(successMessage);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export const useCreateOpeningStock = () =>
  useInventoryMutation<OpeningStockInput>(wholesaleApi.createOpeningStock, 'Opening stock recorded');

export const useAddStock = () =>
  useInventoryMutation<AddStockInput>(wholesaleApi.addStock, 'Stock added');

export const useImportCollectionToStock = () =>
  useInventoryMutation<ImportCollectionInput>(wholesaleApi.importCollection, 'Collection imported to stock');

export const useMixMilk = () =>
  useInventoryMutation<MixMilkInput>(wholesaleApi.mixMilk, 'Milk mixed successfully');

export const useCarryForwardMilk = () =>
  useInventoryMutation<CarryForwardInput>(wholesaleApi.carryForward, 'Milk carried forward');

export const useRecordWastage = () =>
  useInventoryMutation<WastageInput>(wholesaleApi.recordWastage, 'Wastage recorded');

export const useAdjustStock = () =>
  useInventoryMutation<AdjustStockInput>(wholesaleApi.adjustStock, 'Stock adjusted');

// ─── Buyer Queries & Mutations ──────────────────────────────────────────────

export function useWholesaleBuyers(filters?: { search?: string; isActive?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: queryKeys.wholesale.buyers.list(filters ?? {}),
    queryFn: () => wholesaleApi.listBuyers(filters),
    placeholderData: keepPreviousData,
  });
}

export function useWholesaleBuyer(id: string) {
  return useQuery({
    queryKey: queryKeys.wholesale.buyers.detail(id),
    queryFn: () => wholesaleApi.getBuyer(id),
    enabled: !!id,
  });
}

export function useBuyerBalance(buyerId: string) {
  return useQuery({
    queryKey: queryKeys.wholesale.buyers.balance(buyerId),
    queryFn: () => wholesaleApi.getBuyerBalance(buyerId),
    enabled: !!buyerId,
  });
}

export function useBuyerPayments(buyerId: string, filters?: { startDate?: string; endDate?: string; paymentMethod?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: queryKeys.wholesale.buyers.payments(buyerId, filters ?? {}),
    queryFn: () => wholesaleApi.listBuyerPayments(buyerId, filters),
    enabled: !!buyerId,
    placeholderData: keepPreviousData,
  });
}

export function useBuyerLedger(buyerId: string, filters?: { startDate?: string; endDate?: string; txnType?: string; paymentMethod?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: queryKeys.wholesale.buyers.ledger(buyerId, filters ?? {}),
    queryFn: () => wholesaleApi.getBuyerLedger(buyerId, filters),
    enabled: !!buyerId,
    placeholderData: keepPreviousData,
  });
}

export function useCreateWholesaleBuyer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBuyerInput) => wholesaleApi.createBuyer(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.all() });
      toast.success('Wholesale buyer created');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateWholesaleBuyer(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateBuyerInput) => wholesaleApi.updateBuyer(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.all() });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.detail(id) });
      toast.success('Wholesale buyer updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useToggleWholesaleBuyerStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (activate: boolean) =>
      activate ? wholesaleApi.activateBuyer(id) : wholesaleApi.deactivateBuyer(id),
    onSuccess: (_, activate) => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.all() });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.detail(id) });
      toast.success(activate ? 'Buyer activated' : 'Buyer deactivated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useRecordBuyerPayment(buyerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: RecordBuyerPaymentInput; idempotencyKey: string }) =>
      wholesaleApi.recordBuyerPayment(buyerId, input, idempotencyKey),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.balance(buyerId) });
      qc.invalidateQueries({ queryKey: ['wholesale', 'buyers', 'payments', buyerId] });
      qc.invalidateQueries({ queryKey: ['wholesale', 'buyers', 'ledger', buyerId] });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.all() });
      toast.success('Buyer payment recorded');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useAllocateBuyerAdvance(buyerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: AllocateAdvanceInput; idempotencyKey: string }) =>
      wholesaleApi.allocateBuyerAdvance(buyerId, input, idempotencyKey),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.balance(buyerId) });
      qc.invalidateQueries({ queryKey: ['wholesale', 'buyers', 'payments', buyerId] });
      qc.invalidateQueries({ queryKey: ['wholesale', 'buyers', 'ledger', buyerId] });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.all() });
      toast.success('Advance allocated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ─── Sale Queries & Mutations ───────────────────────────────────────────────

export function useWholesaleSales(filters?: { buyerId?: string; status?: string; milkType?: string; startDate?: string; endDate?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: queryKeys.wholesale.sales.list(filters ?? {}),
    queryFn: () => wholesaleApi.listSales(filters),
    placeholderData: keepPreviousData,
  });
}

export function useWholesaleSale(id: string) {
  return useQuery({
    queryKey: queryKeys.wholesale.sales.detail(id),
    queryFn: () => wholesaleApi.getSale(id),
    enabled: !!id,
  });
}

export function useCreateWholesaleSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSaleInput) => wholesaleApi.createSale(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.all() });
      toast.success('Draft wholesale sale created');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateDraftWholesaleSale(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateDraftSaleInput) => wholesaleApi.updateDraftSale(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.all() });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.detail(id) });
      toast.success('Draft sale updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useDispatchWholesaleSale(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (allocations: Array<{ batchId: string; qtyLiters: number }>) =>
      wholesaleApi.dispatchSale(id, allocations),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.all() });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.inventory.all() });
      toast.success('Sale dispatched and inventory deducted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useRecordSaleTest(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { testDate: string; reportedFatPct?: number; reportedSnfPct?: number; reportedWeight?: number; weightUnit?: 'kg' | 'liters'; notes?: string }) =>
      wholesaleApi.recordSaleTest(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.detail(id) });
      toast.success('Quality test recorded');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useReviewSaleTest(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ testId, input }: { testId: string; input: { action: 'accept' | 'reject'; acceptedFatPct?: number; acceptedSnfPct?: number; acceptedWeightKg?: number; acceptedQtyLiters?: number; notes?: string } }) =>
      wholesaleApi.reviewSaleTest(id, testId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.all() });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.detail(id) });
      toast.success('Test review saved');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useCalculateSalePrice(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => wholesaleApi.calculateSalePrice(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.detail(id) });
      toast.success('Sale price calculated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useFinalizeWholesaleSale(id: string, buyerId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => wholesaleApi.finalizeSale(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.all() });
      qc.invalidateQueries({ queryKey: queryKeys.wholesale.sales.detail(id) });
      if (buyerId) {
        qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.balance(buyerId) });
        qc.invalidateQueries({ queryKey: queryKeys.wholesale.buyers.all() });
      }
      toast.success('Sale finalized and receivable created');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
