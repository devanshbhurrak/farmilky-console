import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Pencil, Trash2, Ban } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatCurrency, formatDate, getId, todayLocal } from '@/lib/utils';
import type { Customer, LedgerEntry } from '@/types/customer';
import { useCustomerLedger, usePassbook, useReconcilePayment } from '../hooks';

interface PassbookDrawerProps {
  customer: Customer | null;
  onClose: () => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onVoidEntry: (entry: LedgerEntry) => void;
}

export function PassbookDrawer({
  customer,
  onClose,
  onEditEntry,
  onDeleteEntry,
  onVoidEntry,
}: PassbookDrawerProps) {
  const [mode, setMode] = useState<'passbook' | 'ledger'>('passbook');
  const [month, setMonth] = useState(() => todayLocal().slice(0, 7));

  const userId = customer ? getId(customer) : '';
  const passbook = usePassbook(userId, Boolean(customer) && mode === 'passbook');
  const ledger = useCustomerLedger(userId, month, Boolean(customer) && mode === 'ledger');
  const reconcile = useReconcilePayment();

  const activeQuery = mode === 'passbook' ? passbook : ledger;
  const activeData = activeQuery.data;
  const isLoading = activeQuery.isLoading;
  const isError = activeQuery.isError;

  return (
    <Sheet open={Boolean(customer)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader className="border-b border-slate-100 pb-3">
          <SheetTitle className="truncate">{customer?.name ?? 'Customer'} — Ledger</SheetTitle>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setMode('passbook')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  mode === 'passbook' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Passbook
              </button>
              <button
                type="button"
                onClick={() => setMode('ledger')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  mode === 'ledger' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Monthly Ledger
              </button>
            </div>
            {mode === 'ledger' ? (
              <Input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            ) : null}
          </div>
        </SheetHeader>

        <SheetBody className="flex flex-col gap-3 py-4">
          {activeData ? (
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
              <div>
                <p className="text-[11px] text-slate-500">Debits</p>
                <p className="text-xs font-semibold tabular-nums text-red-600">
                  {formatCurrency(activeData.debits)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Credits</p>
                <p className="text-xs font-semibold tabular-nums text-emerald-600">
                  {formatCurrency(activeData.credits)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Net</p>
                <p className="text-xs font-semibold tabular-nums text-slate-900">
                  {formatCurrency(activeData.net)}
                </p>
              </div>
            </div>
          ) : null}

          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading entries…</p>
          ) : isError ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-rose-600">Unable to load transactions.</p>
              <Button size="sm" variant="outline" onClick={() => void activeQuery.refetch()}>
                Retry
              </Button>
            </div>
          ) : !activeData?.entries.length ? (
            <p className="py-8 text-center text-sm text-slate-500">No transactions found.</p>
          ) : (
            <div className="flex flex-col divide-y divide-slate-100">
              {activeData.entries.map((entry) => {
                const isCredit = entry.type === 'credit';
                const id = getId(entry);
                const status = (entry as { status?: string }).status;
                const isPendingReconcile =
                  isCredit && (status === 'pending' || status === 'unreconciled');

                return (
                  <div key={id} className="flex items-start justify-between gap-2 py-2.5">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          isCredit ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900">
                          {entry.description || (isCredit ? 'Payment' : 'Charge')}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {entry.date ? formatDate(entry.date) : '—'}
                          {entry.referenceId ? ` · ${entry.referenceId}` : ''}
                        </p>
                        {isPendingReconcile ? (
                          <Badge variant="warning" className="mt-1 text-[10px]">
                            Pending Reconcile
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isCredit ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatCurrency(entry.amount)}
                      </span>
                      <div className="flex items-center gap-1">
                        {isPendingReconcile && id ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 px-1.5 text-[11px] text-emerald-700"
                            onClick={() => reconcile.mutate(id)}
                            disabled={reconcile.isPending}
                            title="Reconcile payment"
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Reconcile
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-slate-500"
                          onClick={() => onEditEntry(entry)}
                          title="Edit"
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-amber-600"
                          onClick={() => onVoidEntry(entry)}
                          title="Void"
                        >
                          <Ban className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-red-600"
                          onClick={() => onDeleteEntry(entry)}
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
