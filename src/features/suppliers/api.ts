import { api } from '@/lib/api-client';
import { getId, normalizeList, unwrapData } from '@/lib/utils';
import type { CollectionMeta, LedgerEntry, LedgerEntryItem } from '@/types/customer';
import type { Supplier, SupplierListParams } from '@/types/supplier';

type RawRecord = Record<string, unknown>;

export function toSupplier(raw: unknown): Supplier {
  const o = (raw ?? {}) as RawRecord;
  const sessions: string[] = Array.isArray(o.collectionSessions)
    ? (o.collectionSessions as string[])
    : [
        ...(o.morningSession !== false ? ['morning'] : []),
        ...(o.eveningSession === true ? ['evening'] : []),
      ];
  const flatBank =
    o.bankAccountNo || o.bankIfsc || o.bankName || o.bankHolderName
      ? {
          accountNo: (o.bankAccountNo as string | null | undefined) ?? undefined,
          ifscCode: (o.bankIfsc as string | null | undefined) ?? undefined,
          bankName: (o.bankName as string | null | undefined) ?? undefined,
          holderName: (o.bankHolderName as string | null | undefined) ?? undefined,
        }
      : null;
  
  // Compute outstanding amount from balance if not provided
  // Backend returns `balance` field (positive = supplier is owed, negative = supplier owes)
  const balance = o.balance !== undefined ? Number(o.balance) : 0;
  const outstandingAmount = o.outstandingAmount !== undefined 
    ? Number(o.outstandingAmount) 
    : (balance > 0 ? balance : 0);
  const totalPaid = o.totalPaid !== undefined ? Number(o.totalPaid) : Math.max(0, -balance);

  return {
    id: getId(raw) || String(o.id ?? ''),
    name: String(o.name ?? ''),
    phone: (o.phone as string | null | undefined) ?? null,
    email: (o.email as string | null | undefined) ?? null,
    location: (o.location as string | null | undefined) ?? null,
    pincode: (o.pincode as string | null | undefined) ?? null,
    joiningDate: o.joiningDate !== undefined ? String(o.joiningDate) : null,
    collectionSessions: sessions,
    defaultMorningQty: o.defaultMorningQty !== undefined ? Number(o.defaultMorningQty) : undefined,
    defaultEveningQty:
      o.defaultEveningQty !== undefined
        ? Number(o.defaultEveningQty)
        : o.expectedEveningQty !== undefined
          ? Number(o.expectedEveningQty)
          : undefined,
    defaultRatePerLiter: o.defaultRatePerLiter !== undefined ? Number(o.defaultRatePerLiter) : undefined,
    outstandingAmount,
    totalPaid,
    isActive: o.isActive !== false,
    bankDetails: (o.bankDetails as Supplier['bankDetails']) ?? flatBank,
    notes: (o.notes as string | null | undefined) ?? null,
    createdAt: String(o.createdAt ?? new Date().toISOString()),
  };
}

/** Flatten the form shape (sessions + nested bank details) for the backend. */
function toSupplierPayload(data: unknown): RawRecord {
  const o = (data ?? {}) as RawRecord;
  const bank = (o.bankDetails ?? {}) as RawRecord;
  const sessions = Array.isArray(o.collectionSessions) ? (o.collectionSessions as string[]) : [];
  return {
    name: o.name,
    phone: o.phone,
    email: o.email || undefined,
    location: o.location || undefined,
    pincode: o.pincode || undefined,
    joiningDate: o.joiningDate || undefined,
    morningSession: sessions.includes('morning'),
    eveningSession: sessions.includes('evening'),
    defaultMorningQty: o.defaultMorningQty,
    expectedEveningQty: o.defaultEveningQty,
    defaultRatePerLiter: o.defaultRatePerLiter,
    bankAccountNo: bank.accountNo || undefined,
    bankIfsc: bank.ifscCode || undefined,
    bankName: bank.bankName || undefined,
    bankHolderName: bank.holderName || undefined,
    notes: o.notes || undefined,
  };
}

