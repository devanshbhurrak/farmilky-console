import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { customersApi } from './api';
import type { RecordAdjustmentInput, RecordPaymentInput } from './api';
import { paymentsApi } from '@/features/payments/api';
import type { UpdatePaymentInput } from '@/features/payments/api';
import { queryKeys } from '@/lib/query-keys';
import { getErrorMessage } from '@/lib/utils';
import type { CustomerListParams } from '@/types/customer';

export function useCustomers(params: CustomerListParams) {
  return useQuery({
    queryKey: queryKeys.customers.list(params as Record<string, unknown>),
    queryFn: () => customersApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.customers.detail(id ?? ''),
    queryFn: () => customersApi.get(id as string),
    enabled: !!id,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: unknown) => customersApi.create(data),
    onSuccess: () => {
      toast.success('Customer created');
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: unknown }) => customersApi.update(id, data),
    onSuccess: (_data, variables) => {
      toast.success('Customer updated');
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(variables.id) });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customersApi.remove(id),
    onSuccess: () => {
      toast.success('Customer deleted');
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateDeliveryConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: unknown }) => customersApi.updateDeliveryConfig(id, data),
    onSuccess: (_data, variables) => {
      toast.success('Delivery config updated');
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useCustomerSubscriptions(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.subscriptions.list({ userId: userId ?? '' }),
    queryFn: () => customersApi.activeSubscriptions(userId as string),
    enabled: !!userId,
  });
}

export function useCustomerOrders(userId: string | undefined, page = 1) {
  return useQuery({
    queryKey: queryKeys.orders.list({ customerId: userId ?? '', page }),
    queryFn: () => customersApi.customerOrders(userId as string, { page, limit: 20 }),
    enabled: !!userId,
  });
}

/**
 * Month ledger with totals. Keyed by period and deliberately not using
 * placeholder data so switching months never shows the previous month's rows.
 */
export function useCustomerLedger(
  userId: string | undefined,
  opts: { month: number; year: number },
) {
  return useQuery({
    queryKey: [...queryKeys.payments.ledger(userId ?? ''), { month: opts.month, year: opts.year }],
    queryFn: () => customersApi.customerLedger(userId as string, opts),
    enabled: !!userId,
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: RecordPaymentInput) => customersApi.recordPayment(data),
    onSuccess: (_data, variables) => {
      toast.success('Payment recorded');
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.passbook(variables.userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.ledger(variables.userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(variables.userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useRecordAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: RecordAdjustmentInput }) =>
      customersApi.recordAdjustment(userId, data),
    onSuccess: (_data, variables) => {
      toast.success('Balance adjusted');
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.passbook(variables.userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.ledger(variables.userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(variables.userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateCustomerPayment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePaymentInput }) =>
      paymentsApi.updatePayment(id, data),
    onSuccess: () => {
      toast.success('Payment updated');
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.passbook(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.ledger(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useDeleteCustomerPayment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, voidReason }: { id: string; voidReason: string }) =>
      paymentsApi.deletePayment(id, { void_reason: voidReason }),
    onSuccess: () => {
      toast.success('Payment voided');
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.passbook(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.ledger(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useReconcileCustomerPayment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentsApi.reconcilePayment(id),
    onSuccess: () => {
      toast.success('Payment reconciled');
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.passbook(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.ledger(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
