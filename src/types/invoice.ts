export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'paid'
  | 'partially_paid'
  | 'overdue'
  | 'cancelled'
  | 'void';

export interface InvoiceLineItem {
  id?: string;
  date?: string;
  entryDate?: string;
  description: string;
  productName?: string | null;
  quantity?: number;
  unit?: string | null;
  amount: number;
  entryType?: 'credit' | 'debit' | string;
}

export interface InvoiceProductSummary {
  productName: string;
  variantLabel?: string | null;
  totalQuantity: number;
  unit?: string | null;
  avgRate?: number;
  totalAmount: number;
  paidAmount?: number;
  outstandingAmount?: number;
  rateBreakdown?: string | null;
}

export interface InvoiceCustomer {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  accountBalance?: number | string | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  userId: string | InvoiceCustomer;
  customer?: InvoiceCustomer | null;
  customerName?: string;
  billingMonth?: number;
  billingYear?: number;
  billingPeriod?: { month: number; year: number };
  previousBalance?: number;
  totalCharges: number;
  orderCredits?: number;
  totalPayments?: number;
  totalAdjustments?: number;
  totalRefunds?: number;
  netAmountDue: number;
  status: InvoiceStatus | string;
  lineItems?: InvoiceLineItem[];
  productSummary?: InvoiceProductSummary[];
  billDate?: string | null;
  sentDate?: string | null;
  sentAt?: string | null;
  sentVia?: string | null;
  paidDate?: string | null;
  paidAt?: string | null;
  voidReason?: string | null;
  notes?: string | null;
  billingCutoffDate?: string | null;
  generatedBy?: string | null;
  replacedByInvoice?: string | null;
  replacedInvoiceId?: string | null;
  isEarlyBilling?: boolean;
  createdAt: string;
}

export interface InvoiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  customerId?: string;
  month?: number;
  year?: number;
  from?: string;
  to?: string;
}

export const INVOICE_STATUSES: InvoiceStatus[] = [
  'draft',
  'sent',
  'paid',
  'partially_paid',
  'overdue',
  'cancelled',
  'void',
];
