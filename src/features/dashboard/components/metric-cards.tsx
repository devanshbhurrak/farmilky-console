import { Link } from 'react-router-dom';
import { ArrowUpRight, IndianRupee, Repeat, ShoppingCart, Truck, Users, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency, formatNumber } from '@/lib/utils';
import type { DashboardStat } from '../types';

function num(v: unknown): number {
  const n = Number(v);
  return Number.isNaN(n) ? 0 : n;
}

/**
 * /api/admin/stats returns snake_case keys (see backend StatsRow).
 * Each metric is a clickable link routing directly to its management page.
 */
export function MetricCards({
  stats,
  pendingDeliveries,
}: {
  stats: DashboardStat | null | undefined;
  pendingDeliveries?: number;
}) {
  const s = stats ?? {};
  const cards = [
    {
      label: 'Revenue booked',
      value: formatCurrency(num(s.total_revenue ?? s.revenueBooked ?? s.revenue ?? s.totalRevenue)),
      icon: <IndianRupee className="size-4" />,
      iconClassName: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
      href: '/invoices',
      subtext: 'All-time debits',
    },
    {
      label: 'Total orders',
      value: formatNumber(num(s.total_orders ?? s.todayOrders ?? s.ordersToday ?? s.orders)),
      icon: <ShoppingCart className="size-4" />,
      iconClassName: 'bg-blue-50 text-blue-600 border border-blue-100',
      href: '/orders',
      subtext: 'Active & completed',
    },
    {
      label: 'Active subs',
      value: formatNumber(num(s.active_subscriptions ?? s.activeSubscriptions ?? s.activeSubs ?? s.subscriptions)),
      icon: <Repeat className="size-4" />,
      iconClassName: 'bg-violet-50 text-violet-600 border border-violet-100',
      href: '/subscriptions',
      subtext: 'Active schedules',
    },
    {
      label: 'Pending deliveries',
      value: formatNumber(num(pendingDeliveries ?? s.pendingDeliveries ?? 0)),
      icon: <Truck className="size-4" />,
      iconClassName: 'bg-amber-50 text-amber-600 border border-amber-100',
      href: '/deliveries',
      subtext: 'Today awaiting outcome',
    },
    {
      label: 'Pending COD',
      value: formatCurrency(num(s.pending_amount ?? s.pendingCod ?? s.codPending ?? s.pendingCOD)),
      icon: <Wallet className="size-4" />,
      iconClassName: 'bg-rose-50 text-rose-600 border border-rose-100',
      href: '/payments?balance=due',
      subtext: s.pending_payments != null ? `${formatNumber(num(s.pending_payments))} customers` : 'Outstanding balance',
    },
    {
      label: 'Total customers',
      value: formatNumber(num(s.total_customers ?? s.totalCustomers ?? s.customers ?? s.totalUsers)),
      icon: <Users className="size-4" />,
      iconClassName: 'bg-slate-100 text-slate-600 border border-slate-200',
      href: '/customers',
      subtext: 'Registered customers',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3">
      {cards.map((c) => (
        <Link
          key={c.label}
          to={c.href}
          className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          <div className="h-full rounded-xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-sm transition-all duration-200 group-hover:border-slate-300 group-hover:shadow-md active:scale-[0.98] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 pb-3">
              <span className={`flex size-9 items-center justify-center rounded-lg border shadow-xs ${c.iconClassName}`}>
                {c.icon}
              </span>
              <ArrowUpRight className="size-4 text-slate-300 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-600" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate" title={c.label}>
                {c.label}
              </p>
              <p className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-slate-900 tabular-nums truncate">
                {c.value}
              </p>
              <p className="mt-1 text-[10px] sm:text-[11px] text-slate-400 truncate">
                {c.subtext}
              </p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
