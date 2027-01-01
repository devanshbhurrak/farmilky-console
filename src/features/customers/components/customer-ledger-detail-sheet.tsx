import * as React from 'react';
import { useForm } from 'react-hook-form';
import type { Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FormField } from '@/components/form/form-field';
import {
  useDeleteCustomerPayment,
  useReconcileCustomerPayment,
  useUpdateCustomerPayment,
} from '../hooks';
import { cn, formatCurrency, formatDate, formatQuantity, titleCase } from '@/lib/utils';
import type { LedgerEntry } from '@/types/customer';

const editPaymentSchema = z.object({
  amount: z.coerce.number().min(1, 'Amount must be at least ₹1'),
  date: z.string().min(1, 'Date is required'),
  paymentMethod: z.enum(['cash', 'upi', 'bank_transfer', 'card', 'online', 'COD']),
  notes: z.string().optional(),
  void_reason: z.string().trim().min(1, 'Reason is required for editing a payment'),
});

type EditPaymentValues = z.infer<typeof editPaymentSchema>;

const NON_CASH_METHODS = new Set(['upi', 'bank_transfer', 'card', 'online']);

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-slate-800">{value}</span>
    </div>
  );
}

function normalizeMethod(value: string | null | undefined): EditPaymentValues['paymentMethod'] {
  const lower = (value ?? '').toLowerCase();
  if (lower === 'upi') return 'upi';
  if (lower === 'bank_transfer') return 'bank_transfer';
  if (lower === 'card') return 'card';
  if (lower === 'online') return 'online';
  if (lower === 'cod') return 'COD';
  return 'cash';
}

