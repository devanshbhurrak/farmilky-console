import * as React from 'react';
import { useForm } from 'react-hook-form';
import type { Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowDownRight, ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form/form-field';
import { useUpdateCollection } from '@/features/milk-collections/hooks';
import { useDeleteSupplierAdjustment } from '../hooks';
import { cn, formatCurrency, formatDate, formatQuantity, normalizeUnit, titleCase } from '@/lib/utils';
import type { LedgerEntry } from '@/types/customer';

const editCollectionSchema = z.object({
  actualQty: z.coerce.number().positive('Actual quantity must be greater than 0'),
  ratePerLiter: z.coerce.number().min(0, 'Rate cannot be negative'),
  fatContent: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
  snf: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
  notes: z.string().optional(),
});

type EditCollectionValues = z.infer<typeof editCollectionSchema>;

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-slate-800">{value}</span>
    </div>
  );
}

function txnTypeLabel(txnType: string | null | undefined): string {
  if (!txnType) return 'Transaction';
  if (txnType === 'milk_collection') return 'Milk collection';
  if (txnType === 'supplier_payment') return 'Supplier payment';
  if (txnType === 'supplier_adjustment' || txnType === 'adjustment') return 'Adjustment';
  return titleCase(txnType.replace(/_/g, ' '));
}

