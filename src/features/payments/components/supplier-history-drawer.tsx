import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { StatusBadge } from '@/components/data/status-badge';
import { formatCurrency, formatDate, getId } from '@/lib/utils';
import { useSupplierHistory } from '../hooks';

interface SupplierHistoryDrawerProps {
  supplier: { id: string; name: string } | null;
  onClose: () => void;
}

export function SupplierHistoryDrawer({ supplier, onClose }: SupplierHistoryDrawerProps) {
  const history = useSupplierHistory(supplier?.id ?? '', Boolean(supplier));

  return (
    <Sheet open={Boolean(supplier)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader className="border-b border-slate-100 pb-3">
          <SheetTitle className="truncate">{supplier?.name ?? 'Supplier'} — History</SheetTitle>
        </SheetHeader>
        <SheetBody className="py-4">
          {history.isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading payment history…</p>
          ) : !history.data?.items.length ? (
            <p className="py-8 text-center text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="flex flex-col divide-y divide-slate-100">
              {history.data.items.map((p, idx) => (
                <div key={getId(p) || idx} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900">
                      {p.date ? formatDate(p.date) : p.createdAt ? formatDate(p.createdAt) : '—'}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {p.fromDate || p.toDate
                        ? `${p.fromDate ? formatDate(p.fromDate) : '—'} → ${p.toDate ? formatDate(p.toDate) : '—'}`
                        : 'Period N/A'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs font-semibold tabular-nums text-slate-900">
                      {formatCurrency(p.amount)}
                    </span>
                    {p.paymentMethod ? <StatusBadge status={p.paymentMethod} /> : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
