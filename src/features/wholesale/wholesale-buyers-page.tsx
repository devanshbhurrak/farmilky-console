import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Ban, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { DataTable, type Column } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { StatusBadge } from '@/components/data/status-badge';
import { EmptyState } from '@/components/data/empty-state';
import { ErrorState } from '@/components/data/error-state';
import { PageSkeleton } from '@/components/feedback/page-skeleton';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatCurrency } from '@/lib/utils';
import { useToggleWholesaleBuyerStatus, useWholesaleBuyers } from './hooks';
import type { WholesaleBuyer } from './schemas';
import { BuyerFormSheet } from './components/buyer-form-sheet';

export default function WholesaleBuyersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [isActive, setIsActive] = useState('');
  const [page, setPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState<WholesaleBuyer | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<WholesaleBuyer | null>(null);
  const [statusTarget, setStatusTarget] = useState<WholesaleBuyer | null>(null);

  const buyers = useWholesaleBuyers({
    search: search || undefined,
    isActive: isActive || undefined,
    page,
    limit: 20,
  });

  const toggleMut = useToggleWholesaleBuyerStatus(statusTarget?.id ?? '');

  if (buyers.isLoading) return <PageSkeleton />;
  if (buyers.isError) return <ErrorState message="Failed to load wholesale buyers" onRetry={() => buyers.refetch()} />;

  const cols: Column<WholesaleBuyer>[] = [
    {
      accessor: 'name',
      header: 'Buyer Name',
      cell: (b) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline text-left"
          onClick={() => navigate(`/wholesale/buyers/${b.id}`)}
        >
          {b.name}
        </button>
      ),
    },
    { accessor: 'phone', header: 'Phone', cell: (b) => b.phone },
    { accessor: 'contact', header: 'Contact Person', cell: (b) => b.contactPerson ?? '—' },
    { accessor: 'location', header: 'Location', cell: (b) => b.location ?? '—' },
    {
      accessor: 'pricing',
      header: 'Default Pricing',
      cell: (b) =>
        b.defaultPricingMethod
          ? `${b.defaultPricingMethod.replace(/_/g, ' ')}${b.defaultRate ? ` (${formatCurrency(Number(b.defaultRate))})` : ''}`
          : '—',
    },
    { accessor: 'status', header: 'Status', cell: (b) => <StatusBadge status={b.isActive ? 'active' : 'inactive'} /> },
    {
      accessor: 'actions',
      header: '',
      cell: (b) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingBuyer(b);
              setSheetOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          {b.isActive ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setStatusTarget(b);
                setConfirmDeactivate(b);
              }}
            >
              <Ban className="h-4 w-4 text-rose-600" />
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              disabled={toggleMut.isPending}
              onClick={() => {
                setStatusTarget(b);
                toggleMut.mutate(true);
              }}
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wholesale Buyers"
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingBuyer(null);
              setSheetOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Buyer
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by name or phone..."
          className="w-64"
        />
        <Select
          className="w-40"
          value={isActive}
          onChange={(e) => {
            setIsActive(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
      </div>

      {buyers.data?.data.length === 0 ? (
        <EmptyState title="No wholesale buyers found" message="Create a wholesale buyer to start recording bulk sales." />
      ) : (
        <>
          <DataTable
            columns={cols}
            data={buyers.data?.data ?? []}
            keyExtractor={(b) => b.id}
          />
          {buyers.data?.pagination && (
            <Pagination
              page={buyers.data.pagination.page}
              total={buyers.data.pagination.total}
              totalPages={Math.max(1, Math.ceil(buyers.data.pagination.total / buyers.data.pagination.limit))}
              onChange={setPage}
            />
          )}
        </>
      )}

      <BuyerFormSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditingBuyer(null);
        }}
        buyer={editingBuyer}
      />

      <ConfirmDialog
        open={confirmDeactivate !== null}
        onOpenChange={(o) => !o && setConfirmDeactivate(null)}
        title="Deactivate Wholesale Buyer"
        description={`Are you sure you want to deactivate ${confirmDeactivate?.name}? Deactivation may be rejected if unsettled transactions exist.`}
        confirmLabel="Deactivate"
        danger={true}
        loading={toggleMut.isPending}
        onConfirm={() => {
          toggleMut.mutate(false, { onSuccess: () => setConfirmDeactivate(null) });
        }}
      />
    </div>
  );
}
