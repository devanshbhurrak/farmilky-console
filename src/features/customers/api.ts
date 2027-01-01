import { api } from '@/lib/api-client';
import { currentISTYearMonth, getId, getMonthBounds, normalizeList, unwrapData } from '@/lib/utils';
import type { Area } from '@/types/area';
import type {
  Customer,
  CustomerLedger,
  CustomerListParams,
  LedgerEntry,
  LedgerEntryItem,
  LedgerSummary,
  ProductQuantityTotal,
  UnitQuantityTotal,
} from '@/types/customer';
import type { Order } from '@/types/order';
import type { Product } from '@/types/product';
import type { Subscription } from '@/types/subscription';

type RawRecord = Record<string, unknown>;

function toAddressArray(o: RawRecord): Customer['addresses'] {
  if (Array.isArray(o.addresses)) return o.addresses as Customer['addresses'];
  if (o.address) return [o.address] as Customer['addresses'];
  return undefined;
}

function toCustomer(raw: unknown): Customer {
  const o = (raw ?? {}) as RawRecord;
  const userObj = (o.user && typeof o.user === 'object' ? o.user : o) as RawRecord;
  const id = getId(userObj) || String(userObj.id ?? '');
  return {
    id,
    name: String(userObj.name ?? ''),
    email: (userObj.email as string | null | undefined) ?? null,
    phone: (userObj.phone as string | null | undefined) ?? null,
    role: String(userObj.role ?? 'customer'),
    isActive: userObj.isActive !== false,
    addresses: toAddressArray(userObj),
    accountBalance: Number(userObj.accountBalance ?? userObj.pendingAmount ?? 0),
    pendingAmount: Number(userObj.pendingAmount ?? userObj.accountBalance ?? 0),
    totalSpent: userObj.totalSpent !== undefined ? Number(userObj.totalSpent) : undefined,
    areaId:
      (userObj.assignedAreaId as string | null | undefined) ??
      (userObj.areaId as string | null | undefined) ??
      null,
    areaName:
      (userObj.areaName as string | null | undefined) ??
      (userObj.deliveryConfig as { assignedAreaName?: string } | null | undefined)?.assignedAreaName ??
      null,
    deliveryConfig:
      (userObj.deliveryConfig as Customer['deliveryConfig']) ??
      (userObj.assignedAreaId !== undefined || userObj.deliverySequence !== undefined
        ? {
            assignedArea:
              (userObj.assignedAreaId as string | null | undefined) ?? undefined,
            deliverySequence:
              userObj.deliverySequence === null || userObj.deliverySequence === undefined
                ? undefined
                : Number(userObj.deliverySequence),
          }
        : null),
    createdAt: String(userObj.createdAt ?? new Date().toISOString()),
    updatedAt: userObj.updatedAt !== undefined ? String(userObj.updatedAt) : undefined,
  };
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function toLedgerEntryItem(raw: unknown): LedgerEntryItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as RawRecord;
  const qty = finiteNumber(o.quantity);
  const rate = finiteNumber(o.rate);
  const amount = finiteNumber(o.amount) ?? 0;
  const productName = stringOrNull(o.productName);
  const description = stringOrNull(o.description) ?? productName ?? 'Item';
  return {
    description,
    productId: stringOrNull(o.productId),
    productName,
    variantLabel: stringOrNull(o.variantLabel),
    quantity: qty ?? null,
    unit: stringOrNull(o.unit),
    rate: rate ?? null,
    amount,
  };
}

export function toLedgerEntry(raw: unknown, index: number): LedgerEntry {
  const o = (raw ?? {}) as RawRecord;
  const amount = Number(o.amount ?? 0);
  const rawType = o.entryType ?? o.type;
  const type: 'debit' | 'credit' =
    rawType !== undefined && rawType !== null
      ? String(rawType).toLowerCase().includes('credit')
        ? 'credit'
        : 'debit'
      : amount < 0
        ? 'credit'
        : 'debit';
  const txnType = stringOrNull(o.txnType);
  const items = Array.isArray(o.items)
    ? (o.items.map(toLedgerEntryItem).filter(Boolean) as LedgerEntryItem[])
    : [];
  return {
    id: getId(raw) || `ledger-${index}`,
    date: String(o.effectiveDate ?? o.date ?? o.receivedDate ?? o.createdAt ?? new Date().toISOString()),
    description: String(o.description ?? o.notes ?? o.category ?? o.txnCategory ?? 'Entry'),
    category: stringOrNull(o.category) ?? stringOrNull(o.txnCategory) ?? txnType ?? undefined,
    txnType,
    type,
    amount: Math.abs(Number.isNaN(amount) ? 0 : amount),
    transactionId: stringOrNull(o.paymentRef) ?? stringOrNull(o.transactionId) ?? stringOrNull(o.txnNumber),
    notes: stringOrNull(o.notes),
    recordedBy: o.recordedBy !== undefined ? String(o.recordedBy) : null,
    // Only `payment` entries are editable through the payments API; delivery
    // and adjustment rows must be changed through their own modules.
    isEditable: txnType === 'payment' && o.status !== 'voided' && o.status !== 'deleted',
    referenceId: stringOrNull(o.referenceId),
    paymentType: stringOrNull(o.paymentMethod) ?? stringOrNull(o.paymentType),
    status: stringOrNull(o.status),
    reconciled: Boolean(o.reconciled),
    items,
  };
}

function finiteNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildLedgerSummary(
  raw: unknown,
  entries: LedgerEntry[],
  period: { month: number; year: number; startDate: string; endDate: string },
): LedgerSummary {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawRecord;
  const computedDebit = entries.filter((e) => e.type === 'debit').reduce((sum, e) => sum + e.amount, 0);
  const computedCredit = entries.filter((e) => e.type === 'credit').reduce((sum, e) => sum + e.amount, 0);
  const debit = roundMoney(finiteNumber(o.debit) ?? computedDebit);
  const credit = roundMoney(finiteNumber(o.credit) ?? computedCredit);
  const count = finiteNumber(o.count) ?? entries.length;
  const rawPeriod = (o.period && typeof o.period === 'object' ? o.period : {}) as RawRecord;
  const unitTotals: UnitQuantityTotal[] = Array.isArray(o.unitTotals)
    ? o.unitTotals
        .filter((u): u is RawRecord => Boolean(u && typeof u === 'object'))
        .map((u) => ({
          unit: stringOrNull(u.unit),
          quantity: finiteNumber(u.quantity) ?? 0,
        }))
        .filter((u) => u.quantity > 0)
    : [];
  const productTotals: ProductQuantityTotal[] = Array.isArray(o.productTotals)
    ? o.productTotals
        .filter((p): p is RawRecord => Boolean(p && typeof p === 'object'))
        .map((p) => ({
          productId: stringOrNull(p.productId),
          productName: stringOrNull(p.productName) ?? 'Item',
          variantLabel: stringOrNull(p.variantLabel),
          unit: stringOrNull(p.unit),
          quantity: finiteNumber(p.quantity) ?? 0,
          amount: finiteNumber(p.amount) ?? 0,
        }))
        .filter((p) => p.quantity > 0)
    : [];
  return {
    debit,
    credit,
    net: roundMoney(finiteNumber(o.net) ?? debit - credit),
    count,
    deliveryCount: finiteNumber(o.deliveryCount),
    deliveryCharges: finiteNumber(o.deliveryCharges),
    unitTotals,
    productTotals,
    period: {
      month: finiteNumber(rawPeriod.month) ?? period.month,
      year: finiteNumber(rawPeriod.year) ?? period.year,
      startDate: stringOrNull(rawPeriod.startDate) ?? period.startDate,
      endDate: stringOrNull(rawPeriod.endDate) ?? period.endDate,
    },
  };
}

function unwrapArray<T>(response: unknown, nestedKeys: string[] = []): T[] {
  if (Array.isArray(response)) return response as T[];
  if (!response || typeof response !== 'object') return [];
  const root = response as RawRecord;
  const data = (root.data ?? root.result ?? response) as unknown;
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const obj = data as RawRecord;
    for (const k of [...nestedKeys, 'subscriptions', 'items', 'data', 'results', 'entries', 'list']) {
      if (Array.isArray(obj[k])) return obj[k] as T[];
    }
  }
  return [];
}

interface CustomerFormData {
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  isActive?: boolean;
  password?: string;
  address?: { street?: string; city?: string; pincode?: string };
  deliveryConfig?: { assignedArea?: string; deliverySequence?: number };
}

function toCustomerPayload(data: unknown, mode: 'create' | 'update'): RawRecord {
  const o = (data ?? {}) as CustomerFormData;
  const isUpdate = mode === 'update';
  const payload: RawRecord = {};

  if (o.name !== undefined) payload.name = o.name;
  if (o.phone !== undefined) payload.phone = o.phone;
  if (o.role !== undefined) payload.role = o.role;
  if (o.password) payload.password = o.password;
  if ('isActive' in o && o.isActive !== undefined) payload.isActive = o.isActive;

  if ('email' in o) {
    const email = typeof o.email === 'string' ? o.email.trim() : '';
    // Updates must send null to clear an existing email; creates omit it.
    payload.email = email || (isUpdate ? null : undefined);
  }

  if (o.deliveryConfig !== undefined) {
    const area = o.deliveryConfig.assignedArea?.trim() || '';
    const seq = o.deliveryConfig.deliverySequence;
    const validSeq = typeof seq === 'number' && Number.isFinite(seq) ? seq : undefined;
    if (isUpdate) {
      // Explicit null clears the stored value.
      payload.assignedAreaId = area || null;
      payload.deliverySequence = validSeq ?? null;
    } else {
      if (area) payload.assignedAreaId = area;
      if (validSeq !== undefined) payload.deliverySequence = validSeq;
    }
  }

  if (o.address) {
    const { street, city, pincode } = o.address;
    payload.address = { street, city, pincode };
  }
  return payload;
}

export interface RecordPaymentInput {
  userId: string;
  amount: number;
  paymentMethod?: string;
  date?: string;
  transactionId?: string;
  notes?: string;
}

