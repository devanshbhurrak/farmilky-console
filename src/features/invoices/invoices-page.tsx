import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  MessageSquare,
  Plus,
  Receipt,
  Wallet,
} from 'lucide-react';
import { useRegisterHeaderAction } from '@/components/layout/header-action-context';
import { DataTable, type Column } from '@/components/data/data-table';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { SearchInput } from '@/components/data/search-input';
import { StatusBadge } from '@/components/data/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDebounce } from '@/hooks/use-debounce';
import { cn, formatCurrency, formatDate, getErrorMessage, getId } from '@/lib/utils';
import { INVOICE_STATUSES, type Invoice } from '@/types/invoice';
import { invoicesApi } from './api';
import { useInvoices, useSendWhatsapp, useUpdateInvoiceStatus } from './hooks';
import { InvoiceCard, customerLabel, customerPhone, periodLabel } from './components/invoice-table';
import { GenerateInvoiceDialog } from './components/generate-invoice-dialog';
import { BulkGenerateDialog } from './components/bulk-generate-dialog';

const PAGE_SIZE = 20;
const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

/* ---------- helpers ---------- */

/** Reads month/year from the URL and clamps to a valid, non-future billing month. */
function resolvePeriod(rawMonth: string | null, rawYear: string | null) {
  const now = new Date();
  const current = { month: now.getMonth() + 1, year: now.getFullYear() };
  if (rawMonth === 'all') {
    return { ...current, isCurrent: true, isAll: true };
  }
  const month = Number(rawMonth);
  const year = Number(rawYear);

  const valid =
    Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(year) && year >= 2000;
  const future = year > current.year || (year === current.year && month > current.month);

  if (!valid || future) return { ...current, isCurrent: true, isAll: false };
  return { month, year, isCurrent: month === current.month && year === current.year, isAll: false };
}

