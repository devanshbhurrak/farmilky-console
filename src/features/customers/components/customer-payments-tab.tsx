import * as React from 'react';
import { useForm } from 'react-hook-form';
import type { Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, MessageCircle, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DataTable } from '@/components/data/data-table';
import type { Column } from '@/components/data/data-table';
import { FormField } from '@/components/form/form-field';
import { cn, currentISTYearMonth, formatCurrency, formatDate, formatQuantity, getErrorMessage, getId, titleCase, todayLocal } from '@/lib/utils';
import { useCustomerLedger, useRecordAdjustment, useRecordPayment } from '../hooks';
import { CustomerLedgerDetailSheet } from './customer-ledger-detail-sheet';
import type { LedgerEntry, LedgerEntryItem, LedgerSummary } from '@/types/customer';

const collectSchema = z.object({
  amount: z.coerce.number().min(1, 'Amount must be at least ₹1'),
  date: z.string().min(1, 'Date is required'),
  paymentMethod: z.enum(['cash', 'upi', 'bank_transfer', 'card', 'online', 'COD']).default('cash'),
  transactionId: z.string().optional(),
  notes: z.string().optional(),
});

const adjustSchema = z.object({
  type: z.enum(['credit_adjustment', 'debit_adjustment']),
  amount: z.coerce.number().min(1, 'Amount must be at least ₹1'),
  date: z.string().min(1, 'Date is required'),
  notes: z.string().optional(),
});

type CollectValues = z.infer<typeof collectSchema>;
type AdjustValues = z.infer<typeof adjustSchema>;

