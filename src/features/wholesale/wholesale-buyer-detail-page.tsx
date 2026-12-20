import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Ban, CheckCircle2, IndianRupee } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { StatCard } from '@/components/data/stat-card';
import { DataTable, type Column } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { StatusBadge } from '@/components/data/status-badge';
import { EmptyState } from '@/components/data/empty-state';
import { ErrorState } from '@/components/data/error-state';
import { PageSkeleton } from '@/components/feedback/page-skeleton';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  useBuyerBalance,
  useBuyerLedger,
  useBuyerPayments,
  useToggleWholesaleBuyerStatus,
  useWholesaleBuyer,
} from './hooks';
import { BuyerFormSheet } from './components/buyer-form-sheet';
import { BuyerPaymentSheet } from './components/buyer-payment-sheet';
import { AllocateAdvanceSheet } from './components/allocate-advance-sheet';

export default function WholesaleBuyerDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('payments');
  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [allocateOpen, setAllocateOpen] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [payFilters, setPayFilters] = useState({ startDate: '', endDate: '', paymentMethod: '', page: 1, limit: 20 });
  const [ledgerFilters, setLedgerFilters] = useState({ startDate: '', endDate: '', txnType: '', page: 1, limit: 20 });

  const buyer = useWholesaleBuyer(id);
  const balance = useBuyerBalance(id);
  const payments = useBuyerPayments(id, {
    startDate: payFilters.startDate || undefined,
    endDate: payFilters.endDate || undefined,
    paymentMethod: payFilters.paymentMethod || undefined,
    page: payFilters.page,
    limit: payFilters.limit,
  });
  const ledger = useBuyerLedger(id, {
    startDate: ledgerFilters.startDate || undefined,
    endDate: ledgerFilters.endDate || undefined,
    txnType: ledgerFilters.txnType || undefined,
    page: ledgerFilters.page,
    limit: ledgerFilters.limit,
  });
  const toggleMut = useToggleWholesaleBuyerStatus(id);

  if (buyer.isLoading) return <PageSkeleton />;
  if (buyer.isError || !buyer.data?.data) {
    return <ErrorState message="Wholesale buyer not found" onRetry={() => buyer.refetch()} />;
  }

  const b = buyer.data.data;
  const bal = balance.data?.data;

  const txnCols: Column<Record<string, unknown>>[] = [
    { accessor: 'date', header: 'Date', cell: (t) => formatDate(String(t.effectiveDate ?? t.createdAt ?? '')) },
    { accessor: 'txnNumber', header: 'Txn #', cell: (t) => String(t.txnNumber ?? '—') },
    { accessor: 'type', header: 'Type', cell: (t) => <span className="capitalize">{String(t.txnType ?? '').replace(/_/g, ' ')}</span> },
    { accessor: 'method', header: 'Method', cell: (t) => <span className="uppercase">{String(t.paymentMethod ?? '—')}</span> },
    { accessor: 'amount', header: 'Amount', cell: (t) => <span className="font-medium">{formatCurrency(Number(t.amount ?? 0))}</span> },
    { accessor: 'status', header: 'Status', cell: (t) => <StatusBadge status={String(t.status ?? 'active')} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <PageHeader
          title={b.name}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => navigate('/wholesale/buyers')}>
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-1.5 h-4 w-4" /> Edit
              </Button>
              {b.isActive && (
                <>
                  <Button size="sm" onClick={() => setPaymentOpen(true)}>
                    <IndianRupee className="mr-1.5 h-4 w-4" /> Record Payment
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAllocateOpen(true)}>
                    Allocate Advance
                  </Button>
                </>
              )}
              {b.isActive ? (
                <Button size="sm" variant="destructive" onClick={() => setConfirmDeactivate(true)}>
                  <Ban className="mr-1.5 h-4 w-4" /> Deactivate
                </Button>
              ) : (
                <Button size="sm" disabled={toggleMut.isPending} onClick={() => toggleMut.mutate(true)}>
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Activate
                </Button>
              )}
            </div>
          }
        />
        <p className="text-sm text-slate-500 ml-1">
          {b.phone}{b.location ? ` · ${b.location}` : ''}
        </p>
      </div>

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-3 text-sm">
        <div><span className="text-muted-foreground">Contact:</span> {b.contactPerson ?? '—'}</div>
        <div><span className="text-muted-foreground">Email:</span> {b.email ?? '—'}</div>
        <div><span className="text-muted-foreground">Status:</span> <StatusBadge status={b.isActive ? 'active' : 'inactive'} /></div>
        <div>
          <span className="text-muted-foreground">Default Pricing:</span>{' '}
          {b.defaultPricingMethod ? b.defaultPricingMethod.replace(/_/g, ' ') : '—'}
        </div>
        <div><span className="text-muted-foreground">Default Rate:</span> {b.defaultRate ? formatCurrency(Number(b.defaultRate)) : '—'}</div>
        <div><span className="text-muted-foreground">Default SNF Rate:</span> {b.defaultSnfRate ? formatCurrency(Number(b.defaultSnfRate)) : '—'}</div>
        {b.notes && <div className="sm:col-span-3"><span className="text-muted-foreground">Notes:</span> {b.notes}</div>}
      </div>

      {balance.isError ? (
        <ErrorState message="Failed to load buyer balance" onRetry={() => balance.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Total Receivables" value={formatCurrency(bal?.totalReceivables ?? 0)} icon={<IndianRupee className="size-4" />} />
          <StatCard label="Total Payments" value={formatCurrency(bal?.totalPayments ?? 0)} icon={<IndianRupee className="size-4" />} />
          <StatCard label="Total Settled" value={formatCurrency(bal?.totalSettled ?? 0)} icon={<IndianRupee className="size-4" />} />
          <StatCard label="Outstanding Receivables" value={formatCurrency(bal?.outstandingReceivables ?? 0)} icon={<IndianRupee className="size-4" />} />
          <StatCard label="Unallocated Advance" value={formatCurrency(bal?.unallocatedAdvance ?? 0)} icon={<IndianRupee className="size-4" />} />
          <StatCard label="Net Balance" value={formatCurrency(bal?.netBalance ?? 0)} icon={<IndianRupee className="size-4" />} />
        </div>
      )}

  const [activeTab, setActiveTab] = useState('payments');

  return (
    <div className="space-y-6">
      {/* ... previous header/stat cards ... */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="payments">Payment History</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="payments" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="date"
              className="w-40"
              value={payFilters.startDate}
              onChange={(e) => setPayFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
            />
            <Input
              type="date"
              className="w-40"
              value={payFilters.endDate}
              onChange={(e) => setPayFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
            />
            <Select
              className="w-40"
              value={payFilters.paymentMethod}
              onChange={(e) => setPayFilters((p) => ({ ...p, paymentMethod: e.target.value, page: 1 }))}
            >
              <option value="">All Methods</option>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
              <option value="online">Online</option>
            </Select>
          </div>
          {payments.data?.data.length === 0 ? (
            <EmptyState title="No payments recorded" message="Buyer payments will appear here." />
          ) : (
            <>
              <DataTable columns={txnCols} data={payments.data?.data ?? []} keyExtractor={(t) => String(t.id)} />
              {payments.data?.pagination && (
                <Pagination
                  page={payments.data.pagination.page}
                  total={payments.data.pagination.total}
                  totalPages={Math.max(1, Math.ceil(payments.data.pagination.total / payments.data.pagination.limit))}
                  onChange={(page) => setPayFilters((p) => ({ ...p, page }))}
                />
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="ledger" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="date"
              className="w-40"
              value={ledgerFilters.startDate}
              onChange={(e) => setLedgerFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
            />
            <Input
              type="date"
              className="w-40"
              value={ledgerFilters.endDate}
              onChange={(e) => setLedgerFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
            />
            <Select
              className="w-44"
              value={ledgerFilters.txnType}
              onChange={(e) => setLedgerFilters((p) => ({ ...p, txnType: e.target.value, page: 1 }))}
            >
              <option value="">All Types</option>
              <option value="wholesale_sale">Wholesale Sale</option>
              <option value="payment">Payment</option>
            </Select>
          </div>
          {ledger.data?.data.length === 0 ? (
            <EmptyState title="No ledger entries" message="Transactions for this buyer will appear here." />
          ) : (
            <>
              <DataTable columns={txnCols} data={ledger.data?.data ?? []} keyExtractor={(t) => String(t.id)} />
              {ledger.data?.pagination && (
                <Pagination
                  page={ledger.data.pagination.page}
                  total={ledger.data.pagination.total}
                  totalPages={Math.max(1, Math.ceil(ledger.data.pagination.total / ledger.data.pagination.limit))}
                  onChange={(page) => setLedgerFilters((p) => ({ ...p, page }))}
                />
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      <BuyerFormSheet open={editOpen} onClose={() => setEditOpen(false)} buyer={b} />

      <BuyerPaymentSheet
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        buyerId={b.id}
        buyerName={b.name}
      />

      <AllocateAdvanceSheet
        open={allocateOpen}
        onClose={() => setAllocateOpen(false)}
        buyerId={b.id}
        buyerName={b.name}
        unallocatedAdvance={bal?.unallocatedAdvance ?? 0}
      />

      <ConfirmDialog
        open={confirmDeactivate}
        onOpenChange={setConfirmDeactivate}
        title="Deactivate Wholesale Buyer"
        description={`Are you sure you want to deactivate ${b.name}? Deactivation may be rejected if unsettled transactions exist.`}
        confirmLabel="Deactivate"
        danger={true}
        loading={toggleMut.isPending}
        onConfirm={() => toggleMut.mutate(false, { onSuccess: () => setConfirmDeactivate(false) })}
      />
      </div>
    </div>
  );
}
