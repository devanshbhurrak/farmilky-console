import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryKeys } from '@/lib/query-keys';
import { getErrorMessage, normalizeList, unwrapData } from '@/lib/utils';
import type {
  Invoice,
  InvoiceCustomer,
  InvoiceLineItem,
  InvoiceListParams,
  InvoiceProductSummary,
} from '@/types/invoice';
import { invoicesApi, type BulkGenerateInput, type GenerateInvoiceInput } from './api';

type RawAdminListRow =
  | Invoice
  | {
      invoice: Invoice;
      userName?: string | null;
      userPhone?: string | null;
      userEmail?: string | null;
    };

function normalizeInvoiceRow(row: RawAdminListRow): Invoice {
  if ('invoice' in row && row.invoice && typeof row.invoice === 'object') {
    const inv = row.invoice;
    const customer: InvoiceCustomer | null =
      row.userName || row.userPhone || row.userEmail
        ? {
            id: typeof inv.userId === 'string' ? inv.userId : inv.userId?.id ?? '',
            name: row.userName ?? 'Customer',
            phone: row.userPhone ?? null,
            email: row.userEmail ?? null,
          }
        : null;
    return {
      ...inv,
      customer: inv.customer ?? customer,
      customerName: inv.customerName ?? row.userName ?? undefined,
      billingPeriod:
        inv.billingPeriod ??
        (typeof inv.billingMonth === 'number' && typeof inv.billingYear === 'number'
          ? { month: inv.billingMonth, year: inv.billingYear }
          : undefined),
    };
  }
  const inv = row as Invoice;
  return {
    ...inv,
    billingPeriod:
      inv.billingPeriod ??
      (typeof inv.billingMonth === 'number' && typeof inv.billingYear === 'number'
        ? { month: inv.billingMonth, year: inv.billingYear }
        : undefined),
  };
}

interface RawInvoiceDetailPayload {
  invoice?: Invoice;
  lineItems?: InvoiceLineItem[];
  productSummary?: InvoiceProductSummary[];
  customer?: InvoiceCustomer | null;
}

function normalizeInvoiceDetail(payload: Invoice | RawInvoiceDetailPayload): Invoice {
  if ('invoice' in payload && payload.invoice && typeof payload.invoice === 'object') {
    const inv = payload.invoice;
    return {
      ...inv,
      lineItems: payload.lineItems ?? inv.lineItems ?? [],
      productSummary: payload.productSummary ?? inv.productSummary ?? [],
      customer: payload.customer ?? inv.customer ?? null,
      customerName: inv.customerName ?? payload.customer?.name ?? undefined,
      billingPeriod:
        inv.billingPeriod ??
        (typeof inv.billingMonth === 'number' && typeof inv.billingYear === 'number'
          ? { month: inv.billingMonth, year: inv.billingYear }
          : undefined),
    };
  }
  return normalizeInvoiceRow(payload as Invoice);
}

export function useInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: queryKeys.invoices.list(params as Record<string, unknown>),
    queryFn: async () => {
      const res = await invoicesApi.list(params);
      const list = normalizeList<RawAdminListRow>(res, ['invoices']);
      return {
        ...list,
        items: list.items.map(normalizeInvoiceRow),
      };
    },
    placeholderData: keepPreviousData,
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: queryKeys.invoices.detail(id),
    queryFn: async (): Promise<Invoice> => {
      const res = await invoicesApi.get(id);
      const payload = unwrapData<Invoice | RawInvoiceDetailPayload>(
        res as { success?: boolean; data?: Invoice | RawInvoiceDetailPayload },
      );
      return normalizeInvoiceDetail(payload);
    },
    enabled: Boolean(id),
  });
}

export function useGenerateInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: GenerateInvoiceInput }) =>
      invoicesApi.generateForCustomer(userId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices.all() });
      toast.success('Invoice generated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useGenerateBulk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkGenerateInput) => invoicesApi.generateBulk(input),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices.all() });
      const data = (res as { data?: { generated?: number; skipped?: number; failed?: number } })?.data;
      if (data && typeof data.generated === 'number') {
        toast.success(
          `Bulk generation complete: ${data.generated} generated, ${data.skipped ?? 0} skipped${data.failed ? `, ${data.failed} failed` : ''}`,
        );
      } else {
        toast.success('Bulk generation completed');
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useRegenerateInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) => invoicesApi.regenerate(id, notes),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices.all() });
      toast.success('Invoice regenerated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateInvoiceStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, extra }: { id: string; status: string; extra?: Record<string, unknown> }) =>
      invoicesApi.updateStatus(id, status, extra),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices.all() });
      toast.success('Invoice status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useSendWhatsapp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invoicesApi.sendWhatsapp(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices.all() });
      toast.success('Invoice sent via WhatsApp');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
