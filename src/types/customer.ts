export interface Address {
  id?: string;
  type?: string;
  street?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface DeliveryConfig {
  assignedArea?: string | null;
  assignedAreaName?: string | null;
  deliverySequence?: number | null;
  slot?: string | null;
}

export interface Customer {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  role: string;
  isActive: boolean;
  addresses?: Address[];
  accountBalance?: number;
  pendingAmount?: number;
  totalSpent?: number;
  areaId?: string | null;
  areaName?: string | null;
  deliveryConfig?: DeliveryConfig | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  areaId?: string;
  balance?: 'positive' | 'negative' | 'zero' | 'non_positive';
  sortBy?: 'createdAt' | 'name' | 'accountBalance';
  sortOrder?: 'asc' | 'desc';
}

export interface LedgerEntryItem {
  description: string;
  productId?: string | null;
  productName?: string | null;
  variantLabel?: string | null;
  quantity?: number | null;
  unit?: string | null;
  rate?: number | null;
  amount: number;
}

export interface UnitQuantityTotal {
  unit: string | null;
  quantity: number;
}

export interface ProductQuantityTotal {
  productId?: string | null;
  productName: string;
  variantLabel?: string | null;
  unit: string | null;
  quantity: number;
  amount: number;
}

export interface CollectionMeta {
  session?: string | null;
  actualQty?: number | null;
  unit?: string | null;
  ratePerLiter?: number | null;
  fatContent?: number | null;
  snf?: number | null;
  status?: string | null;
}

export interface LedgerEntry {
  id?: string;
  date: string;
  description: string;
  category?: string;
  txnType?: string | null;
  type: 'debit' | 'credit';
  amount: number;
  transactionId?: string | null;
  notes?: string | null;
  recordedBy?: string | null;
  isEditable?: boolean;
  referenceId?: string | null;
  paymentType?: string | null;
  status?: string | null;
  reconciled?: boolean;
  items?: LedgerEntryItem[];
  collectionMeta?: CollectionMeta | null;
}

export interface LedgerSummary {
  debit: number;
  credit: number;
  net: number;
  count: number;
  deliveryCount?: number;
  deliveryCharges?: number;
  unitTotals?: UnitQuantityTotal[];
  productTotals?: ProductQuantityTotal[];
  period: {
    month: number;
    year: number;
    startDate: string;
    endDate: string;
  };
}

export interface CustomerLedger {
  entries: LedgerEntry[];
  summary: LedgerSummary;
}
