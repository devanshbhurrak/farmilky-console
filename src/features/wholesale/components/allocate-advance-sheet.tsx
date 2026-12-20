import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FormField } from '@/components/form/form-field';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAllocateBuyerAdvance, useBuyerLedger, useBuyerPayments } from '../hooks';

interface AllocateAdvanceSheetProps {
  open: boolean;
  onClose: () => void;
  buyerId: string;
  buyerName: string;
  unallocatedAdvance: number;
}

export function AllocateAdvanceSheet({
  open,
  onClose,
  buyerId,
  buyerName,
  unallocatedAdvance,
}: AllocateAdvanceSheetProps) {
  const mut = useAllocateBuyerAdvance(buyerId);
  const payments = useBuyerPayments(buyerId, { limit: 100 });
  const receivables = useBuyerLedger(buyerId, { txnType: 'wholesale_sale', limit: 100 });

  const idempotencyKeyRef = useRef<string>('');
  const [paymentTxnId, setPaymentTxnId] = useState('');
  const [allocMap, setAllocMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      idempotencyKeyRef.current = crypto.randomUUID();
      setPaymentTxnId('');
      setAllocMap({});
    }
  }, [open]);

  const allocations = Object.entries(allocMap)
    .filter(([, amt]) => Number(amt) > 0)
    .map(([receivableTxnId, amt]) => ({ receivableTxnId, amount: Number(amt) }));

  const totalAlloc = allocations.reduce((s, a) => s + a.amount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTxnId || allocations.length === 0) return;
    mut.mutate(
      {
        input: { paymentTxnId, allocations },
        idempotencyKey: idempotencyKeyRef.current,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Allocate Advance — {buyerName}</SheetTitle>
        </SheetHeader>
        <p className="mt-2 text-xs text-muted-foreground">
          Available Unallocated Advance: <strong>{formatCurrency(unallocatedAdvance)}</strong>. The Engine validates exact remaining receivable balances.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <FormField label="Source Payment Transaction" required>
            <Select value={paymentTxnId} onChange={(e) => setPaymentTxnId(e.target.value)}>
              <option value="">Select payment transaction</option>
              {(payments.data?.data ?? []).map((p) => (
                <option key={String(p.id)} value={String(p.id)}>
                  {String(p.txnNumber ?? p.id)} · {formatDate(String(p.effectiveDate ?? p.createdAt ?? ''))} · {formatCurrency(Number(p.amount ?? 0))}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="space-y-2">
            <p className="text-sm font-medium">Allocate to Wholesale Sale Receivables (₹):</p>
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-2">
              {(receivables.data?.data ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">No wholesale sale receivables found.</p>
              ) : (
                (receivables.data?.data ?? []).map((r) => {
                  const rId = String(r.id);
                  return (
                    <div key={rId} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">
                        {String(r.txnNumber ?? rId)} · {formatDate(String(r.effectiveDate ?? ''))} ({formatCurrency(Number(r.amount ?? 0))})
                      </span>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        className="w-28"
                        value={allocMap[rId] ?? ''}
                        onChange={(e) => setAllocMap((prev) => ({ ...prev, [rId]: e.target.value }))}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <p className="text-sm">Total Allocation: <strong>{formatCurrency(totalAlloc)}</strong></p>
          <Button
            type="submit"
            className="w-full"
            disabled={mut.isPending || !paymentTxnId || allocations.length === 0}
          >
            {mut.isPending ? 'Allocating...' : 'Allocate Advance'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
