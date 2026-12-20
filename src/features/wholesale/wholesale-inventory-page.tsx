import { useState } from 'react';
import { Droplets, Plus, ArrowRightLeft, Trash2, SlidersHorizontal, Download, Blend } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { StatCard } from '@/components/data/stat-card';
import { DataTable, type Column } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { StatusBadge } from '@/components/data/status-badge';
import { EmptyState } from '@/components/data/empty-state';
import { ErrorState } from '@/components/data/error-state';
import { PageSkeleton } from '@/components/feedback/page-skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatDate } from '@/lib/utils';
import { useMilkBatchDetail, useMilkBatches, useMilkInventorySummary, useMilkMovements } from './hooks';
import type { MilkBatch, MilkBatchMovement } from './schemas';
import { InventoryActionSheets, type InventoryActionType } from './components/inventory-action-sheets';

export default function WholesaleInventoryPage() {
  const [action, setAction] = useState<InventoryActionType>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState('batches');
  const [batchFilters, setBatchFilters] = useState({ date: '', session: '', milkType: '', status: '', page: 1, limit: 20 });
  const [movFilters, setMovFilters] = useState({ startDate: '', endDate: '', session: '', milkType: '', movementType: '', page: 1, limit: 20 });

  const summary = useMilkInventorySummary();
  const batches = useMilkBatches({
    date: batchFilters.date || undefined,
    session: batchFilters.session || undefined,
    milkType: batchFilters.milkType || undefined,
    status: batchFilters.status || undefined,
    page: batchFilters.page,
    limit: batchFilters.limit,
  });
  const movements = useMilkMovements({
    startDate: movFilters.startDate || undefined,
    endDate: movFilters.endDate || undefined,
    session: movFilters.session || undefined,
    milkType: movFilters.milkType || undefined,
    movementType: movFilters.movementType || undefined,
    page: movFilters.page,
    limit: movFilters.limit,
  });
  const batchDetail = useMilkBatchDetail(selectedBatchId ?? '');

  if (summary.isLoading) return <PageSkeleton />;
  if (summary.isError) return <ErrorState message="Failed to load milk inventory" onRetry={() => summary.refetch()} />;

  const sumData = summary.data?.data;
  const activeBatches = sumData?.batches ?? [];

  const batchCols: Column<MilkBatch>[] = [
    { accessor: 'date', header: 'Date', cell: (b) => formatDate(b.batchDate) },
    { accessor: 'session', header: 'Session', cell: (b) => <span className="capitalize">{b.session}</span> },
    { accessor: 'milkType', header: 'Milk Type', cell: (b) => <span className="capitalize font-medium">{b.milkType}</span> },
    { accessor: 'source', header: 'Source', cell: (b) => <span className="capitalize">{b.sourceType.replace('_', ' ')}</span> },
    { accessor: 'initial', header: 'Initial (L)', cell: (b) => `${b.initialQtyLiters} L` },
    { accessor: 'available', header: 'Available (L)', cell: (b) => <span className="font-semibold">{b.availableQtyLiters} L</span> },
    { accessor: 'status', header: 'Status', cell: (b) => <StatusBadge status={b.status} /> },
  ];

  const movementCols: Column<MilkBatchMovement>[] = [
    { accessor: 'date', header: 'Date', cell: (m) => (m.batchDate ? formatDate(m.batchDate) : formatDate(m.createdAt)) },
    { accessor: 'type', header: 'Movement', cell: (m) => <span className="capitalize">{m.movementType.replace(/_/g, ' ')}</span> },
    { accessor: 'milkType', header: 'Milk Type', cell: (m) => <span className="capitalize">{m.milkType ?? '—'}</span> },
    {
      accessor: 'qty',
      header: 'Quantity',
      cell: (m) => (
        <span className={m.direction === 'in' ? 'text-emerald-600 font-medium' : 'text-rose-600 font-medium'}>
          {m.direction === 'in' ? '+' : '-'}{m.qtyLiters} L
        </span>
      ),
    },
    { accessor: 'notes', header: 'Notes', cell: (m) => m.notes ?? '—' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Raw Milk Inventory"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setAction('opening')}>
              <Plus className="mr-1.5 h-4 w-4" /> Opening Stock
            </Button>
            <Button size="sm" onClick={() => setAction('add')}>
              <Plus className="mr-1.5 h-4 w-4" /> Add Stock
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAction('import')}>
              <Download className="mr-1.5 h-4 w-4" /> Import Collection
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAction('mix')} disabled={activeBatches.length < 2}>
              <Blend className="mr-1.5 h-4 w-4" /> Mix Milk
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAction('carry_forward')} disabled={activeBatches.length === 0}>
              <ArrowRightLeft className="mr-1.5 h-4 w-4" /> Carry Forward
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAction('wastage')} disabled={activeBatches.length === 0}>
              <Trash2 className="mr-1.5 h-4 w-4" /> Wastage
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAction('adjust')} disabled={activeBatches.length === 0}>
              <SlidersHorizontal className="mr-1.5 h-4 w-4" /> Adjust
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Cow Milk" value={`${sumData?.cowLiters ?? 0} L`} icon={<Droplets className="h-4 w-4" />} />
        <StatCard label="Buffalo Milk" value={`${sumData?.buffaloLiters ?? 0} L`} icon={<Droplets className="h-4 w-4" />} />
        <StatCard label="Mixed Milk" value={`${sumData?.mixedLiters ?? 0} L`} icon={<Blend className="h-4 w-4" />} />
        <StatCard label="Total Available" value={`${sumData?.totalLiters ?? 0} L`} icon={<Droplets className="h-4 w-4" />} />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="batches">Batches</TabsTrigger>
          <TabsTrigger value="movements">Movement History</TabsTrigger>
        </TabsList>

        <TabsContent value="batches" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="date"
              className="w-40"
              value={batchFilters.date}
              onChange={(e) => setBatchFilters((p) => ({ ...p, date: e.target.value, page: 1 }))}
            />
            <Select
              className="w-36"
              value={batchFilters.session}
              onChange={(e) => setBatchFilters((p) => ({ ...p, session: e.target.value, page: 1 }))}
            >
              <option value="">All Sessions</option>
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
            </Select>
            <Select
              className="w-36"
              value={batchFilters.milkType}
              onChange={(e) => setBatchFilters((p) => ({ ...p, milkType: e.target.value, page: 1 }))}
            >
              <option value="">All Milk Types</option>
              <option value="cow">Cow</option>
              <option value="buffalo">Buffalo</option>
              <option value="mixed">Mixed</option>
            </Select>
            <Select
              className="w-36"
              value={batchFilters.status}
              onChange={(e) => setBatchFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="exhausted">Exhausted</option>
              <option value="closed">Closed</option>
            </Select>
          </div>

          {batches.data?.data.length === 0 ? (
            <EmptyState title="No milk batches found" message="Add opening stock or daily stock to begin." />
          ) : (
            <>
              <DataTable
                columns={batchCols}
                data={batches.data?.data ?? []}
                keyExtractor={(b) => b.id}
              />
              {batches.data?.pagination && (
                <Pagination
                  page={batches.data.pagination.page}
                  total={batches.data.pagination.total}
                  totalPages={Math.max(1, Math.ceil(batches.data.pagination.total / batches.data.pagination.limit))}
                  onChange={(page) => setBatchFilters((p) => ({ ...p, page }))}
                />
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="movements" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="date"
              className="w-40"
              value={movFilters.startDate}
              onChange={(e) => setMovFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
            />
            <Input
              type="date"
              className="w-40"
              value={movFilters.endDate}
              onChange={(e) => setMovFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
            />
            <Select
              className="w-36"
              value={movFilters.milkType}
              onChange={(e) => setMovFilters((p) => ({ ...p, milkType: e.target.value, page: 1 }))}
            >
              <option value="">All Milk Types</option>
              <option value="cow">Cow</option>
              <option value="buffalo">Buffalo</option>
              <option value="mixed">Mixed</option>
            </Select>
          </div>

          {movements.data?.data.length === 0 ? (
            <EmptyState title="No movements found" message="Stock movements will appear here." />
          ) : (
            <>
              <DataTable
                columns={movementCols}
                data={movements.data?.data ?? []}
                keyExtractor={(m) => m.id}
              />
              {movements.data?.pagination && (
                <Pagination
                  page={movements.data.pagination.page}
                  total={movements.data.pagination.total}
                  totalPages={Math.max(1, Math.ceil(movements.data.pagination.total / movements.data.pagination.limit))}
                  onChange={(page) => setMovFilters((p) => ({ ...p, page }))}
                />
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      <InventoryActionSheets
        activeAction={action}
        onClose={() => setAction(null)}
        activeBatches={activeBatches}
      />

      <Sheet open={selectedBatchId !== null} onOpenChange={(open) => !open && setSelectedBatchId(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader><SheetTitle>Batch Details</SheetTitle></SheetHeader>
          {batchDetail.data?.data && (
            <div className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-md border p-3">
                <div><span className="text-muted-foreground">Date:</span> {formatDate(batchDetail.data.data.batchDate)}</div>
                <div><span className="text-muted-foreground">Session:</span> {batchDetail.data.data.session}</div>
                <div><span className="text-muted-foreground">Milk Type:</span> {batchDetail.data.data.milkType}</div>
                <div><span className="text-muted-foreground">Available:</span> {batchDetail.data.data.availableQtyLiters} L</div>
              </div>
              <h4 className="font-medium">Movements</h4>
              <div className="space-y-2">
                {batchDetail.data.data.movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-md border p-2">
                    <div>
                      <p className="font-medium capitalize">{m.movementType.replace(/_/g, ' ')}</p>
                      {m.notes && <p className="text-xs text-muted-foreground">{m.notes}</p>}
                    </div>
                    <span className={m.direction === 'in' ? 'text-emerald-600 font-medium' : 'text-rose-600 font-medium'}>
                      {m.direction === 'in' ? '+' : '-'}{m.qtyLiters} L
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