export interface RecordAdjustmentInput {
  type?: string;
  amount: number;
  date?: string;
  notes?: string;
}

export const customersApi = {
  async list(params: CustomerListParams = {}): Promise<{
    items: Customer[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const res = await api.get<unknown>('/api/users/admin/all', {
      ...(params as Record<string, string | number | boolean | null | undefined>),
      role: 'customer',
    });
    const { items, meta } = normalizeList<unknown>(res, ['customers']);
    return { items: items.map(toCustomer), meta };
  },

  async get(id: string): Promise<Customer> {
    const res = await api.get<unknown>(`/api/users/admin/${id}`);
    return toCustomer(unwrapData<unknown>(res));
  },

  async create(data: unknown): Promise<Customer> {
    const res = await api.post<unknown>('/api/users/admin/create', toCustomerPayload(data, 'create'));
    return toCustomer(unwrapData<unknown>(res));
  },

  async update(id: string, data: unknown): Promise<Customer> {
    const res = await api.put<unknown>(`/api/users/admin/${id}`, toCustomerPayload(data, 'update'));
    return toCustomer(unwrapData<unknown>(res));
  },

  async remove(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete<{
      success?: boolean;
      data?: { deleted: boolean; id: string };
    }>(`/api/users/admin/${id}`);
    return unwrapData<{ deleted: boolean; id: string }>(res);
  },

  async updateDeliveryConfig(id: string, data: unknown): Promise<Customer> {
    const res = await api.put<unknown>(`/api/users/admin/${id}/delivery-config`, data);
    return toCustomer(unwrapData<unknown>(res));
  },

  async activeSubscriptions(userId: string): Promise<Subscription[]> {
    const res = await api.get<unknown>(`/api/subscriptions/admin/user/${userId}/active`);
    return unwrapArray<Subscription>(res).map((s) => {
      const o = s as unknown as RawRecord;
      return { ...(s as object), id: getId(s) || String(o.id ?? '') } as Subscription;
    });
  },

  async passbook(
    userId: string,
    params: { month?: number; year?: number } = {},
  ): Promise<LedgerEntry[]> {
    const res = await api.get<unknown>(`/api/payments/${userId}`, {
      month: params.month,
      year: params.year,
    });
    return unwrapArray<unknown>(res, ['ledger', 'payments']).map(toLedgerEntry);
  },

  /**
   * Entire month ledger in a single request: every transaction plus the
   * debit/credit/net totals. Unlike `passbook` this is not paginated, so the
   * summary always reflects the full month.
   */
  async customerLedger(
    userId: string,
    params: { month?: number; year?: number } = {},
  ): Promise<CustomerLedger> {
    const currentYM = currentISTYearMonth();
    const month = params.month ?? currentYM.month;
    const year = params.year ?? currentYM.year;
    const res = await api.get<unknown>(`/api/payments/${userId}/ledger`, { month, year });
    const payload = unwrapData<unknown>(res);
    const obj = (payload && typeof payload === 'object' ? payload : {}) as RawRecord;
    const rawEntries = Array.isArray(obj.entries)
      ? obj.entries
      : Array.isArray(obj.ledger)
        ? obj.ledger
        : [];
    const entries = rawEntries.map(toLedgerEntry);
    const { from: startDate, to: endDate } = getMonthBounds(year, month);
    const period = {
      month,
      year,
      startDate,
      endDate,
    };
    return { entries, summary: buildLedgerSummary(obj.summary, entries, period) };
  },

  async recordPayment(data: RecordPaymentInput): Promise<unknown> {
    const res = await api.post<unknown>('/api/payments/admin/record', data);
    return unwrapData<unknown>(res);
  },

  async recordAdjustment(userId: string, data: RecordAdjustmentInput): Promise<unknown> {
    const res = await api.post<unknown>(`/api/users/admin/${userId}/adjustments`, data);
    return unwrapData<unknown>(res);
  },

  async customerOrders(
    userId: string,
    params: { page?: number; limit?: number } = {},
  ): Promise<{
    items: Order[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const res = await api.get<unknown>('/api/orders/admin/all', {
      customerId: userId,
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    });
    const { items, meta } = normalizeList<unknown>(res, ['orders']);
    return {
      items: items.map((o) => {
        const r = o as RawRecord;
        return { ...(o as object), id: getId(o) || String(r.id ?? '') } as Order;
      }),
      meta,
    };
  },

  async areasLite(): Promise<Area[]> {
    const first = normalizeList<Area>(
      await api.get<unknown>('/api/areas', { page: 1, limit: 100 }),
      ['areas'],
    );
    const items = [...first.items];
    for (let page = 2; page <= first.meta.totalPages; page += 1) {
      const next = normalizeList<Area>(
        await api.get<unknown>('/api/areas', { page, limit: 100 }),
        ['areas'],
      );
      if (next.items.length === 0) break;
      items.push(...next.items);
    }
    return items;
  },

  async productsLite(): Promise<Product[]> {
    const res = await api.get<unknown>('/api/products', { limit: 100 });
    return normalizeList<Product>(res, ['products']).items;
  },
};
