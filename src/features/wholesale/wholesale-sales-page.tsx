import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { DataTable, type Column } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { StatusBadge } from '@/components/data/status-badge';
import { EmptyState } from '@/components/data/empty-state';
import { ErrorState } from '@/components/data/error-state';
import { PageSkeleton } from '@/components/feedback/page-skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useWholesaleBuyers, useWholesaleSales } from './hooks';
import type { WholesaleSale } from './schemas';
import { SaleFormSheet } from './components/sale-form-sheet';

export default function WholesaleSalesPage() {
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [filters, setFilters] = useState({
    buyerId: '',
    status: '',
    milkType: '',
    startDate: '',
    endDate: '',
    page: 1,
    limit: 20,
  });

  const buyers = useWholesaleBuyers({ limit: 100 });
  const buyerMap = new Map((buyers.data?.data ?? []).map((b) => [b.id, b.name]));

  const sales = useWholesaleSales({
    buyerId: filters.buyerId || undefined,
    status: filters.status || undefined,
    milkType: filters.milkType || undefined,
    startDate: filters.startDate || undefined,
    endDate: filters.endDate || undefined,
    page: filters.page,
    limit: filters.limit,
  });

  if (sales.isLoading) return <PageSkeleton />;
  if (sales.isError) return <ErrorState message="Failed to load wholesale sales" onRetry={() => sales.refetch()} />;

  const cols: Column<WholesaleSale>[] = [
    {
      accessor: 'saleNumber',
      header: 'Sale #',
      cell: (s) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline text-left"
          onClick={() => navigate(`/wholesale/sales/${s.id}`)}
        >
          {s.saleNumber}
        </button>
      ),
    },
    { accessor: 'buyer', header: 'Buyer', cell: (s) => buyerMap.get(s.buyerId) ?? s.buyerId.slice(0, 8) },
    { accessor: 'date', header: 'Sale Date', cell: (s) => formatDate(s.saleDate) },
    { accessor: 'milkType', header: 'Milk Type', cell: (s) => <span className="capitalize">{s.milkType}</span> },
    { accessor: 'qty', header: 'Requested (L)', cell: (s) => `${s.requestedQtyLiters} L` },
    { accessor: 'pricing', header: 'Pricing', cell: (s) => <span className="capitalize">{s.pricingMethod.replace(/_/g, ' ')}</span> },
    {
      accessor: 'amount',
      header: 'Final Amount',
      cell: (s) => (s.finalizedAmount ? formatCurrency(Number(s.finalizedAmount)) : '—'),
    },
    { accessor: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wholesale Sales"
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Create Sale
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Select
          className="w-48"
          value={filters.buyerId}
          onChange={(e) => setFilters((p) => ({ ...p, buyerId: e.target.value, page: 1 }))}
        >
          <option value="">All Buyers</option>
          {(buyers.data?.data ?? []).map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </Select>
        <Select
          className="w-36"
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="dispatched">Dispatched</option>
          <option value="tested">Tested</option>
          <option value="finalized">Finalized</option>
        </Select>
        <Select
          className="w-36"
          value={filters.milkType}
          onChange={(e) => setFilters((p) => ({ ...p, milkType: e.target.value, page: 1 }))}
        >
          <option value="">All Milk Types</option>
          <option value="cow">Cow</option>
          <option value="buffalo">Buffalo</option>
          <option value="mixed">Mixed</option>
        </Select>
        <Input
          type="date"
          className="w-40"
          value={filters.startDate}
          onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
        />
        <Input
          type="date"
          className="w-40"
          value={filters.endDate}
          onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
        />
      </div>

      {sales.data?.data.length === 0 ? (
        <EmptyState title="No wholesale sales found" message="Create a draft wholesale sale to get started." />
      ) : (
        <>
          <DataTable
            columns={cols}
            data={sales.data?.data ?? []}
            keyExtractor={(s) => s.id}
          />
          {sales.data?.pagination && (
            <Pagination
              page={sales.data.pagination.page}
              total={sales.data.pagination.total}
              totalPages={Math.max(1, Math.ceil(sales.data.pagination.total / sales.data.pagination.limit))}
              onChange={(page) => setFilters((p) => ({ ...p, page }))}
            />
          )}
        </>
      )}

      <SaleFormSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
