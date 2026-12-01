import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Truck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';


import { DataTable, type Column } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { StatusBadge } from '@/components/data/status-badge';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormField } from '@/components/form/form-field';

import { useDebounce } from '@/hooks/use-debounce';
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  getId,
  getName,
  todayLocal,
} from '@/lib/utils';

import type { Customer, LedgerEntry } from '@/types/customer';
import type { SupplierPayment } from '@/types/payment';

import {
  useBalanceSummary,
  useCustomersWithBalance,
  useDeletePayment,
  useRecordCustomerAdjustment,
  useSupplierOutstanding,
  useSupplierPayments,
  useUpdatePayment,
  useVoidTransaction,
} from './hooks';

import { adjustSchema, type AdjustInput } from './schemas';
import { BalanceKpiStrip } from './components/balance-kpi-strip';
import { CustomerPaymentForm } from './components/customer-payment-form';
import { CustomerBalanceCard } from './components/customer-payment-table';
import { SupplierPaymentForm } from './components/supplier-payment-form';
import { SupplierOutstandingCard, SupplierPaymentCard } from './components/supplier-payment-table';
import { PassbookDrawer } from './components/passbook-drawer';
import { SupplierHistoryDrawer } from './components/supplier-history-drawer';

type BalanceFilter = 'all' | 'due' | 'advance' | 'zero';

const FILTER_CHIPS: { value: BalanceFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'due', label: 'Due' },
  { value: 'advance', label: 'Advance' },
  { value: 'zero', label: 'Settled' },
];