function toPassbookEntry(raw: unknown, index: number): LedgerEntry {
  const o = (raw ?? {}) as RawRecord;
  const amount = Number(o.amount ?? 0);
  const rawType = String(o.type ?? o.entryType ?? (amount < 0 ? 'credit' : 'debit')).toLowerCase();
  const items: LedgerEntryItem[] = Array.isArray(o.items)
    ? o.items
        .filter((item): item is RawRecord => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          description: typeof item.description === 'string' && item.description.trim()
            ? item.description.trim()
            : typeof item.productName === 'string' && item.productName.trim()
              ? item.productName.trim()
              : 'Item',
          productId: typeof item.productId === 'string' ? item.productId : null,
          productName: typeof item.productName === 'string' ? item.productName : null,
          variantLabel: typeof item.variantLabel === 'string' ? item.variantLabel : null,
          quantity:
            item.quantity !== null && item.quantity !== undefined && item.quantity !== '' && Number.isFinite(Number(item.quantity))
              ? Number(item.quantity)
              : null,
          unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : null,
          rate:
            item.rate !== null && item.rate !== undefined && item.rate !== '' && Number.isFinite(Number(item.rate))
              ? Number(item.rate)
              : null,
          amount: Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0,
        }))
    : [];
  const rawMeta = o.collectionMeta && typeof o.collectionMeta === 'object' ? (o.collectionMeta as RawRecord) : null;
  const collectionMeta: CollectionMeta | null = rawMeta
    ? {
        session: typeof rawMeta.session === 'string' ? rawMeta.session : null,
        actualQty:
          rawMeta.actualQty !== null && rawMeta.actualQty !== undefined && Number.isFinite(Number(rawMeta.actualQty))
            ? Number(rawMeta.actualQty)
            : null,
        unit: typeof rawMeta.unit === 'string' ? rawMeta.unit : null,
        ratePerLiter:
          rawMeta.ratePerLiter !== null && rawMeta.ratePerLiter !== undefined && Number.isFinite(Number(rawMeta.ratePerLiter))
            ? Number(rawMeta.ratePerLiter)
            : null,
        fatContent:
          rawMeta.fatContent !== null && rawMeta.fatContent !== undefined && Number.isFinite(Number(rawMeta.fatContent))
            ? Number(rawMeta.fatContent)
            : null,
        snf:
          rawMeta.snf !== null && rawMeta.snf !== undefined && Number.isFinite(Number(rawMeta.snf))
            ? Number(rawMeta.snf)
            : null,
        status: typeof rawMeta.status === 'string' ? rawMeta.status : null,
      }
    : null;
  return {
    id: getId(raw) || `supplier-ledger-${index}`,
    date: String(o.effectiveDate ?? o.date ?? o.createdAt ?? new Date().toISOString()),
    description: String(o.description ?? o.notes ?? o.category ?? o.txnCategory ?? 'Entry'),
    category:
      typeof o.category === 'string' && o.category.trim()
        ? o.category
        : typeof o.txnCategory === 'string' && o.txnCategory.trim()
          ? o.txnCategory
          : undefined,
    txnType: typeof o.txnType === 'string' ? o.txnType : null,
    type: rawType.includes('credit') ? 'credit' : 'debit',
    amount: Math.abs(Number.isNaN(amount) ? 0 : amount),
    transactionId:
      (o.paymentRef as string | null | undefined) ??
      (o.transactionId as string | null | undefined) ??
      (o.transactionRef as string | null | undefined) ??
      null,
    referenceId: typeof o.referenceId === 'string' ? o.referenceId : null,
    paymentType:
      (o.paymentMethod as string | null | undefined) ??
      (o.paymentType as string | null | undefined) ??
      null,
    status: typeof o.status === 'string' ? o.status : null,
    reconciled: Boolean(o.reconciled),
    notes: (o.notes as string | null | undefined) ?? null,
    items,
    collectionMeta,
  };
}

export interface SupplierPaymentInput {
  supplierId: string;
  amount: number;
  fromDate?: string;
  toDate?: string;
  paymentMethod?: string;
  transactionRef?: string;
  notes?: string;
}

export interface SupplierAdjustmentInput {
  type: 'debit' | 'credit';
  category?: 'advance' | 'transport' | 'quality_bonus' | 'quality_penalty' | 'rounding' | 'payment_difference' | 'other';
  amount: number;
  date?: string;
  description?: string;
}

