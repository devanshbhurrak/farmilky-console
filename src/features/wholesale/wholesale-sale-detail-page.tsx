import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Truck, FlaskConical, Calculator, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/data/status-badge';
import { ErrorState } from '@/components/data/error-state';
import { PageSkeleton } from '@/components/feedback/page-skeleton';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { FormField } from '@/components/form/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatCurrency, formatDate, todayLocal } from '@/lib/utils';
import {
  useCalculateSalePrice,
  useDispatchWholesaleSale,
  useFinalizeWholesaleSale,
  useMilkBatches,
  useRecordSaleTest,
  useReviewSaleTest,
  useWholesaleBuyer,
  useWholesaleSale,
} from './hooks';
import { SaleFormSheet } from './components/sale-form-sheet';
import type { WholesaleSaleTest } from './schemas';

export default function WholesaleSaleDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const saleQuery = useWholesaleSale(id);
  const sale = saleQuery.data?.data;
  const buyerQuery = useWholesaleBuyer(sale?.buyerId ?? '');

  const [editOpen, setEditOpen] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<WholesaleSaleTest | null>(null);
  const [confirmFinalize, setConfirmFinalize] = useState(false);

  // Dispatch state
  const batchesQuery = useMilkBatches({
    milkType: sale?.milkType,
    status: 'active',
    limit: 100,
  });
  const [allocMap, setAllocMap] = useState<Record<string, string>>({});
  const dispatchMut = useDispatchWholesaleSale(id);

  // Record test state
  const [testDate, setTestDate] = useState(todayLocal());
  const [reportedFat, setReportedFat] = useState('');
  const [reportedSnf, setReportedSnf] = useState('');
  const [reportedWeight, setReportedWeight] = useState('');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'liters'>('kg');
  const [testNotes, setTestNotes] = useState('');
  const recordTestMut = useRecordSaleTest(id);

  // Review test state
  const [reviewAction, setReviewAction] = useState<'accept' | 'reject'>('accept');
  const [accFat, setAccFat] = useState('');
  const [accSnf, setAccSnf] = useState('');
  const [accWeightKg, setAccWeightKg] = useState('');
  const [accQtyLiters, setAccQtyLiters] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const reviewMut = useReviewSaleTest(id);

  const calcMut = useCalculateSalePrice(id);
  const finalizeMut = useFinalizeWholesaleSale(id, sale?.buyerId);

  if (saleQuery.isLoading) return <PageSkeleton />;
  if (saleQuery.isError || !sale) {
    return <ErrorState message="Wholesale sale not found" onRetry={() => saleQuery.refetch()} />;
  }

  const allocations = Object.entries(allocMap)
    .filter(([, q]) => Number(q) > 0)
    .map(([batchId, q]) => ({ batchId, qtyLiters: Number(q) }));
  const totalAlloc = allocations.reduce((s, a) => s + a.qtyLiters, 0);
  const reqQty = Number(sale.requestedQtyLiters);

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (allocations.length === 0 || Math.abs(totalAlloc - reqQty) > 0.001) return;
    dispatchMut.mutate(allocations, {
      onSuccess: () => {
        setDispatchOpen(false);
        setAllocMap({});
      },
    });
  };

  const handleRecordTest = (e: React.FormEvent) => {
    e.preventDefault();
    recordTestMut.mutate(
      {
        testDate,
        ...(reportedFat ? { reportedFatPct: Number(reportedFat) } : {}),
        ...(reportedSnf ? { reportedSnfPct: Number(reportedSnf) } : {}),
        ...(reportedWeight ? { reportedWeight: Number(reportedWeight), weightUnit } : {}),
        ...(testNotes ? { notes: testNotes } : {}),
      },
      {
        onSuccess: () => {
          setTestOpen(false);
          setReportedFat('');
          setReportedSnf('');
          setReportedWeight('');
          setTestNotes('');
        },
      },
    );
  };

  const handleReviewTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    reviewMut.mutate(
      {
        testId: reviewTarget.id,
        input:
          reviewAction === 'reject'
            ? { action: 'reject', ...(reviewNotes ? { notes: reviewNotes } : {}) }
            : {
                action: 'accept',
                ...(accFat ? { acceptedFatPct: Number(accFat) } : {}),
                ...(accSnf ? { acceptedSnfPct: Number(accSnf) } : {}),
                ...(accWeightKg ? { acceptedWeightKg: Number(accWeightKg) } : {}),
                ...(accQtyLiters ? { acceptedQtyLiters: Number(accQtyLiters) } : {}),
                ...(reviewNotes ? { notes: reviewNotes } : {}),
              },
      },
      { onSuccess: () => setReviewTarget(null) },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={sale.saleNumber}
        description={`${buyerQuery.data?.data?.name ?? 'Buyer'} · ${formatDate(sale.saleDate)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate('/wholesale/sales')}>
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
            </Button>
            {sale.status === 'draft' && (
              <>
                <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                  <Pencil className="mr-1.5 h-4 w-4" /> Edit Draft
                </Button>
                <Button size="sm" onClick={() => setDispatchOpen(true)}>
                  <Truck className="mr-1.5 h-4 w-4" /> Dispatch
                </Button>
              </>
            )}
            {(sale.status === 'dispatched' || sale.status === 'tested') && (
              <>
                <Button size="sm" variant="outline" onClick={() => setTestOpen(true)}>
                  <FlaskConical className="mr-1.5 h-4 w-4" /> Record Test
                </Button>
                <Button size="sm" variant="outline" disabled={calcMut.isPending} onClick={() => calcMut.mutate()}>
                  <Calculator className="mr-1.5 h-4 w-4" /> {calcMut.isPending ? 'Calculating...' : 'Calculate'}
                </Button>
                <Button size="sm" disabled={finalizeMut.isPending} onClick={() => setConfirmFinalize(true)}>
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Finalize
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-3 text-sm">
        <div><span className="text-muted-foreground">Status:</span> <StatusBadge status={sale.status} /></div>
        <div><span className="text-muted-foreground">Milk Type:</span> <span className="capitalize">{sale.milkType}</span></div>
        <div><span className="text-muted-foreground">Requested Qty:</span> {sale.requestedQtyLiters} L</div>
        <div><span className="text-muted-foreground">Dispatched Qty:</span> {sale.dispatchedQtyLiters ? `${sale.dispatchedQtyLiters} L` : '—'}</div>
        <div><span className="text-muted-foreground">Pricing Method:</span> <span className="capitalize">{sale.pricingMethod.replace(/_/g, ' ')}</span></div>
        <div><span className="text-muted-foreground">Applied Rate:</span> {formatCurrency(Number(sale.appliedRate))}</div>
        {sale.appliedSnfRate && (
          <div><span className="text-muted-foreground">SNF Rate:</span> {formatCurrency(Number(sale.appliedSnfRate))}</div>
        )}
        <div><span className="text-muted-foreground">Calculated Amount:</span> {sale.calculatedAmount ? formatCurrency(Number(sale.calculatedAmount)) : '—'}</div>
        <div><span className="text-muted-foreground">Finalized Amount:</span> {sale.finalizedAmount ? formatCurrency(Number(sale.finalizedAmount)) : '—'}</div>
        {sale.notes && <div className="sm:col-span-3"><span className="text-muted-foreground">Notes:</span> {sale.notes}</div>}
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold">Batch Allocations</h3>
        {sale.allocations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No batches allocated yet (sale is in draft).</p>
        ) : (
          <div className="space-y-2">
            {sale.allocations.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <span>Batch: <code className="text-xs">{a.batchId}</code></span>
                <span className="font-medium">{a.allocatedQtyLiters} L</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold">Quality Tests</h3>
        {sale.tests.length === 0 ? (
          <p className="text-sm text-muted-foreground">No quality tests recorded.</p>
        ) : (
          <div className="space-y-2">
            {sale.tests.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{formatDate(t.testDate)}</span>
                    <StatusBadge status={t.testStatus} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Reported: FAT {t.reportedFatPct ?? '—'}% · SNF {t.reportedSnfPct ?? '—'}% · Weight {t.reportedWeight ?? '—'} {t.weightUnit ?? ''}
                  </p>
                  {t.testStatus === 'accepted' && (
                    <p className="text-xs text-emerald-700">
                      Accepted: FAT {t.acceptedFatPct ?? '—'}% · SNF {t.acceptedSnfPct ?? '—'}% · {t.acceptedWeightKg ? `${t.acceptedWeightKg} kg` : ''} {t.acceptedQtyLiters ? `${t.acceptedQtyLiters} L` : ''}
                    </p>
                  )}
                </div>
                {t.testStatus === 'reported' && sale.status !== 'finalized' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReviewTarget(t);
                      setReviewAction('accept');
                      setAccFat(t.reportedFatPct ?? '');
                      setAccSnf(t.reportedSnfPct ?? '');
                      setAccWeightKg(t.weightUnit === 'kg' ? (t.reportedWeight ?? '') : '');
                      setAccQtyLiters(t.weightUnit === 'liters' ? (t.reportedWeight ?? '') : '');
                    }}
                  >
                    Review
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <SaleFormSheet open={editOpen} onClose={() => setEditOpen(false)} sale={sale} />

      <Sheet open={dispatchOpen} onOpenChange={setDispatchOpen}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader><SheetTitle>Dispatch Sale ({reqQty} L {sale.milkType})</SheetTitle></SheetHeader>
          <form onSubmit={handleDispatch} className="mt-4 space-y-4">
            <div className="max-h-60 space-y-2 overflow-y-auto rounded-md border p-2">
              {(batchesQuery.data?.data ?? []).map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{b.batchDate} · {b.session} ({b.availableQtyLiters} L)</span>
                  <Input
                    type="number"
                    step="0.001"
                    max={b.availableQtyLiters}
                    placeholder="0"
                    className="w-24"
                    value={allocMap[b.id] ?? ''}
                    onChange={(e) => setAllocMap((p) => ({ ...p, [b.id]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <p className="text-sm">Allocated: <strong>{totalAlloc.toFixed(3)} L</strong> / {reqQty.toFixed(3)} L</p>
            <Button type="submit" className="w-full" disabled={dispatchMut.isPending || Math.abs(totalAlloc - reqQty) > 0.001}>
              {dispatchMut.isPending ? 'Dispatching...' : 'Confirm Dispatch'}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={testOpen} onOpenChange={setTestOpen}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader><SheetTitle>Record Buyer Quality Test</SheetTitle></SheetHeader>
          <form onSubmit={handleRecordTest} className="mt-4 space-y-4">
            <FormField label="Test Date" required>
              <Input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Reported FAT (%)">
                <Input type="number" step="0.01" value={reportedFat} onChange={(e) => setReportedFat(e.target.value)} />
              </FormField>
              <FormField label="Reported SNF (%)">
                <Input type="number" step="0.01" value={reportedSnf} onChange={(e) => setReportedSnf(e.target.value)} />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Reported Weight">
                <Input type="number" step="0.001" value={reportedWeight} onChange={(e) => setReportedWeight(e.target.value)} />
              </FormField>
              <FormField label="Weight Unit">
                <Select value={weightUnit} onChange={(e) => setWeightUnit(e.target.value as 'kg' | 'liters')}>
                  <option value="kg">Kilograms (kg)</option>
                  <option value="liters">Litres (L)</option>
                </Select>
              </FormField>
            </div>
            <FormField label="Notes">
              <Input value={testNotes} onChange={(e) => setTestNotes(e.target.value)} />
            </FormField>
            <Button type="submit" className="w-full" disabled={recordTestMut.isPending}>
              {recordTestMut.isPending ? 'Saving...' : 'Save Test Result'}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={reviewTarget !== null} onOpenChange={(o) => !o && setReviewTarget(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader><SheetTitle>Review Quality Test</SheetTitle></SheetHeader>
          <form onSubmit={handleReviewTest} className="mt-4 space-y-4">
            <FormField label="Decision" required>
              <Select value={reviewAction} onChange={(e) => setReviewAction(e.target.value as 'accept' | 'reject')}>
                <option value="accept">Accept Test</option>
                <option value="reject">Reject Test</option>
              </Select>
            </FormField>
            {reviewAction === 'accept' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Accepted FAT (%)">
                    <Input type="number" step="0.01" value={accFat} onChange={(e) => setAccFat(e.target.value)} />
                  </FormField>
                  <FormField label="Accepted SNF (%)">
                    <Input type="number" step="0.01" value={accSnf} onChange={(e) => setAccSnf(e.target.value)} />
                  </FormField>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Accepted Weight (kg)">
                    <Input type="number" step="0.001" value={accWeightKg} onChange={(e) => setAccWeightKg(e.target.value)} />
                  </FormField>
                  <FormField label="Accepted Qty (Litres)">
                    <Input type="number" step="0.001" value={accQtyLiters} onChange={(e) => setAccQtyLiters(e.target.value)} />
                  </FormField>
                </div>
              </>
            )}
            <FormField label="Notes">
              <Input value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} />
            </FormField>
            <Button
              type="submit"
              variant={reviewAction === 'reject' ? 'destructive' : 'default'}
              className="w-full"
              disabled={reviewMut.isPending}
            >
              {reviewMut.isPending ? 'Submitting...' : reviewAction === 'accept' ? 'Accept Test' : 'Reject Test'}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmFinalize}
        onOpenChange={setConfirmFinalize}
        title="Finalize Wholesale Sale"
        description="Finalizing this sale will lock the pricing snapshot and create a buyer receivable in the financial ledger. This action cannot be undone."
        confirmLabel="Finalize Sale"
        loading={finalizeMut.isPending}
        onConfirm={() => finalizeMut.mutate(undefined, { onSuccess: () => setConfirmFinalize(false) })}
      />
    </div>
  );
}
