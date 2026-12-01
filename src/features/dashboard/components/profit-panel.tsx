import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency } from '@/lib/utils';
import type { ProfitData } from '../types';

export function ProfitPanel({ data, loading }: { data: ProfitData | null | undefined; loading?: boolean }) {
  const [range, setRange] = React.useState('today');

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-3 w-full rounded-full" />
        </CardContent>
      </Card>
    );
  }

  const slice = range === 'month' ? (data?.month ?? {}) : (data?.today ?? {});
  const revenue = Number(slice.revenue ?? 0) || 0;
  const expenses = Number(slice.expenses ?? 0) || 0;
  const profit = Number(slice.profit ?? revenue - expenses) || 0;
  const isLoss = profit < 0;
  const isZero = profit === 0 && revenue === 0 && expenses === 0;
  const absProfit = Math.abs(profit);
  // Profit margin: profit / revenue * 100.
  const rawMargin = revenue > 0 ? (profit / revenue) * 100 : 0;
  const marginPct = Math.round(rawMargin);
  const clampedProgress = Math.max(0, Math.min(100, Math.round(Math.abs(rawMargin))));

  return (
    <Card className="flex flex-col justify-between">
      <div>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-sm sm:text-base font-semibold text-slate-900 truncate">Financial Snapshot</CardTitle>
            <p className="text-xs text-slate-500 truncate">Revenue, expenses & net profit</p>
          </div>
          <Tabs value={range} onValueChange={setRange} className="w-auto shrink-0">
            <TabsList className="h-8 bg-slate-100 p-0.5 rounded-lg overflow-visible">
              <TabsTrigger
                value="today"
                className="min-h-0 h-7 flex-none px-3 py-1 text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-slate-900"
              >
                Today
              </TabsTrigger>
              <TabsTrigger
                value="month"
                className="min-h-0 h-7 flex-none px-3 py-1 text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-slate-900"
              >
                Month
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          {/* Main Profit Display */}
          <div className={`flex items-baseline justify-between rounded-xl p-3 border transition-colors ${
            isZero ? 'bg-slate-50 border-slate-200' : isLoss ? 'bg-rose-50/70 border-rose-200' : 'bg-emerald-50/70 border-emerald-200'
          }`}>
            <div className="flex items-center gap-2.5">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${
                isZero
                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                  : isLoss
                  ? 'bg-rose-100 text-rose-700 border-rose-200'
                  : 'bg-emerald-100 text-emerald-700 border-emerald-200'
              }`}>
                {isZero ? <TrendingUp className="size-4 text-slate-400" /> : isLoss ? <TrendingDown className="size-4" /> : <TrendingUp className="size-4" />}
              </span>
              <div className="min-w-0">
                <span className="text-xs font-medium text-slate-600 block truncate">
                  {range === 'month' ? 'Month Net Profit' : 'Today Net Profit'}
                </span>
                <span className={`text-lg sm:text-xl font-bold tracking-tight block truncate ${
                  isZero ? 'text-slate-700' : isLoss ? 'text-rose-700' : 'text-emerald-700'
                }`}>
                  {isZero ? formatCurrency(0) : isLoss ? `-${formatCurrency(absProfit)}` : formatCurrency(profit)}
                </span>
              </div>
            </div>

            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
              isZero ? 'bg-slate-200/80 text-slate-600' : isLoss ? 'bg-rose-200/70 text-rose-800' : 'bg-emerald-200/70 text-emerald-800'
            }`}>
              {isZero ? '0% margin' : `${marginPct}% margin`}
            </span>
          </div>

          {/* Breakdown */}
          <div className="grid grid-cols-2 gap-2 text-sm pt-1">
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">Revenue</span>
              <span className="text-sm sm:text-base font-semibold text-slate-900 mt-0.5 block truncate">
                {formatCurrency(revenue)}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">Expenses</span>
              <span className="text-sm sm:text-base font-semibold text-slate-900 mt-0.5 block truncate">
                {formatCurrency(expenses)}
              </span>
            </div>
          </div>

          {/* Margin bar */}
          <div className="pt-1">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span>Profit Margin</span>
              <span className="font-medium text-slate-700">{isZero ? '0%' : `${marginPct}%`}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isZero ? 'bg-slate-300' : isLoss ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ width: isZero ? '0%' : `${clampedProgress}%` }}
              />
            </div>
          </div>
        </CardContent>
      </div>

      <div className="border-t border-slate-100 px-4 py-2.5 sm:px-5 flex items-center justify-between text-xs bg-slate-50/50 rounded-b-xl">
        <Link to="/expenses" className="inline-flex items-center gap-1 font-medium text-primary-600 hover:text-primary-700 transition-colors">
          <span>Manage Expenses</span>
          <ArrowUpRight className="size-3.5" />
        </Link>
        <Link to="/invoices" className="inline-flex items-center gap-1 font-medium text-primary-600 hover:text-primary-700 transition-colors">
          <span>View Invoices</span>
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </Card>
  );
}