function formatStatus(s: string) {
  const text = s.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------- local components ---------- */

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function MonthStepper({
  month,
  year,
  atCurrent,
  isAll,
  onShift,
  onSelectPeriod,
  onToggleAll,
}: {
  month: number;
  year: number;
  atCurrent: boolean;
  isAll: boolean;
  onShift: (delta: -1 | 1) => void;
  onSelectPeriod: (month: number, year: number) => void;
  onToggleAll: () => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(year);
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const arrow =
    'grid size-8 place-items-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:pointer-events-none disabled:opacity-30';

  return (
    <>
      <div
        className={cn(
          'flex h-11 w-full shrink-0 items-center justify-between rounded-lg border border-slate-200 bg-white px-1 sm:w-auto',
          isAll && 'bg-slate-50',
        )}
      >
        <button
          type="button"
          className={arrow}
          aria-label="Previous month"
          disabled={isAll}
          onClick={() => onShift(-1)}
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setPickerYear(year);
            setPickerOpen(true);
          }}
          className="min-w-[5.25rem] flex-1 cursor-pointer rounded-md px-2 py-1.5 text-center text-sm font-medium tabular-nums text-slate-800 transition-colors hover:bg-slate-100 sm:flex-initial"
          aria-live="polite"
          title="Select month and year"
        >
          {isAll ? 'All months' : monthFormatter.format(new Date(year, month - 1, 1))}
        </button>
        <button
          type="button"
          className={arrow}
          aria-label="Next month"
          disabled={isAll || atCurrent}
          onClick={() => onShift(1)}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {pickerOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                className={arrow}
                aria-label="Previous year"
                onClick={() => setPickerYear((y) => y - 1)}
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="text-sm font-semibold tabular-nums text-slate-900">{pickerYear}</span>
              <button
                type="button"
                className={arrow}
                aria-label="Next year"
                disabled={pickerYear >= currentYear}
                onClick={() => setPickerYear((y) => Math.min(currentYear, y + 1))}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SHORT_MONTHS.map((label, idx) => {
                const m = idx + 1;
                const isFuture =
                  pickerYear > currentYear || (pickerYear === currentYear && m > currentMonth);
                const isSelected = !isAll && pickerYear === year && m === month;
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={isFuture}
                    onClick={() => {
                      onSelectPeriod(m, pickerYear);
                      setPickerOpen(false);
                    }}
                    className={cn(
                      'h-9 rounded-lg text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-35',
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100',
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  if (!isAll) onToggleAll();
                  setPickerOpen(false);
                }}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  isAll ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
                )}
              >
                All months
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectPeriod(currentMonth, currentYear);
                  setPickerOpen(false);
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                This month
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function StatusChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const options = ['', ...INVOICE_STATUSES] as string[];

  return (
    <div
      role="group"
      aria-label="Filter by status"
      className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {options.map((s) => {
        const active = s === value;
        return (
          <button
            key={s || 'all'}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(s)}
            className={cn(
              'h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
              active
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
            )}
          >
            {s ? formatStatus(s) : 'All'}
          </button>
        );
      })}
    </div>
  );
}

function SummaryStrip({ invoices, total }: { invoices: Invoice[]; total: number }) {
  const stats = useMemo(() => {
    let totalDue = 0;
    let paidCount = 0;
    let paidAmount = 0;
    let pendingCount = 0;
    let pendingAmount = 0;
    for (const inv of invoices) {
      const due = Number(inv.netAmountDue ?? 0);
      const st = String(inv.status);
      if (st === 'void' || st === 'cancelled') continue;
      totalDue += due;
      if (st === 'paid') {
        paidCount += 1;
        paidAmount += Number(inv.totalPayments ?? inv.totalCharges ?? 0);
      } else {
        pendingCount += 1;
        pendingAmount += due;
      }
    }
    return { totalDue, paidCount, paidAmount, pendingCount, pendingAmount };
  }, [invoices]);

  return (
    <>
      {/* Compact segmented bar on mobile */}
      <div className="grid grid-cols-4 divide-x divide-slate-100 rounded-xl border border-slate-200 bg-white py-2.5 shadow-2xs sm:hidden">
        <div className="px-2 text-center">
          <p className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">Total</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{total}</p>
        </div>
        <div className="px-2 text-center">
          <p className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">Net due</p>
          <p className="mt-0.5 truncate text-sm font-semibold tabular-nums text-slate-900">
            {formatCurrency(stats.totalDue)}
          </p>
        </div>
        <div className="px-2 text-center">
          <p className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">Paid</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700">{stats.paidCount}</p>
        </div>
        <div className="px-2 text-center">
          <p className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">Open</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-amber-700">{stats.pendingCount}</p>
        </div>
      </div>

      {/* Standard 4-card strip on tablet/desktop */}
      <div className="hidden grid-cols-4 gap-3 sm:grid">
        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Invoices</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{total}</p>
          </div>
          <span className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Receipt className="size-4" />
          </span>
        </div>
        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Net due (page)</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
              {formatCurrency(stats.totalDue)}
            </p>
          </div>
          <span className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Wallet className="size-4" />
          </span>
        </div>
        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Paid (page)</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-700">{stats.paidCount}</p>
            <p className="text-[11px] tabular-nums text-slate-500">{formatCurrency(stats.paidAmount)}</p>
          </div>
          <span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-4" />
          </span>
        </div>
        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Open / Overdue</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-amber-700">{stats.pendingCount}</p>
            <p className="text-[11px] tabular-nums text-slate-500">{formatCurrency(stats.pendingAmount)}</p>
          </div>
          <span className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
            <Clock className="size-4" />
          </span>
        </div>
      </div>
    </>
  );
}

/* ---------- page ---------- */

export default function InvoicesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') ?? '';
  const status = searchParams.get('status') ?? '';
  const { month, year, isCurrent: atCurrentMonth, isAll } = resolvePeriod(
    searchParams.get('month'),
    searchParams.get('year'),
  );
  const page = Math.max(1, Math.floor(Number(searchParams.get('page'))) || 1);
  const debouncedSearch = useDebounce(search);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [markPaidTarget, setMarkPaidTarget] = useState<Invoice | null>(null);
  const sendWhatsapp = useSendWhatsapp();
  const updateStatus = useUpdateInvoiceStatus();

  const updateParams = (changes: Record<string, string>, keepPage = false) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!keepPage) next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const shiftMonth = (delta: -1 | 1) => {
    if (isAll || (delta === 1 && atCurrentMonth)) return;
    const d = new Date(year, month - 1 + delta, 1);
    updateParams({ month: String(d.getMonth() + 1), year: String(d.getFullYear()) });
  };

  const toggleAllMonths = () => {
    if (isAll) {
      const now = new Date();
      updateParams({ month: String(now.getMonth() + 1), year: String(now.getFullYear()) });
    } else {
      updateParams({ month: 'all', year: '' });
    }
  };

  const hasFilters = Boolean(search || status);
  const clearFilters = () => updateParams({ search: '', status: '' });

  const invoicesQuery = useInvoices({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
    month: isAll ? undefined : month,
    year: isAll ? undefined : year,
  });

  const invoices = invoicesQuery.data?.items ?? [];
  const total = invoicesQuery.data?.meta.total ?? 0;
  const totalPages = invoicesQuery.data?.meta.totalPages ?? 0;

  // Jump back to the last valid page if the current one no longer exists.
  useEffect(() => {
    if (totalPages > 0 && page > totalPages) updateParams({ page: String(totalPages) }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalPages, page]);

  const columns = useMemo<Column<Invoice>[]>(
    () => [
      {
        header: 'Invoice',
        cell: (inv) => (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/invoices/${getId(inv)}`)}
              className="cursor-pointer text-left font-medium text-slate-900 hover:underline focus-visible:underline focus-visible:outline-none"
            >
              {inv.invoiceNumber}
            </button>
            {inv.isEarlyBilling ? (
              <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                Early
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        header: 'Customer',
        cell: (inv) => {
          const phone = customerPhone(inv);
          return (
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-800">{customerLabel(inv)}</p>
              {phone ? <p className="truncate text-xs text-slate-500">{phone}</p> : null}
            </div>
          );
        },
      },
      { header: 'Period', cell: (inv) => <span className="text-slate-600">{periodLabel(inv)}</span> },
      {
        header: 'Bill date',
        cell: (inv) => (
          <span className="tabular-nums text-slate-600">{formatDate(inv.billDate ?? inv.createdAt)}</span>
        ),
      },
      {
        header: 'Charges',
        cell: (inv) => (
          <span className="tabular-nums text-slate-600">{formatCurrency(inv.totalCharges)}</span>
        ),
      },
      {
        header: 'Net due',
        cell: (inv) => (
          <span className="font-semibold tabular-nums text-slate-900">
            {formatCurrency(inv.netAmountDue)}
          </span>
        ),
      },
      { header: 'Status', cell: (inv) => <StatusBadge status={String(inv.status)} /> },
      {
        header: '',
        cell: (inv) => {
          const id = getId(inv);
          const st = String(inv.status);
          const isTerminal = st === 'void' || st === 'cancelled';
          const canMarkPaid = !isTerminal && st !== 'paid';
          return (
            <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              {canMarkPaid ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="size-8 p-0 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                  title="Mark as paid"
                  aria-label={`Mark ${inv.invoiceNumber} as paid`}
                  onClick={() => setMarkPaidTarget(inv)}
                >
                  <CheckCircle2 className="size-4" />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="size-8 p-0 text-slate-500 hover:text-slate-900"
                title="View PDF"
                aria-label={`View PDF for ${inv.invoiceNumber}`}
                onClick={() => window.open(invoicesApi.pdfUrl(id), '_blank', 'noopener')}
              >
                <FileText className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="size-8 p-0 text-slate-500 hover:text-slate-900"
                title="Send via WhatsApp"
                aria-label={`Send ${inv.invoiceNumber} via WhatsApp`}
                disabled={sendWhatsapp.isPending || isTerminal}
                onClick={() => sendWhatsapp.mutate(id)}
              >
                <MessageSquare className="size-4" />
              </Button>
            </div>
          );
        },
      },
    ],
    [navigate, sendWhatsapp],
  );

  const headerAction = useMemo(
    () => (
      <>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-2"
          aria-label="Bulk generate"
          onClick={() => setBulkOpen(true)}
        >
          <Layers className="size-4" />
          <span className="hidden sm:inline">Bulk generate</span>
        </Button>
        <Button
          type="button"
          className="min-h-11 gap-2"
          aria-label="Generate invoice"
          onClick={() => setGenerateOpen(true)}
        >
          <Plus className="size-4" />
          <span className="hidden sm:inline">Generate invoice</span>
        </Button>
      </>
    ),
    [],
  );
  useRegisterHeaderAction(headerAction);

  return (
    <div className="flex flex-col gap-4">
      <SummaryStrip invoices={invoices} total={total} />

      {/* Toolbar */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(v) => updateParams({ search: v })}
            placeholder="Search by invoice number or customer…"
            className="flex-1"
          />
          <MonthStepper
            month={month}
            year={year}
            atCurrent={atCurrentMonth}
            isAll={isAll}
            onShift={shiftMonth}
            onSelectPeriod={(m, y) => updateParams({ month: String(m), year: String(y) })}
            onToggleAll={toggleAllMonths}
          />
        </div>
        <StatusChips value={status} onChange={(v) => updateParams({ status: v })} />
      </div>

      <DataTable<Invoice>
        data={invoices}
        columns={columns}
        keyExtractor={(inv) => getId(inv)}
        loading={invoicesQuery.isPending}
        error={invoicesQuery.isError ? getErrorMessage(invoicesQuery.error) : null}
        onRetry={() => invoicesQuery.refetch()}
        emptyTitle="No invoices found"
        emptyMessage={
          hasFilters
            ? 'Nothing matches your search or status filter.'
            : isAll
              ? 'No invoices have been generated yet.'
              : 'No invoices have been generated for this month.'
        }
        emptyIcon={<Receipt className="size-6" />}
        emptyActionLabel={hasFilters ? 'Clear filters' : 'Generate invoice'}
        onEmptyAction={hasFilters ? clearFilters : () => setGenerateOpen(true)}
        renderCard={(inv) => (
          <InvoiceCard
            invoice={inv}
            onClick={() => navigate(`/invoices/${getId(inv)}`)}
            onSendWhatsapp={(id) => sendWhatsapp.mutate(id)}
            sendingWhatsapp={sendWhatsapp.isPending}
          />
        )}
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={(p) => updateParams({ page: String(p) }, true)}
      />

      <GenerateInvoiceDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onSuccess={(id) => {
          if (id) navigate(`/invoices/${id}`);
        }}
      />
      <BulkGenerateDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        defaultMonth={month}
        defaultYear={year}
      />
      <ConfirmDialog
        open={Boolean(markPaidTarget)}
        onOpenChange={(open) => {
          if (!open) setMarkPaidTarget(null);
        }}
        title="Mark invoice as paid?"
        description={
          markPaidTarget
            ? `This will mark ${markPaidTarget.invoiceNumber} (${formatCurrency(markPaidTarget.netAmountDue)}) as paid.`
            : ''
        }
        confirmLabel="Mark paid"
        danger={false}
        loading={updateStatus.isPending}
        onConfirm={() => {
          if (!markPaidTarget) return;
          updateStatus.mutate(
            { id: getId(markPaidTarget), status: 'paid' },
            { onSuccess: () => setMarkPaidTarget(null) },
          );
        }}
      />
    </div>
  );
}