function getBalance(customer: Customer): number {
  const value = Number(customer.accountBalance ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function normalizeBalance(value: string | null): BalanceFilter {
  return value === 'due' || value === 'advance' || value === 'zero' ? value : 'all';
}

function normalizePage(value: string | null): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function CustomerBalanceBadge({ balance }: { balance: number }) {
  if (balance > 0) {
    return (
      <Badge variant="warning" className="whitespace-nowrap tabular-nums">
        Due {formatCurrency(balance)}
      </Badge>
    );
  }
  if (balance < 0) {
    return (
      <Badge variant="success" className="whitespace-nowrap tabular-nums">
        Advance {formatCurrency(Math.abs(balance))}
      </Badge>
    );
  }
  return <Badge variant="secondary">Settled</Badge>;
}

function AdjustCustomerForm({ customer, onSuccess }: { customer: Customer; onSuccess: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdjustInput>({
    resolver: zodResolver(adjustSchema) as Resolver<AdjustInput>,
    defaultValues: { type: 'credit_adjustment', amount: 0, date: todayLocal(), notes: '' },
  });
  const recordAdjustment = useRecordCustomerAdjustment();

  return (
    <form
      onSubmit={handleSubmit((values) =>
        recordAdjustment.mutate(
          {
            userId: getId(customer),
            type: values.type,
            amount: values.amount,
            date: values.date,
            notes: values.notes || undefined,
          },
          {
            onSuccess: () => onSuccess(),
            onError: (err) => toast.error(getErrorMessage(err)),
          },
        ),
      )}
      className="flex flex-col gap-3"
    >
      <FormField label="Adjustment type" required error={errors.type?.message}>
        <Select {...register('type')} className="min-h-10">
          <option value="credit_adjustment">Credit adjustment (reduces due)</option>
          <option value="debit_adjustment">Debit adjustment (increases due)</option>
        </Select>
      </FormField>
      <FormField label="Amount" required error={errors.amount?.message}>
        <Input type="number" min={0} step="0.01" {...register('amount', { valueAsNumber: true })} className="min-h-10" />
      </FormField>
      <FormField label="Date" required error={errors.date?.message}>
        <Input type="date" {...register('date')} className="min-h-10" />
      </FormField>
      <FormField label="Notes" error={errors.notes?.message}>
        <Textarea placeholder="Reason for adjustment" {...register('notes')} />
      </FormField>
      <DialogFooter>
        <Button type="submit" loading={isSubmitting || recordAdjustment.isPending} className="min-h-10">
          Save adjustment
        </Button>
      </DialogFooter>
    </form>
  );
}

function EditPaymentForm({
  entry,
  onSuccess,
}: {
  entry: LedgerEntry;
  onSuccess: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ amount: number; date: string; notes: string }>({
    defaultValues: {
      amount: Number(entry.amount ?? 0),
      date: entry.date ? String(entry.date).slice(0, 10) : todayLocal(),
      notes: entry.description ?? '',
    },
  });
  const updatePayment = useUpdatePayment();

  return (
    <form
      onSubmit={handleSubmit((values) =>
        updatePayment.mutate(
          {
            refId: getId(entry),
            data: {
              amount: Number(values.amount),
              date: values.date,
              notes: values.notes || undefined,
            },
          },
          {
            onSuccess: () => onSuccess(),
            onError: (err) => toast.error(getErrorMessage(err)),
          },
        ),
      )}
      className="flex flex-col gap-3"
    >
      <FormField label="Amount" required error={errors.amount?.message}>
        <Input type="number" min={0.01} step="0.01" {...register('amount', { valueAsNumber: true })} className="min-h-10" />
      </FormField>
      <FormField label="Date" required error={errors.date?.message}>
        <Input type="date" {...register('date')} className="min-h-10" />
      </FormField>
      <FormField label="Notes" error={errors.notes?.message}>
        <Textarea {...register('notes')} />
      </FormField>
      <DialogFooter>
        <Button type="submit" loading={isSubmitting || updatePayment.isPending} className="min-h-10">
          Update
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function PaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'suppliers' ? 'suppliers' : 'customers';
  const balanceFilter = normalizeBalance(searchParams.get('balance'));
  const page = normalizePage(searchParams.get('page'));
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(search, 250);

  const [collectCustomer, setCollectCustomer] = useState<Customer | null>(null);
  const [adjustCustomer, setAdjustCustomer] = useState<Customer | null>(null);
  const [passbookCustomer, setPassbookCustomer] = useState<Customer | null>(null);
  const [recordSupplierOpen, setRecordSupplierOpen] = useState(false);
  const [selectedSupplierPay, setSelectedSupplierPay] = useState<{ id: string; amount: number } | null>(null);
  const [supplierHistory, setSupplierHistory] = useState<{ id: string; name: string } | null>(null);

  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<LedgerEntry | null>(null);
  const [voidingEntry, setVoidingEntry] = useState<LedgerEntry | null>(null);

  const summary = useBalanceSummary(debouncedSearch || undefined);
  const customersQuery = useCustomersWithBalance({
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    ...(balanceFilter !== 'all' ? { balance: balanceFilter } : {}),
  });
  const supplierOutstandingQuery = useSupplierOutstanding();
  const supplierPaymentsQuery = useSupplierPayments({ page: 1, limit: 20 });

  const deletePayment = useDeletePayment();
  const voidTransaction = useVoidTransaction();

  const totalSupplierPayables = useMemo(() => {
    const items = supplierOutstandingQuery.data ?? [];
    return items.reduce((sum, item) => sum + Number(item.outstanding ?? 0), 0);
  }, [supplierOutstandingQuery.data]);

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  const customerColumns: Column<Customer>[] = [
    {
      header: 'Customer',
      cell: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={row.name ?? 'Customer'} className="h-8 w-8 text-xs" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">{row.name}</p>
            {row.phone ? <p className="text-xs text-slate-500">{row.phone}</p> : null}
          </div>
        </div>
      ),
    },
    {
      header: 'Balance',
      cell: (row) => <CustomerBalanceBadge balance={getBalance(row)} />,
    },
    {
      header: '',
      className: 'text-right',
      cell: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" className="h-8" onClick={() => setCollectCustomer(row)}>
            Collect
          </Button>
          <Button size="sm" variant="outline" className="h-8" onClick={() => setPassbookCustomer(row)}>
            Passbook
          </Button>
          <Button size="sm" variant="ghost" className="h-8" onClick={() => setAdjustCustomer(row)}>
            Adjust
          </Button>
        </div>
      ),
    },
  ];

  const supplierColumns: Column<SupplierPayment>[] = [
    {
      header: 'Supplier',
      cell: (row) => (
        <span className="font-medium text-slate-900">
          {row.supplierName ?? getName(row.supplierId, 'Supplier')}
        </span>
      ),
    },
    {
      header: 'Period',
      cell: (row) =>
        row.fromDate || row.toDate
          ? `${row.fromDate ? formatDate(row.fromDate) : '—'} → ${row.toDate ? formatDate(row.toDate) : '—'}`
          : '—',
    },
    {
      header: 'Amount',
      cell: (row) => <span className="font-semibold tabular-nums">{formatCurrency(row.amount)}</span>,
    },
    {
      header: 'Method',
      cell: (row) => (row.paymentMethod ? <StatusBadge status={row.paymentMethod} /> : '—'),
    },
    {
      header: 'Date',
      cell: (row) => (row.date ? formatDate(row.date) : row.createdAt ? formatDate(row.createdAt) : '—'),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <BalanceKpiStrip
        summary={summary.data}
        supplierPayables={totalSupplierPayables}
        isLoading={summary.isLoading}
      />

      <Tabs
        value={activeTab}
        onValueChange={(val) => updateParams({ tab: val === 'suppliers' ? 'suppliers' : null, page: null })}
      >
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-grid">
          <TabsTrigger value="customers" className="inline-flex flex-row items-center justify-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>Customers</span>
          </TabsTrigger>
          <TabsTrigger value="suppliers" className="inline-flex flex-row items-center justify-center gap-1.5">
            <Truck className="h-3.5 w-3.5 shrink-0" />
            <span>Suppliers</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                updateParams({ search: v || null, page: null });
              }}
              placeholder="Search customer name or phone…"
              className="w-full sm:max-w-xs"
            />
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {FILTER_CHIPS.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() =>
                    updateParams({ balance: chip.value === 'all' ? null : chip.value, page: null })
                  }
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                    balanceFilter === chip.value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hidden md:block">
            <DataTable
              columns={customerColumns}
              data={customersQuery.data?.items ?? []}
              keyExtractor={(row, idx) => getId(row) || String(idx)}
              loading={customersQuery.isLoading}
              page={page}
              totalPages={customersQuery.data?.meta?.totalPages ?? 1}
              onPageChange={(p) => updateParams({ page: String(p) })}
              emptyMessage="No customers match the current filter."
            />
          </div>

          <div className="flex flex-col gap-2 md:hidden">
            {customersQuery.isLoading ? (
              <p className="py-8 text-center text-sm text-slate-500">Loading customers…</p>
            ) : !customersQuery.data?.items?.length ? (
              <p className="py-8 text-center text-sm text-slate-500">No customers found.</p>
            ) : (
              customersQuery.data.items.map((row) => (
                <CustomerBalanceCard
                  key={getId(row)}
                  row={row}
                  onCollect={() => setCollectCustomer(row)}
                  onAdjust={() => setAdjustCustomer(row)}
                  onHistory={() => setPassbookCustomer(row)}
                />
              ))
            )}
            <Pagination
              page={page}
              totalPages={customersQuery.data?.meta?.totalPages ?? 1}
              onChange={(p) => updateParams({ page: String(p) })}
            />
          </div>
        </TabsContent>

        <TabsContent value="suppliers" className="mt-1 flex flex-col gap-3">
          {(supplierOutstandingQuery.data?.length ?? 0) > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Outstanding Payables
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {supplierOutstandingQuery.data!.map((item) => (
                  <SupplierOutstandingCard
                    key={item.supplierId}
                    item={item}
                    onPay={() => {
                      setSelectedSupplierPay({ id: item.supplierId, amount: item.outstanding });
                      setRecordSupplierOpen(true);
                    }}
                    onHistory={() =>
                      setSupplierHistory({ id: item.supplierId, name: item.supplierName })
                    }
                  />
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Payment History
            </h3>
            <div className="hidden md:block">
              <DataTable
                columns={supplierColumns}
                data={supplierPaymentsQuery.data?.items ?? []}
                keyExtractor={(row, idx) => getId(row) || String(idx)}
                loading={supplierPaymentsQuery.isLoading}
                emptyMessage="No supplier payments recorded."
              />
            </div>
            <div className="flex flex-col gap-2 md:hidden">
              {(supplierPaymentsQuery.data?.items ?? []).map((p, idx) => (
                <SupplierPaymentCard
                  key={getId(p) || idx}
                  payment={p}
                  onHistory={
                    p.supplierId
                      ? () =>
                          setSupplierHistory({
                            id: typeof p.supplierId === 'string' ? p.supplierId : getId(p.supplierId),
                            name: p.supplierName ?? getName(p.supplierId, 'Supplier'),
                          })
                      : undefined
                  }
                />
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Collect Customer Payment */}
      <Dialog open={Boolean(collectCustomer)} onOpenChange={(o) => !o && setCollectCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Collect Payment — {collectCustomer?.name}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {collectCustomer ? (
              <CustomerPaymentForm
                customerId={getId(collectCustomer)}
                defaultAmount={getBalance(collectCustomer) > 0 ? getBalance(collectCustomer) : undefined}
                onSuccess={() => setCollectCustomer(null)}
              />
            ) : null}
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Adjust Customer Balance */}
      <Dialog open={Boolean(adjustCustomer)} onOpenChange={(o) => !o && setAdjustCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Balance — {adjustCustomer?.name}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {adjustCustomer ? (
              <AdjustCustomerForm
                customer={adjustCustomer}
                onSuccess={() => setAdjustCustomer(null)}
              />
            ) : null}
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Record Supplier Payment */}
      <Dialog
        open={recordSupplierOpen}
        onOpenChange={(o) => {
          setRecordSupplierOpen(o);
          if (!o) setSelectedSupplierPay(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Supplier Payment</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <SupplierPaymentForm
              defaultSupplierId={selectedSupplierPay?.id}
              defaultAmount={selectedSupplierPay?.amount}
              onSuccess={() => {
                setRecordSupplierOpen(false);
                setSelectedSupplierPay(null);
              }}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Customer Passbook & Monthly Ledger Drawer */}
      <PassbookDrawer
        customer={passbookCustomer}
        onClose={() => setPassbookCustomer(null)}
        onEditEntry={(entry) => setEditingEntry(entry)}
        onDeleteEntry={(entry) => setDeletingEntry(entry)}
        onVoidEntry={(entry) => setVoidingEntry(entry)}
      />

      {/* Supplier History Drawer */}
      <SupplierHistoryDrawer
        supplier={supplierHistory}
        onClose={() => setSupplierHistory(null)}
      />

      {/* Edit Entry */}
      <Dialog open={Boolean(editingEntry)} onOpenChange={(o) => !o && setEditingEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Entry</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {editingEntry ? (
              <EditPaymentForm entry={editingEntry} onSuccess={() => setEditingEntry(null)} />
            ) : null}
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Delete Entry */}
      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onOpenChange={(o) => !o && setDeletingEntry(null)}
        title="Delete payment entry?"
        description="This will permanently remove the payment and recalculate the customer balance."
        confirmLabel="Delete"
        danger
        loading={deletePayment.isPending}
        onConfirm={() => {
          const id = deletingEntry ? getId(deletingEntry) : '';
          if (!id) return;
          deletePayment.mutate(id, { onSuccess: () => setDeletingEntry(null) });
        }}
      />

      {/* Void Transaction */}
      <ConfirmDialog
        open={Boolean(voidingEntry)}
        onOpenChange={(o) => !o && setVoidingEntry(null)}
        title="Void transaction?"
        description="This will void the transaction and reverse its effect on the customer balance."
        confirmLabel="Void"
        danger
        loading={voidTransaction.isPending}
        onConfirm={() => {
          const id = voidingEntry ? getId(voidingEntry) : '';
          if (!id) return;
          voidTransaction.mutate(id, { onSuccess: () => setVoidingEntry(null) });
        }}
      />
    </div>
  );
}
