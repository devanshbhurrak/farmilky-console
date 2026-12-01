import { ArrowDownLeft, ArrowUpRight, Scale, Truck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import type { BalanceSummaryData } from '../api';

interface BalanceKpiStripProps {
  summary?: BalanceSummaryData;
  supplierPayables?: number;
  isLoading?: boolean;
}

export function BalanceKpiStrip({
  summary,
  supplierPayables = 0,
  isLoading,
}: BalanceKpiStripProps) {
  const items = [
    {
      label: 'Total Due',
      value: formatCurrency(summary?.totalDebt ?? 0),
      sub: `${summary?.debtorCount ?? 0} customers`,
      icon: ArrowDownLeft,
      tone: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      label: 'Advances',
      value: formatCurrency(summary?.totalAdvances ?? 0),
      sub: `${summary?.creditorCount ?? 0} customers`,
      icon: ArrowUpRight,
      tone: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Net Balance',
      value: formatCurrency(summary?.netBalance ?? 0),
      sub: `${summary?.settledCount ?? 0} settled`,
      icon: Scale,
      tone: 'text-slate-900',
      bg: 'bg-slate-100',
    },
    {
      label: 'Supplier Due',
      value: formatCurrency(supplierPayables),
      sub: 'Outstanding',
      icon: Truck,
      tone: 'text-blue-600',
      bg: 'bg-blue-50',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="border-slate-200/80 shadow-xs">
            <CardContent className="flex items-start justify-between gap-2 p-3 sm:p-4">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {item.label}
                </p>
                <p className={`mt-0.5 truncate text-base font-bold tabular-nums sm:text-lg ${item.tone}`}>
                  {isLoading ? '—' : item.value}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.sub}</p>
              </div>
              <div className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex ${item.bg}`}>
                <Icon className={`h-4 w-4 ${item.tone}`} />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
