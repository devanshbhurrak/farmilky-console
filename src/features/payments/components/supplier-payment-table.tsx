import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/data/status-badge';
import { formatCurrency, formatDate, getName } from '@/lib/utils';
import type { SupplierPayment } from '@/types/payment';
import type { SupplierOutstandingItem } from '../api';

export function SupplierPaymentCard({
  payment,
  onHistory,
}: {
  payment: SupplierPayment;
  onHistory?: () => void;
}) {
  const supplier = payment.supplierName ?? getName(payment.supplierId, 'Supplier');
  const period =
    payment.fromDate || payment.toDate
      ? `${payment.fromDate ? formatDate(payment.fromDate) : '—'} → ${payment.toDate ? formatDate(payment.toDate) : '—'}`
      : '—';

  return (
    <Card className="border-slate-200/80 shadow-xs">
      <CardContent className="flex flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{supplier}</p>
            <p className="truncate text-xs text-slate-500">{period}</p>
          </div>
          <p className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
            {formatCurrency(payment.amount)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{payment.date ? formatDate(payment.date) : payment.createdAt ? formatDate(payment.createdAt) : '—'}</span>
          <div className="flex items-center gap-2">
            {payment.paymentMethod ? <StatusBadge status={payment.paymentMethod} /> : null}
            {onHistory ? (
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={onHistory}>
                History
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function SupplierOutstandingCard({
  item,
  onPay,
  onHistory,
}: {
  item: SupplierOutstandingItem;
  onPay: () => void;
  onHistory: () => void;
}) {
  return (
    <Card className="border-slate-200/80 shadow-xs">
      <CardContent className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{item.supplierName}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            Due: <span className="font-semibold text-amber-600">{formatCurrency(item.outstanding)}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" onClick={onHistory}>
            History
          </Button>
          <Button size="sm" className="h-8 px-3 text-xs" onClick={onPay}>
            Pay
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
