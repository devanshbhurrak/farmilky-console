import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/form/form-field';
import { currentISTYearMonth, formatCurrency } from '@/lib/utils';
import { useCustomer, useCustomerLedger } from '../hooks';
import { Wallet, Pencil } from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function CustomerBalanceTab({
  userId,
  month: monthProp,
  year: yearProp,
  onMonthChange,
  onYearChange,
  onCollect,
  onAdjust,
}: {
  userId: string;
  month?: number;
  year?: number;
  onMonthChange?: (month: number) => void;
  onYearChange?: (year: number) => void;
  onCollect?: () => void;
  onAdjust?: () => void;
}) {
  const currentYM = React.useMemo(() => currentISTYearMonth(), []);
  const [innerMonth, setInnerMonth] = React.useState(currentYM.month);
  const [innerYear, setInnerYear] = React.useState(currentYM.year);
  const month = monthProp ?? innerMonth;
  const year = yearProp ?? innerYear;
  const handleMonthChange = onMonthChange ?? setInnerMonth;
  const handleYearChange = onYearChange ?? setInnerYear;
  const { data: customer } = useCustomer(userId);
  const {
    data: ledger,
    isPending: ledgerPending,
    isError: ledgerError,
    refetch: refetchLedger,
  } = useCustomerLedger(userId, { month, year });

  const debits = ledger?.summary.debit ?? 0;
  const credits = ledger?.summary.credit ?? 0;
  const net = ledger?.summary.net ?? debits - credits;
  const balance = Number(customer?.accountBalance ?? customer?.pendingAmount ?? net);

  const yearOptions = React.useMemo(() => {
    const years = new Set<number>();
    for (let y = currentYM.year - 10; y <= currentYM.year + 2; y += 1) years.add(y);
    years.add(year);
    return [...years].filter(Number.isFinite).sort((a, b) => b - a);
  }, [currentYM.year, year]);

  return (
    <div className="flex flex-col gap-4">
      <Card className="bg-primary-600 text-white">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-white">Outstanding balance</CardTitle>
          <div className="flex gap-2">
            {onCollect && (
              <Button size="sm" variant="secondary" onClick={onCollect} className="text-slate-900">
                <Wallet className="size-4" /> Collect
              </Button>
            )}
            {onAdjust && (
              <Button size="sm" variant="outline" onClick={onAdjust} className="border-white text-white hover:bg-white/10">
                <Pencil className="size-4" /> Adjust
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold">{formatCurrency(balance)}</p>
          <p className="mt-1 text-sm text-white/80">
            {MONTHS[month - 1]} {year} · net{' '}
            {ledgerPending ? '…' : ledgerError ? 'unavailable' : formatCurrency(net)}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Month">
          <Select value={String(month)} onChange={(e) => handleMonthChange(Number(e.target.value))}>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Year">
          <Select value={String(year)} onChange={(e) => handleYearChange(Number(e.target.value))}>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      {ledgerError ? (
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4 text-sm text-rose-700">
            <span>Unable to load summary for {MONTHS[month - 1]} {year}.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetchLedger()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Total debits</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold text-amber-700">
                {ledgerPending ? 'Loading…' : formatCurrency(debits)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Total credits</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold text-emerald-700">
                {ledgerPending ? 'Loading…' : formatCurrency(credits)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Net for month</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold text-slate-900">
                {ledgerPending ? 'Loading…' : formatCurrency(net)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