export function SupplierTransactionSheet({
  supplierId,
  entry,
  open,
  onOpenChange,
}: {
  supplierId: string;
  entry: LedgerEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [voidReason, setVoidReason] = React.useState('');

  const updateCollection = useUpdateCollection();
  const deleteAdjustment = useDeleteSupplierAdjustment();

  const meta = entry?.collectionMeta;
  const isCollection = entry?.txnType === 'milk_collection';
  const isAdjustment = entry?.txnType === 'supplier_adjustment';
  const canEditCollection = isCollection && Boolean(entry?.referenceId);
  const canVoidAdjustment = isAdjustment && Boolean(entry?.id) && entry?.status !== 'voided';

  const form = useForm<EditCollectionValues>({
    resolver: zodResolver(editCollectionSchema) as unknown as Resolver<EditCollectionValues>,
    defaultValues: {
      actualQty: 0,
      ratePerLiter: 0,
      fatContent: '',
      snf: '',
      notes: '',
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
      actualQty: meta?.actualQty ?? entry.items?.[0]?.quantity ?? 0,
      ratePerLiter: meta?.ratePerLiter ?? entry.items?.[0]?.rate ?? 0,
      fatContent: meta?.fatContent ?? '',
      snf: meta?.snf ?? '',
      notes: entry.notes ?? '',
    });
  }, [open, entry, meta, form]);

  if (!entry) return null;

  const isCredit = entry.type === 'credit';
  const itemLines = (entry.items ?? []).filter((item) => item.quantity != null && item.quantity > 0);
  const methodLabel = entry.paymentType ? titleCase(entry.paymentType.replace(/_/g, ' ')) : null;

  async function handleSaveCollection(values: EditCollectionValues) {
    if (!entry?.referenceId) return;
    await updateCollection.mutateAsync({
      id: entry.referenceId,
      data: {
        actualQty: values.actualQty,
        ratePerLiter: values.ratePerLiter,
        fatContent: values.fatContent === '' || values.fatContent === undefined ? null : Number(values.fatContent),
        snf: values.snf === '' || values.snf === undefined ? null : Number(values.snf),
        notes: values.notes?.trim() ? values.notes.trim() : undefined,
      },
    });
    setEditing(false);
    handleSheetOpenChange(false);
  }

  async function handleConfirmVoid() {
    const reason = voidReason.trim();
    if (!entry?.id || !reason) return;
    await deleteAdjustment.mutateAsync({
      supplierId,
      adjId: entry.id,
      voidReason: reason,
    });
    setVoidOpen(false);
    setVoidReason('');
    handleSheetOpenChange(false);
  }

  return (
    <>
      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editing ? 'Edit milk collection' : 'Transaction details'}</SheetTitle>
          </SheetHeader>
          <SheetBody className="flex flex-col gap-4">
            {!editing ? (
              <>
                <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-xl',
                        isCredit ? 'bg-emerald-100/80 text-emerald-700' : 'bg-amber-100/80 text-amber-700',
                      )}
                      aria-hidden
                    >
                      {isCredit ? <ArrowDownRight className="size-5" /> : <ArrowUpRight className="size-5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-slate-900">
                        {entry.description || txnTypeLabel(entry.txnType)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={isCredit ? 'success' : 'warning'} className="text-[10px]">
                          {isCredit ? 'Credit' : 'Debit'}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {txnTypeLabel(entry.txnType)}
                        </Badge>
                        {entry.category ? (
                          <Badge variant="outline" className="text-[10px]">
                            {titleCase(entry.category.replace(/_/g, ' '))}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <p
                    className={cn(
                      'shrink-0 text-right text-lg font-bold tabular-nums',
                      isCredit ? 'text-emerald-700' : 'text-slate-900',
                    )}
                  >
                    {isCredit ? '+' : '−'} {formatCurrency(entry.amount)}
                  </p>
                </div>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white px-4">
                  <DetailRow label="Date" value={entry.date ? formatDate(entry.date) : null} />
                  <DetailRow label="Payment method" value={methodLabel} />
                  <DetailRow label="Reference" value={entry.transactionId} />
                  {meta?.session ? <DetailRow label="Session" value={titleCase(meta.session)} /> : null}
                  {meta?.actualQty != null ? (
                    <DetailRow label="Actual quantity" value={formatQuantity(meta.actualQty, meta.unit ?? 'L')} />
                  ) : null}
                  {meta?.ratePerLiter != null ? (
                    <DetailRow label="Rate / liter" value={`${formatCurrency(meta.ratePerLiter)}/L`} />
                  ) : null}
                  {meta?.fatContent != null ? <DetailRow label="Fat %" value={`${meta.fatContent}%`} /> : null}
                  {meta?.snf != null ? <DetailRow label="SNF %" value={`${meta.snf}%`} /> : null}
                  {meta?.status ? <DetailRow label="Collection status" value={titleCase(meta.status)} /> : null}
                  {entry.notes ? <DetailRow label="Notes" value={entry.notes} /> : null}
                </div>

                {itemLines.length > 0 ? (
                  <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Items</p>
                    <ul className="divide-y divide-slate-100">
                      {itemLines.map((item, idx) => (
                        <li key={`${item.productName ?? item.description}-${idx}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800">
                              {item.productName || item.description}
                              {item.variantLabel ? <span className="ml-1 font-normal text-slate-400">({item.variantLabel})</span> : null}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatQuantity(item.quantity, item.unit)}
                              {item.rate != null && item.rate > 0 ? (
                                <>
                                  {' @ '}
                                  {formatCurrency(item.rate)}
                                  {normalizeUnit(item.unit) ? `/${normalizeUnit(item.unit)}` : ''}
                                </>
                              ) : null}
                            </p>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                            {formatCurrency(item.amount || entry.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {(canEditCollection || canVoidAdjustment) ? (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    {canEditCollection ? (
                      <Button type="button" variant="outline" onClick={() => setEditing(true)}>
                        <Pencil className="size-4" aria-hidden />
                        Edit collection
                      </Button>
                    ) : null}
                    {canVoidAdjustment ? (
                      <Button type="button" variant="destructive" onClick={() => setVoidOpen(true)}>
                        <Trash2 className="size-4" aria-hidden />
                        Void adjustment
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <form onSubmit={form.handleSubmit(handleSaveCollection)} className="flex flex-col gap-4">
                <p className="text-xs text-slate-500">
                  Saving updates the milk collection, voids the previous ledger entry, and records the replacement automatically.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Actual quantity (L)" required error={form.formState.errors.actualQty?.message}>
                    <Input type="number" step="0.1" min="0.1" inputMode="decimal" {...form.register('actualQty')} />
                  </FormField>
                  <FormField label="Rate / liter (₹)" required error={form.formState.errors.ratePerLiter?.message}>
                    <Input type="number" step="0.01" min="0" inputMode="decimal" {...form.register('ratePerLiter')} />
                  </FormField>
                  <FormField label="Fat %" error={form.formState.errors.fatContent?.message}>
                    <Input type="number" step="0.01" min="0" inputMode="decimal" placeholder="Optional" {...form.register('fatContent')} />
                  </FormField>
                  <FormField label="SNF %" error={form.formState.errors.snf?.message}>
                    <Input type="number" step="0.01" min="0" inputMode="decimal" placeholder="Optional" {...form.register('snf')} />
                  </FormField>
                </div>
                <FormField label="Notes" error={form.formState.errors.notes?.message}>
                  <Textarea rows={2} placeholder="Optional note" {...form.register('notes')} />
                </FormField>
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={updateCollection.isPending}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={updateCollection.isPending}>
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
            <DialogTitle>Void adjustment?</DialogTitle>
            <DialogDescription>
              This reverses the adjustment of {formatCurrency(entry.amount)} from the supplier ledger. Please provide a reason for the audit trail.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <FormField label="Reason" required>
              <Input
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g. Entered duplicate adjustment"
                autoFocus
              />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setVoidOpen(false)} disabled={deleteAdjustment.isPending}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleConfirmVoid()}
              loading={deleteAdjustment.isPending}
              disabled={!voidReason.trim()}
            >
              Void adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