export function CustomerLedgerDetailSheet({
  userId,
  entry,
  open,
  onOpenChange,
}: {
  userId: string;
  entry: LedgerEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [voidReason, setVoidReason] = React.useState('');

  const updatePayment = useUpdateCustomerPayment(userId);
  const deletePayment = useDeleteCustomerPayment(userId);
  const reconcilePayment = useReconcileCustomerPayment(userId);

  const form = useForm<EditPaymentValues>({
    resolver: zodResolver(editPaymentSchema) as unknown as Resolver<EditPaymentValues>,
    defaultValues: {
      amount: 0,
      date: '',
      paymentMethod: 'cash',
      notes: '',
      void_reason: '',
    },
  });

  const handleSheetOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setEditing(false);
        setVoidOpen(false);
        setVoidReason('');
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  React.useEffect(() => {
    if (!open || !entry) return;
    form.reset({
      amount: entry.amount,
      date: entry.date ? entry.date.slice(0, 10) : '',
      paymentMethod: normalizeMethod(entry.paymentType),
      notes: entry.notes ?? '',
      void_reason: '',
    });
  }, [open, entry, form]);

  if (!entry) return null;

  const isDebit = entry.type === 'debit';
  const isEditablePayment = Boolean(entry.isEditable && entry.id);
  const methodKey = (entry.paymentType ?? '').toLowerCase();
  const canReconcile = isEditablePayment && !entry.reconciled && NON_CASH_METHODS.has(methodKey);
  const itemLines = (entry.items ?? []).filter((item) => item.quantity != null && item.quantity > 0);
  const methodLabel = entry.paymentType
    ? entry.paymentType.toLowerCase() === 'upi'
      ? 'UPI'
      : entry.paymentType.toLowerCase() === 'cod'
        ? 'COD'
        : titleCase(entry.paymentType.replace(/_/g, ' '))
    : null;

  async function handleSaveEdit(values: EditPaymentValues) {
    if (!entry?.id) return;
    await updatePayment.mutateAsync({
      id: entry.id,
      data: {
        amount: values.amount,
        date: values.date,
        receivedDate: values.date,
        paymentMethod: values.paymentMethod,
        notes: values.notes?.trim() || undefined,
        void_reason: values.void_reason.trim(),
      },
    });
    setEditing(false);
    handleSheetOpenChange(false);
  }

  async function handleConfirmVoid() {
    const reason = voidReason.trim();
    if (!entry?.id || !reason) return;
    await deletePayment.mutateAsync({ id: entry.id, voidReason: reason });
    setVoidOpen(false);
    setVoidReason('');
    handleSheetOpenChange(false);
  }

  async function handleReconcile() {
    if (!entry?.id) return;
    await reconcilePayment.mutateAsync(entry.id);
    handleSheetOpenChange(false);
  }

  return (
    <>
      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editing ? 'Edit payment' : 'Transaction details'}</SheetTitle>
          </SheetHeader>
          <SheetBody className="flex flex-col gap-4">
            {!editing ? (
              <>
                <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-xl',
                        isDebit ? 'bg-amber-100/80 text-amber-700' : 'bg-emerald-100/80 text-emerald-700',
                      )}
                      aria-hidden
                    >
                      {isDebit ? <ArrowUpRight className="size-5" /> : <ArrowDownLeft className="size-5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-slate-900">{entry.description}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={isDebit ? 'warning' : 'success'} className="text-[10px]">
                          {isDebit ? 'Charge' : 'Payment'}
                        </Badge>
                        {entry.category ? (
                          <Badge variant="secondary" className="text-[10px]">
                            {titleCase(entry.category.replace(/_/g, ' '))}
                          </Badge>
                        ) : null}
                        {entry.txnType === 'payment' && entry.reconciled ? (
                          <Badge variant="info" className="text-[10px]">
                            Reconciled
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <p
                    className={cn(
                      'shrink-0 text-right text-lg font-bold tabular-nums',
                      isDebit ? 'text-amber-700' : 'text-emerald-700',
                    )}
                  >
                    {isDebit ? '+' : '−'}
                    {formatCurrency(entry.amount)}
                  </p>
                </div>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white px-4">
                  <DetailRow label="Date" value={entry.date ? formatDate(entry.date) : null} />
                  <DetailRow label="Payment method" value={methodLabel} />
                  <DetailRow label="Reference" value={entry.transactionId} />
                  {entry.txnType === 'payment' ? (
                    <DetailRow label="Reconciliation" value={entry.reconciled ? 'Confirmed' : 'Pending'} />
                  ) : null}
                  {entry.notes && entry.notes !== entry.description ? (
                    <DetailRow label="Notes" value={entry.notes} />
                  ) : null}
                </div>

                {itemLines.length > 0 ? (
                  <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Delivered items</p>
                    <ul className="divide-y divide-slate-100">
                      {itemLines.map((item, idx) => (
                        <li key={`${item.productId ?? item.description}-${idx}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800">
                              {item.productName || item.description}
                              {item.variantLabel ? (
                                <span className="ml-1 font-normal text-slate-400">({item.variantLabel})</span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatQuantity(item.quantity, item.unit)}
                              {item.rate != null && item.rate > 0 ? ` @ ${formatCurrency(item.rate)}` : ''}
                            </p>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                            {formatCurrency(item.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {isEditablePayment ? (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    {canReconcile ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void handleReconcile()}
                        loading={reconcilePayment.isPending}
                      >
                        <CheckCircle2 className="size-4" aria-hidden />
                        Mark reconciled
                      </Button>
                    ) : null}
                    <Button type="button" variant="outline" onClick={() => setEditing(true)}>
                      <Pencil className="size-4" aria-hidden />
                      Edit payment
                    </Button>
                    <Button type="button" variant="destructive" onClick={() => setVoidOpen(true)}>
                      <Trash2 className="size-4" aria-hidden />
                      Void payment
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <form onSubmit={form.handleSubmit(handleSaveEdit)} className="flex flex-col gap-4">
                <p className="text-xs text-slate-500">
                  Editing voids the original payment and records a replacement, then automatically re-applies FIFO settlement and syncs invoices.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Amount (₹)" required error={form.formState.errors.amount?.message}>
                    <Input type="number" min={1} step="0.01" inputMode="decimal" {...form.register('amount')} />
                  </FormField>
                  <FormField label="Date" required error={form.formState.errors.date?.message}>
                    <Input type="date" {...form.register('date')} />
                  </FormField>
                </div>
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
                <FormField label="Notes" error={form.formState.errors.notes?.message}>
                  <Input placeholder="Optional note" {...form.register('notes')} />
                </FormField>
                <FormField label="Reason for edit" required error={form.formState.errors.void_reason?.message}>
                  <Input placeholder="e.g. Corrected cash receipt amount" {...form.register('void_reason')} />
                </FormField>
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={updatePayment.isPending}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={updatePayment.isPending}>
                    Save changes
                  </Button>
                </div>
              </form>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Void payment?</DialogTitle>
            <DialogDescription>
              This voids the payment of {formatCurrency(entry.amount)} and updates the customer balance and invoices. Please provide a reason.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <FormField label="Reason" required>
              <Input
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g. Duplicate entry"
                autoFocus
              />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setVoidOpen(false)} disabled={deletePayment.isPending}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleConfirmVoid()}
              loading={deletePayment.isPending}
              disabled={!voidReason.trim()}
            >
              Void payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
