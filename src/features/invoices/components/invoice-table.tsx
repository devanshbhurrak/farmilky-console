import { Card, CardContent } from '@/components/ui/card';
import { StatusBadge } from '@/components/data/status-badge';
import { formatCurrency, formatDate, getName } from '@/lib/utils';
import type { Invoice } from '@/types/invoice';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function periodLabel(invoice: Invoice): string {
  const month = invoice.billingPeriod?.month;
  const year = invoice.billingPeriod?.year;
  if (typeof month === 'number' && typeof year === 'number') {
    return `${MONTH_NAMES[month - 1] ?? month} ${year}`;
  }
  return '—';
}

export function customerLabel(invoice: Invoice): string {
  if (invoice.customerName) return invoice.customerName;
  return getName(invoice.userId, 'Customer');
}

export function customerPhone(invoice: Invoice): string | null {
  if (invoice.userId && typeof invoice.userId === 'object' && invoice.userId.phone) {
    return invoice.userId.phone;
  }
  return null;
}

export function InvoiceCard({ invoice, onClick }: { invoice: Invoice; onClick?: () => void }) {
  const phone = customerPhone(invoice);
  return (
    <Card className="transition-colors hover:border-slate-300">
      <button
        type="button"
        onClick={onClick}
        className="block w-full cursor-pointer text-left"
        aria-label={`Open invoice ${invoice.invoiceNumber}`}
      >
        <CardContent className="flex flex-col gap-2.5 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold text-slate-900">{invoice.invoiceNumber}</p>
                {invoice.isEarlyBilling ? (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                    Early
                  </span>
                ) : null}
              </div>
              <p className="truncate text-xs text-slate-600">
                {customerLabel(invoice)}
                {phone ? ` · ${phone}` : ''}
              </p>
            </div>
            <StatusBadge status={String(invoice.status)} />
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-500">
            <span>
              {periodLabel(invoice)} · {formatDate(invoice.billDate ?? invoice.createdAt)}
            </span>
            <span className="text-sm font-semibold tabular-nums text-slate-900">
              {formatCurrency(invoice.netAmountDue)}
            </span>
          </div>
        </CardContent>
      </button>
    </Card>
  );
}