export function CollectPaymentDialog({
  userId,
  open,
  onOpenChange,
  balance = 0,
  customerName,
  customerPhone,
  month,
  year,
}: {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  balance?: number;
  customerName?: string;
  customerPhone?: string | null;
  month?: number;
  year?: number;
}) {
  const record = useRecordPayment();
  const currentYM = React.useMemo(() => currentISTYearMonth(), []);
  const selectedMonth = month ?? currentYM.month;
  const selectedYear = year ?? currentYM.year;
  const [showQr, setShowQr] = React.useState(false);

  const { data: ledger } = useCustomerLedger(open ? userId : undefined, {
    month: selectedMonth,
    year: selectedYear,
  });

  const form = useForm<CollectValues>({
    resolver: zodResolver(collectSchema) as unknown as Resolver<CollectValues>,
    defaultValues: { amount: undefined as unknown as number, date: todayLocal(), paymentMethod: 'cash', transactionId: '', notes: '' },
  });

  React.useEffect(() => {
    if (open) {
      setShowQr(false);
      form.reset({
        amount: balance > 0 ? balance : (undefined as unknown as number),
        date: todayLocal(),
        paymentMethod: 'cash',
        transactionId: '',
        notes: '',
      });
    }
  }, [open, balance, form]);

  const watchedAmount = Number(form.watch('amount')) || 0;
  const upiId = (import.meta.env.VITE_UPI_ID as string | undefined) || '';
  const upiName = (import.meta.env.VITE_UPI_NAME as string | undefined) || 'Farmilky';
  const upiUri =
    upiId && watchedAmount > 0
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${watchedAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Farmilky Payment')}`
      : null;
  const waText = `Hi ${customerName || ''},\nYour outstanding balance is ₹${watchedAmount.toFixed(2)}. Please pay at the earliest.${upiId ? `\nPay to UPI: ${upiId}` : ''}`;
  const cleanPhone = (customerPhone || '').replace(/\D/g, '');
  const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}` : null;

  const productTotals = ledger?.summary.productTotals ?? [];

  async function submit(values: CollectValues) {
    await record.mutateAsync({
      userId,
      amount: values.amount,
      paymentMethod: values.paymentMethod,
      date: values.date,
      transactionId: values.transactionId || undefined,
      notes: values.notes || undefined,
    });
    form.reset({ amount: undefined as unknown as number, date: todayLocal(), paymentMethod: 'cash', transactionId: '', notes: '' });
    setShowQr(false);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Collect payment</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(submit)} className="flex flex-col">
          <DialogBody className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    {balance > 0 ? 'Current due' : balance < 0 ? 'Advance balance' : 'Account status'}
                  </p>
                  <p
                    className={cn(
                      'text-lg font-bold tabular-nums',
                      balance > 0 ? 'text-amber-700' : balance < 0 ? 'text-sky-700' : 'text-emerald-700',
                    )}
                  >
                    {balance === 0 ? 'Settled' : formatCurrency(Math.abs(balance))}
                  </p>
                </div>
                {balance > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => form.setValue('amount', balance, { shouldValidate: true, shouldDirty: true })}
                  >
                    Use full due
                  </Button>
                ) : null}
              </div>
              {productTotals.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2" aria-label="Selected month delivered summary">
                  {productTotals.map((pt, idx) => (
                    <span
                      key={`${pt.productId ?? pt.productName}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      <span className="font-medium">{pt.productName}</span>
                      <span className="text-slate-400">—</span>
                      <span className="font-semibold tabular-nums">{formatQuantity(pt.quantity, pt.unit)}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <FormField label="Amount" required error={form.formState.errors.amount?.message}>
              <Input type="number" min={1} step="0.01" inputMode="decimal" placeholder="₹ Amount received" {...form.register('amount')} />
            </FormField>

            {upiUri ? (
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={showQr ? 'secondary' : 'outline'}
                  className="w-fit gap-1.5"
                  onClick={() => setShowQr((v) => !v)}
                >
                  <QrCode className="size-4" aria-hidden />
                  {showQr ? 'Hide UPI QR' : 'Show UPI QR'}
                </Button>
                {showQr ? (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-center">
                    <QRCodeSVG value={upiUri} size={176} includeMargin />
                    <div className="text-xs text-slate-600">
                      <p className="font-semibold text-slate-900">{upiName}</p>
                      <p>{upiId}</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">{formatCurrency(watchedAmount)}</p>
                    </div>
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="size-3.5" aria-hidden />
                        Share on WhatsApp
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <FormField label="Date" required error={form.formState.errors.date?.message}>
              <Input type="date" {...form.register('date')} />
            </FormField>
            <FormField label="Method" required error={form.formState.errors.paymentMethod?.message}>
              <Select {...form.register('paymentMethod')}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="card">Card</option>
                <option value="online">Online</option>
                <option value="COD">COD</option>
              </Select>
            </FormField>
            <FormField label="Transaction ID" error={form.formState.errors.transactionId?.message}>
              <Input placeholder="UPI ref / receipt no." {...form.register('transactionId')} />
            </FormField>
            <FormField label="Notes" error={form.formState.errors.notes?.message}>
              <Input placeholder="Optional note" {...form.register('notes')} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={record.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={record.isPending}>
              Record payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdjustBalanceDialog({
  userId,
  open,
  onOpenChange,
}: {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const adjust = useRecordAdjustment();
  const form = useForm<AdjustValues>({
    resolver: zodResolver(adjustSchema) as unknown as Resolver<AdjustValues>,
    defaultValues: { type: 'credit_adjustment', amount: undefined as unknown as number, date: todayLocal(), notes: '' },
  });

  async function submit(values: AdjustValues) {
    await adjust.mutateAsync({
      userId,
      data: {
        amount: values.amount,
        type: values.type,
        date: values.date,
        notes: values.notes || undefined,
      },
    });
    form.reset({ type: 'credit_adjustment', amount: undefined as unknown as number, date: todayLocal(), notes: '' });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Balance adjustment</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(submit)} className="flex flex-col">
          <DialogBody className="flex flex-col gap-4">
            <FormField label="Adjustment type" required error={form.formState.errors.type?.message}>
              <Select {...form.register('type')}>
                <option value="credit_adjustment">Credit adjustment (reduce due)</option>
                <option value="debit_adjustment">Debit adjustment (increase due)</option>
              </Select>
            </FormField>
            <FormField label="Amount" required error={form.formState.errors.amount?.message}>
              <Input type="number" min={1} placeholder="₹ Amount" {...form.register('amount')} />
            </FormField>
            <FormField label="Date" required error={form.formState.errors.date?.message}>
              <Input type="date" {...form.register('date')} />
            </FormField>
            <FormField label="Notes" error={form.formState.errors.notes?.message}>
              <Input placeholder="Reason for adjustment" {...form.register('notes')} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={adjust.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={adjust.isPending}>
              Save adjustment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  card: 'Card',
  online: 'Online',
  cod: 'COD',
};

function paymentMethodLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return PAYMENT_METHOD_LABELS[value.toLowerCase()] ?? titleCase(value);
}

function formatItemLine(item: LedgerEntryItem): string {
  const name = item.productName || item.description || 'Item';
  const qty = item.quantity != null && item.quantity > 0 ? formatQuantity(item.quantity, item.unit) : '';
  return qty ? `${name} — ${qty}` : name;
}

function TransactionItemsList({ items }: { items?: LedgerEntryItem[] }) {
  const visible = (items ?? []).filter((item) => item.quantity != null && item.quantity > 0);
  if (visible.length === 0) return null;

  return (
    <ul className="mt-1 space-y-0.5 text-xs text-slate-600" aria-label="Delivered items">
      {visible.map((item, idx) => (
        <li key={`${item.productId ?? item.description}-${idx}`} className="flex flex-wrap items-center gap-x-1.5">
          <span className="font-medium text-slate-700">{formatItemLine(item)}</span>
          {item.variantLabel ? <span className="text-slate-400">({item.variantLabel})</span> : null}
          {item.rate != null && item.rate > 0 ? (
            <span className="text-[11px] text-slate-400">@ {formatCurrency(item.rate)}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function LedgerSummaryBar({
  summary,
  loading,
  error,
  onRetry,
}: {
  summary?: LedgerSummary;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const netTone =
    summary && summary.net > 0
      ? 'text-rose-700'
      : summary && summary.net < 0
        ? 'text-emerald-700'
        : 'text-slate-900';

  const unitTotals = summary?.unitTotals ?? [];
  const productTotals = summary?.productTotals ?? [];
  const deliveryCount = summary?.deliveryCount ?? 0;
  const deliveryCharges = summary?.deliveryCharges ?? 0;

  return (
    <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <p className="text-xs font-semibold text-slate-700">Month summary</p>
        {summary ? (
          <p className="text-[11px] text-slate-400">
            {summary.count} {summary.count === 1 ? 'entry' : 'entries'}
          </p>
        ) : null}
      </div>
      <div
        className={cn(
          'bg-slate-50/70 px-3 py-2 text-xs text-slate-500',
          summary && summary.count > 0 && 'border-b border-slate-100',
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-medium text-slate-600">Delivered:</span>
          {loading ? (
            <span className="text-slate-400">Loading…</span>
          ) : error ? (
            <span className="inline-flex items-center gap-1.5 text-rose-600">
              <span>Unable to load</span>
              <button
                type="button"
                onClick={onRetry}
                className="font-medium underline underline-offset-2 hover:text-rose-700"
              >
                Retry
              </button>
            </span>
          ) : unitTotals.length > 0 ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {unitTotals.map((ut, idx) => (
                <span key={ut.unit ?? `none-${idx}`} className="inline-flex items-center gap-x-2">
                  {idx > 0 ? <span className="text-slate-300">·</span> : null}
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatQuantity(ut.quantity, ut.unit)}
                  </span>
                </span>
              ))}
              <span className="text-slate-300">·</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {formatCurrency(deliveryCharges)}
              </span>
              <span className="text-slate-400">
                ({deliveryCount} {deliveryCount === 1 ? 'delivery' : 'deliveries'})
              </span>
            </span>
          ) : (
            <span className="text-slate-500">
              No delivered quantities · {formatCurrency(deliveryCharges)} ({deliveryCount}{' '}
              {deliveryCount === 1 ? 'delivery' : 'deliveries'})
            </span>
          )}
        </div>
        {!loading && !error && productTotals.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Delivered product breakdown">
            {productTotals.map((pt, idx) => (
              <span
                key={`${pt.productId ?? pt.productName}-${pt.unit ?? 'none'}-${idx}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-[11px] text-slate-700"
              >
                <span className="font-medium text-slate-800">{pt.productName}</span>
                <span className="text-slate-400">—</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatQuantity(pt.quantity, pt.unit)}
                </span>
              </span>
            ))}
          </div>
        ) : null}
      </div>
      {summary && summary.count > 0 ? (
        <dl className="grid grid-cols-3 divide-x divide-slate-100">
          <div className="min-w-0 px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span className="size-1.5 rounded-full bg-amber-500" aria-hidden />
              Charges
            </dt>
            <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-amber-700">
              {formatCurrency(summary.debit)}
            </dd>
          </div>
          <div className="min-w-0 px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
              Payments
            </dt>
            <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-emerald-700">
              {formatCurrency(summary.credit)}
            </dd>
          </div>
          <div className="min-w-0 px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  summary.net > 0 ? 'bg-rose-500' : summary.net < 0 ? 'bg-emerald-500' : 'bg-slate-300',
                )}
                aria-hidden
              />
              Net
            </dt>
            <dd className={cn('mt-0.5 truncate text-sm font-semibold tabular-nums', netTone)}>
              {formatCurrency(summary.net)}
            </dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}

function LedgerCard({ entry, onSelect }: { entry: LedgerEntry; onSelect: (entry: LedgerEntry) => void }) {
  const isDebit = entry.type === 'debit';
  const method = paymentMethodLabel(entry.paymentType);
  const meta = [formatDate(entry.date), entry.category ? titleCase(entry.category) : null, method].filter(
    Boolean,
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:bg-slate-50/80 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-2.5">
          <span
            className={cn(
              'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full',
              isDebit ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700',
            )}
            aria-hidden
          >
            {isDebit ? <ArrowUpRight className="size-3.5" /> : <ArrowDownLeft className="size-3.5" />}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{entry.description}</p>
            <TransactionItemsList items={entry.items} />
            <p className="mt-0.5 truncate text-[11px] text-slate-500">{meta.join(' · ')}</p>
            {entry.txnType === 'payment' && entry.reconciled ? (
              <Badge variant="info" className="mt-1 px-1.5 py-0 text-[10px]">
                Reconciled
              </Badge>
            ) : null}
            {entry.transactionId ? (
              <p className="mt-0.5 truncate text-[11px] text-slate-400">Ref: {entry.transactionId}</p>
            ) : null}
            {entry.notes && entry.notes !== entry.description ? (
              <p className="mt-0.5 truncate text-[11px] text-slate-400">{entry.notes}</p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1 text-right">
          <div>
            <p
              className={cn(
                'text-sm font-bold tabular-nums whitespace-nowrap',
                isDebit ? 'text-amber-700' : 'text-emerald-700',
              )}
            >
              {isDebit ? '+' : '−'}
              {formatCurrency(entry.amount)}
            </p>
            <p className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">
              {isDebit ? 'Charge' : 'Payment'}
            </p>
          </div>
          <ChevronRight className="size-4 text-slate-300" aria-hidden />
        </div>
      </div>
    </button>
  );
}

export function CustomerPaymentsTab({
  userId,
  month,
  year,
}: {
  userId: string;
  month?: number;
  year?: number;
}) {
  const [selectedEntry, setSelectedEntry] = React.useState<LedgerEntry | null>(null);
  const currentYM = currentISTYearMonth();
  const selectedMonth = month ?? currentYM.month;
  const selectedYear = year ?? currentYM.year;
  const { data, isLoading, error, refetch } = useCustomerLedger(userId, {
    month: selectedMonth,
    year: selectedYear,
  });

  const columns: Column<LedgerEntry>[] = [
    {
      header: 'Date',
      className: 'whitespace-nowrap',
      cell: (e) => <span className="whitespace-nowrap">{formatDate(e.date)}</span>,
    },
    {
      header: 'Description',
      cell: (e) => {
        const meta = [e.category ? titleCase(e.category) : null, paymentMethodLabel(e.paymentType)]
          .filter(Boolean)
          .join(' · ');
        return (
          <button
            type="button"
            onClick={() => setSelectedEntry(e)}
            className="w-full text-left hover:underline-offset-2 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-medium text-slate-800 hover:text-primary-700">{e.description}</p>
              {e.txnType === 'payment' && e.reconciled ? (
                <Badge variant="info" className="px-1.5 py-0 text-[10px]">
                  Reconciled
                </Badge>
              ) : null}
            </div>
            <TransactionItemsList items={e.items} />
            {meta ? <p className="text-xs text-slate-500">{meta}</p> : null}
            {e.transactionId ? <p className="text-xs text-slate-400">Ref: {e.transactionId}</p> : null}
          </button>
        );
      },
    },
    {
      header: 'Debit',
      className: 'whitespace-nowrap',
      cell: (e) =>
        e.type === 'debit' ? (
          <span className="font-medium whitespace-nowrap text-amber-700">{formatCurrency(e.amount)}</span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      header: 'Credit',
      className: 'whitespace-nowrap',
      cell: (e) =>
        e.type !== 'debit' ? (
          <span className="font-medium whitespace-nowrap text-emerald-700">{formatCurrency(e.amount)}</span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      header: '',
      className: 'w-10 text-right',
      cell: (e) => (
        <button
          type="button"
          onClick={() => setSelectedEntry(e)}
          aria-label={`View details for ${e.description}`}
          className="inline-flex size-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none"
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      ),
    },
  ];

  return (
    <div>
      <LedgerSummaryBar
        summary={!isLoading && !error ? data?.summary : undefined}
        loading={isLoading}
        error={Boolean(error)}
        onRetry={() => void refetch()}
      />
      <DataTable<LedgerEntry>
        data={data?.entries ?? []}
        columns={columns}
        keyExtractor={(e, i) => getId(e) || `entry-${i}`}
        loading={isLoading}
        error={error ? getErrorMessage(error) : null}
        onRetry={() => refetch()}
        emptyTitle="No ledger entries"
        emptyMessage="Payments and charges for this month will appear here."
        renderCard={(entry) => <LedgerCard entry={entry} onSelect={setSelectedEntry} />}
      />
      <CustomerLedgerDetailSheet
        userId={userId}
        entry={selectedEntry}
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => {
          if (!open) setSelectedEntry(null);
        }}
      />
    </div>
  );
}
