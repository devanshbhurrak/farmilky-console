import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn, formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import type { Invoice, InvoiceLineItem } from '@/types/invoice';

function formatLineDescription(item: InvoiceLineItem): string {
  const raw = (item.description ?? '').trim();
  if (/^reversal\s+of\s+/i.test(raw)) {
    const qty = item.quantity != null ? `${item.quantity}${item.unit ? ` ${item.unit}` : ''}` : '';
    if (item.productName) {
      return qty ? `Payment reversal for ${item.productName} (${qty})` : `Payment reversal for ${item.productName}`;
    }
    return 'Payment received';
  }
  if (/subscription\s+delivery/i.test(raw)) {
    return raw
      .replace(/\s*(?:-|–|on|at)?\s*\d{4}-\d{2}-\d{2}\s*$/i, '')
      .replace(/\s*(?:-|–|on|at)?\s*\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s*$/i, '')
      .trim();
  }
  return raw || '—';
}

export function InvoiceLineItems({ invoice }: { invoice: Invoice }) {
  const [expanded, setExpanded] = useState(false);
  const [entryFilter, setEntryFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const lineItems = invoice.lineItems ?? [];
  const productSummary = invoice.productSummary ?? [];

  const filteredLineItems = useMemo(() => {
    if (entryFilter === 'all') return lineItems;
    return lineItems.filter((item) => String(item.entryType ?? 'debit').toLowerCase() === entryFilter);
  }, [lineItems, entryFilter]);

  const summaryRows: { label: string; value: number; tone?: 'positive' | 'neutral' }[] = [
    { label: 'Previous balance', value: Number(invoice.previousBalance ?? 0), tone: 'neutral' },
    { label: 'Total charges', value: Number(invoice.totalCharges ?? 0), tone: 'neutral' },
    { label: 'Order credits', value: -(Number(invoice.orderCredits ?? 0)), tone: 'positive' },
    { label: 'Total payments', value: -(Number(invoice.totalPayments ?? 0)), tone: 'positive' },
    { label: 'Total refunds', value: -(Number(invoice.totalRefunds ?? 0)), tone: 'positive' },
    { label: 'Adjustments', value: Number(invoice.totalAdjustments ?? 0), tone: 'neutral' },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Ledger summary</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {summaryRows.map((row) => (
            <div key={row.label} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <dt className="text-xs text-slate-500">{row.label}</dt>
              <dd
                className={cn(
                  'mt-0.5 text-sm font-semibold tabular-nums',
                  row.tone === 'positive' && row.value < 0 ? 'text-emerald-700' : 'text-slate-900',
                )}
              >
                {formatCurrency(row.value)}
              </dd>
            </div>
          ))}
          <div className="col-span-2 rounded-lg bg-slate-900 p-3 sm:col-span-3 lg:col-span-2">
            <dt className="text-xs text-slate-300">Net amount due</dt>
            <dd className="mt-0.5 text-base font-semibold tabular-nums text-white">
              {formatCurrency(invoice.netAmountDue)}
            </dd>
          </div>
        </dl>

        {productSummary.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Product breakdown
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-120 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-2 text-xs font-medium tracking-wide text-slate-500 uppercase">
                      Product
                    </th>
                    <th className="px-4 py-2 text-xs font-medium tracking-wide text-slate-500 uppercase">
                      Qty
                    </th>
                    <th className="px-4 py-2 text-xs font-medium tracking-wide text-slate-500 uppercase">
                      Avg rate
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-medium tracking-wide text-slate-500 uppercase">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {productSummary.map((p, i) => (
                    <tr key={`${p.productName}-${i}`} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">{p.productName}</p>
                        {p.variantLabel ? (
                          <p className="text-xs text-slate-500">{p.variantLabel}</p>
                        ) : null}
                        {p.rateBreakdown ? (
                          <p className="text-xs text-slate-400">{p.rateBreakdown}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-700">
                        {formatNumber(p.totalQuantity, 3)} {p.unit ?? ''}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-600">
                        {p.avgRate != null && p.avgRate !== '' && Number.isFinite(Number(p.avgRate))
                          ? formatCurrency(Number(p.avgRate))
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums text-slate-900">
                        {formatCurrency(p.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {lineItems.length > 0 ? (
          <div>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="flex min-h-11 w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              <span>Transaction details ({lineItems.length})</span>
              <ChevronDown className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
            </button>
            {expanded ? (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex items-center gap-1.5">
                  {(['all', 'debit', 'credit'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setEntryFilter(type)}
                      className={cn(
                        'h-7 rounded-full border px-2.5 text-xs font-medium capitalize transition-colors',
                        entryFilter === type
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                      )}
                    >
                      {type === 'all' ? `All (${lineItems.length})` : `${type}s`}
                    </button>
                  ))}
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-140 border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="px-4 py-2 text-xs font-medium tracking-wide text-slate-500 uppercase">
                          Date
                        </th>
                        <th className="px-4 py-2 text-xs font-medium tracking-wide text-slate-500 uppercase">
                          Description
                        </th>
                        <th className="px-4 py-2 text-xs font-medium tracking-wide text-slate-500 uppercase">
                          Qty
                        </th>
                        <th className="px-4 py-2 text-right text-xs font-medium tracking-wide text-slate-500 uppercase">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLineItems.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">
                            No {entryFilter} entries found.
                          </td>
                        </tr>
                      ) : (
                        filteredLineItems.map((item, i) => (
                      <tr key={String(item.id ?? i)} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-2 tabular-nums text-slate-600">
                          {formatDate(item.date ?? item.entryDate)}
                        </td>
                        <td className="px-4 py-2 text-slate-800">
                          <p>{formatLineDescription(item)}</p>
                          {item.productName && item.productName !== item.description ? (
                            <p className="text-xs text-slate-500">{item.productName}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-slate-600">
                          {item.quantity != null ? `${formatNumber(item.quantity, 3)} ${item.unit ?? ''}`.trim() : '—'}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-2 text-right font-medium tabular-nums',
                            item.entryType === 'credit' ? 'text-emerald-700' : 'text-red-700',
                          )}
                        >
                          {item.entryType === 'credit' ? '+' : '-'}
                          {formatCurrency(Math.abs(Number(item.amount ?? 0)))}
                        </td>
                      </tr>
                        ))
                      )}
                    </tbody>
                </table>
              </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