export const suppliersApi = {
  async list(params: SupplierListParams = {}): Promise<{
    items: Supplier[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const res = await api.get<unknown>('/api/suppliers', {
      ...(params as Record<string, string | number | boolean | null | undefined>),
    });
    const { items, meta } = normalizeList<unknown>(res, ['suppliers']);
    return { items: items.map(toSupplier), meta };
  },

  async get(id: string): Promise<Supplier> {
    const res = await api.get<unknown>(`/api/suppliers/${id}`);
    return toSupplier(unwrapData<unknown>(res));
  },

  async create(data: unknown): Promise<Supplier> {
    const wantsActive = (data as { isActive?: boolean } | null)?.isActive;
    const res = await api.post<unknown>('/api/suppliers', toSupplierPayload(data));
    const created = toSupplier(unwrapData<unknown>(res));
    if (wantsActive === false) {
      await api.patch<unknown>(`/api/suppliers/${created.id}/status`, { isActive: false });
      return { ...created, isActive: false };
    }
    return created;
  },

  async update(id: string, data: unknown): Promise<Supplier> {
    const wantsActive = (data as { isActive?: boolean } | null)?.isActive;
    const res = await api.put<unknown>(`/api/suppliers/${id}`, toSupplierPayload(data));
    const updated = toSupplier(unwrapData<unknown>(res));
    if (wantsActive !== undefined && wantsActive !== updated.isActive) {
      await api.patch<unknown>(`/api/suppliers/${id}/status`, { isActive: wantsActive });
      return { ...updated, isActive: wantsActive };
    }
    return updated;
  },

  async remove(id: string): Promise<void> {
    await api.delete<unknown>(`/api/suppliers/${id}`);
  },

  async setStatus(id: string, isActive: boolean): Promise<Supplier> {
    const res = await api.patch<unknown>(`/api/suppliers/${id}/status`, { isActive });
    const data = unwrapData<unknown>(res) as RawRecord | null;
    return toSupplier(data?.supplier ?? data);
  },

  async passbook(id: string, params?: { startDate?: string; endDate?: string }): Promise<LedgerEntry[]> {
    const hasRange = Boolean(params?.startDate && params?.endDate);
    const allEntries: LedgerEntry[] = [];
    let page = 1;

    while (true) {
      const res = await api.get<unknown>(`/api/suppliers/${id}/passbook`, {
        startDate: params?.startDate || undefined,
        endDate: params?.endDate || undefined,
        page: hasRange ? page : undefined,
        limit: hasRange ? 100 : undefined,
      });
      if (!res || typeof res !== 'object') break;
      const root = res as RawRecord;
      const payload = (root.data ?? root) as unknown;
      const arr = Array.isArray(payload)
        ? payload
        : payload && typeof payload === 'object' && Array.isArray((payload as RawRecord).entries)
          ? ((payload as RawRecord).entries as unknown[])
          : [];
      allEntries.push(...arr.map((item, idx) => toPassbookEntry(item, allEntries.length + idx)));

      const meta = (root.meta ?? (payload && typeof payload === 'object' ? (payload as RawRecord).meta : undefined)) as
        | RawRecord
        | undefined;
      const totalPages = Number(meta?.totalPages ?? 1);
      if (!hasRange || page >= totalPages || arr.length === 0) break;
      page += 1;
    }

    return allEntries;
  },

  async collectionTotal(supplierId: string, from?: string, to?: string): Promise<{
    collectionTotal: number;
    collectionCount: number;
    adjustmentNet: number;
    grandTotal: number;
    adjustmentCount: number;
  }> {
    try {
      const res = await api.get<RawRecord | number>('/api/supplier-payments/collection-total', {
        supplierId,
        startDate: from || undefined,
        endDate: to || undefined,
      });
      const data = unwrapData<RawRecord | number>(res);
      if (typeof data === 'number') return { collectionTotal: data, collectionCount: 0, adjustmentNet: 0, grandTotal: data, adjustmentCount: 0 };
      if (data && typeof data === 'object') {
        const collectionTotal = typeof data.collectionTotal === 'number' ? data.collectionTotal : 
          typeof data.total === 'number' ? data.total : 
          typeof data.amount === 'number' ? data.amount : 0;
        const grandTotal = typeof data.grandTotal === 'number' ? data.grandTotal : collectionTotal;
        return {
          collectionTotal,
          collectionCount: typeof data.collectionCount === 'number' ? data.collectionCount : 0,
          adjustmentNet: typeof data.adjustmentNet === 'number' ? data.adjustmentNet : 0,
          grandTotal,
          adjustmentCount: typeof data.adjustmentCount === 'number' ? data.adjustmentCount : 0,
        };
      }
      return { collectionTotal: 0, collectionCount: 0, adjustmentNet: 0, grandTotal: 0, adjustmentCount: 0 };
    } catch {
      return { collectionTotal: 0, collectionCount: 0, adjustmentNet: 0, grandTotal: 0, adjustmentCount: 0 };
    }
  },

  async recordSupplierPayment(data: SupplierPaymentInput): Promise<unknown> {
    const res = await api.post<unknown>('/api/supplier-payments', {
      supplierId: data.supplierId,
      amount: data.amount,
      paymentMethod: data.paymentMethod,
      paymentRef: data.transactionRef || undefined,
      notes: data.notes || undefined,
      fromDate: data.fromDate,
      toDate: data.toDate,
      description: data.notes || 'Supplier payment',
    });
    return unwrapData<unknown>(res);
  },

  /** Alias kept for backwards compatibility. */
  async recordPayment(data: SupplierPaymentInput): Promise<unknown> {
    return suppliersApi.recordSupplierPayment(data);
  },

  async recordAdjustment(id: string, data: SupplierAdjustmentInput): Promise<unknown> {
    const res = await api.post<unknown>(`/api/suppliers/${id}/adjustments`, {
      amount: data.amount,
      entryType: data.type,
      category: data.category ?? 'other',
      effectiveDate: data.date || undefined,
      description: data.description || data.category || 'Adjustment',
    });
    return unwrapData<unknown>(res);
  },

  async deleteAdjustment(id: string, adjId: string, voidReason: string): Promise<unknown> {
    const res = await api.delete<unknown>(`/api/suppliers/${id}/adjustments/${adjId}`, {
      void_reason: voidReason,
    });
    return unwrapData<unknown>(res);
  },
};
