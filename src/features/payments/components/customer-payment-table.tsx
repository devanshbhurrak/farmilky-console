import { BookOpen, IndianRupee, SlidersHorizontal } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency, getId } from '@/lib/utils';
import type { Customer } from '@/types/customer';
import type { BalanceSummary } from '@/types/transaction';

function balanceOf(row: BalanceSummary | Customer): number {
  const raw = (row as BalanceSummary).accountBalance ?? (row as BalanceSummary).balance ?? 0;
  return typeof raw === 'number' ? raw : Number(raw ?? 0);
}

export function CustomerBalanceCard({
  row,
  onCollect,
  onAdjust,
  onHistory,
}: {
  row: BalanceSummary | Customer;
  onCollect: () => void;
  onAdjust: () => void;
  onHistory: () => void;
}) {
  const balance = balanceOf(row);
  const name = typeof row.name === 'string' ? row.name : 'Customer';
  const phone = typeof row.phone === 'string' ? row.phone : '';

  return (
    <Card key={getId(row)} className="border-slate-200/80 shadow-xs">
      <CardContent className="flex flex-col gap-2.5 p-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={name} className="h-9 w-9 text-xs" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
            {phone ? <p className="truncate text-xs text-slate-500">{phone}</p> : null}
          </div>
          <div className="shrink-0 text-right">
            {balance > 0 ? (
              <Badge variant="warning" className="tabular-nums">
                Due {formatCurrency(balance)}
              </Badge>
            ) : balance < 0 ? (
              <Badge variant="success" className="tabular-nums">
                Adv {formatCurrency(Math.abs(balance))}
              </Badge>
            ) : (
              <Badge variant="secondary">Settled</Badge>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <Button size="sm" className="h-9 gap-1.5 rounded-lg text-xs font-medium" onClick={onCollect}>
            <IndianRupee className="h-3.5 w-3.5" />
            Collect
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 gap-1.5 rounded-lg text-xs font-medium"
            onClick={onHistory}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Passbook
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 gap-1.5 rounded-lg text-xs font-medium"
            onClick={onAdjust}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Adjust
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
