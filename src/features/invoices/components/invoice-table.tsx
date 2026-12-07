import { FileText, MessageSquare } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/data/status-badge';
import { formatCurrency, formatDate, getId, getName } from '@/lib/utils';
import type { Invoice } from '@/types/invoice';
import { invoicesApi } from '../api';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function periodLabel(invoice: Invoice): string {
  const month = invoice.billingPeriod?.month ?? invoice.billingMonth;
  const year = invoice.billingPeriod?.year ?? invoice.billingYear;
  if (typeof month === 'number' && typeof year === 'number') {
    return `${MONTH_NAMES[month - 1] ?? month} ${year}`;
  }
  return '—';
}

export function customerLabel(invoice: Invoice): string {
  if (invoice.customerName) return invoice.customerName;
  if (invoice.customer?.name) return invoice.customer.name;
  return getName(invoice.userId, 'Customer');
}

export function customerPhone(invoice: Invoice): string | null {
  if (invoice.customer?.phone) return invoice.customer.phone;
  if (invoice.userId && typeof invoice.userId === 'object' && invoice.userId.phone) {
    return invoice.userId.phone;
  }
  return null;
}

export function InvoiceCard({
  invoice,
  onClick,
  onSendWhatsapp,
  sendingWhatsapp,
}: {
  invoice: Invoice;
  onClick?: () => void;
  onSendWhatsapp?: (id: string) => void;
  sendingWhatsapp?: boolean;
}) {
  const phone = customerPhone(invoice);
  const id = getId(invoice);
  const isTerminal = String(invoice.status) === 'void' || String(invoice.status) === 'cancelled';

  return (
    <Card className="transition-colors hover:border-slate-300">
      <CardContent className="flex flex-col gap-2.5 p-4">
        <button
          type="button"
          onClick={onClick}
          className="block w-full cursor-pointer text-left focus-visible:outline-none"
          aria-label={`Open invoice ${invoice.invoiceNumber}`}
        >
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
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-500">
            <span>
              {periodLabel(invoice)} · {formatDate(invoice.billDate ?? invoice.createdAt)}
            </span>
            <span className="text-sm font-semibold tabular-nums text-slate-900">
              {formatCurrency(invoice.netAmountDue)}
            </span>
          </div>
        </button>

        <div className="flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-xs text-slate-600 hover:text-slate-900"
            onClick={() => window.open(invoicesApi.pdfUrl(id), '_blank', 'noopener')}
          >
            <FileText className="size-3.5" />
            <span>PDF</span>
          </Button>
          {onSendWhatsapp ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs text-slate-600 hover:text-slate-900"
              disabled={sendingWhatsapp || isTerminal}
              onClick={() => onSendWhatsapp(id)}
            >
              <MessageSquare className="size-3.5" />
              <span>WhatsApp</span>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
