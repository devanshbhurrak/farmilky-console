import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, FileText, MessageSquare, RefreshCw, Ban, Download } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/data/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form/form-field';
import { formatCurrency, formatDate, getErrorMessage, getId } from '@/lib/utils';
import { INVOICE_STATUSES } from '@/types/invoice';
import { invoicesApi } from './api';
import {
  regenerateSchema,
  voidSchema,
  type RegenerateInvoiceInput,
  type VoidInvoiceInput,
} from './schemas';
import { useInvoice, useRegenerateInvoice, useSendWhatsapp, useUpdateInvoiceStatus } from './hooks';
import { InvoiceLineItems } from './components/invoice-line-items';
import { UpiQrSection } from './components/upi-qr-section';
import { customerLabel, customerPhone, periodLabel } from './components/invoice-table';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  partially_paid: 'Partially paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
  void: 'Void',
};

export default function InvoiceDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const invoiceQuery = useInvoice(id);
  const invoice = invoiceQuery.data;

  const [markPaidOpen, setMarkPaidOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');

  const updateStatus = useUpdateInvoiceStatus();
  const sendWhatsapp = useSendWhatsapp();
  const regenerate = useRegenerateInvoice();

  const voidForm = useForm<VoidInvoiceInput>({
    resolver: zodResolver(voidSchema),
    defaultValues: { voidReason: '' },
  });

  const regenForm = useForm<RegenerateInvoiceInput>({
    resolver: zodResolver(regenerateSchema),
    defaultValues: { notes: '' },
  });

  const handleSendWhatsapp = () => {
    if (!invoice) return;
    const invoiceId = getId(invoice);
    if (String(invoice.status) === 'draft') {
      updateStatus.mutate(
        { id: invoiceId, status: 'sent' },
        {
          onSuccess: () => sendWhatsapp.mutate(invoiceId),
          onError: (err) => toast.error(getErrorMessage(err)),
        },
      );
    } else {
      sendWhatsapp.mutate(invoiceId);
    }
  };

  const handleVoid = (values: VoidInvoiceInput) => {
    if (!invoice) return;
    updateStatus.mutate(
      { id: getId(invoice), status: 'void', extra: { voidReason: values.voidReason } },
      {
        onSuccess: () => {
          setVoidOpen(false);
          voidForm.reset();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const handleRegenerate = (values: RegenerateInvoiceInput) => {
    if (!invoice) return;
    regenerate.mutate(
      { id: getId(invoice), notes: values.notes?.trim() || undefined },
      {
        onSuccess: (res) => {
          setRegenerateOpen(false);
          regenForm.reset();
          const data = (
            res as { data?: { id?: string; _id?: string; invoice?: { id?: string; _id?: string } } }
          ).data;
          const target = data?.invoice ?? data;
          const nextId = target && typeof target === 'object' ? String(target.id ?? target._id ?? '') : '';
          if (nextId) navigate(`/invoices/${nextId}`);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const handleStatusChange = (nextStatus: string) => {
    if (!invoice || !nextStatus || nextStatus === String(invoice.status)) return;
    if (nextStatus === 'void') {
      setVoidOpen(true);
      setSelectedStatus('');
      return;
    }
    updateStatus.mutate(
      { id: getId(invoice), status: nextStatus },
      {
        onSettled: () => setSelectedStatus(''),
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  if (invoiceQuery.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Invoice" breadcrumbs={[{ label: 'Invoices', path: '/invoices' }, { label: '…' }]} />
        <p className="text-sm text-slate-500">Loading invoice…</p>
      </div>
    );
  }

  if (invoiceQuery.isError || !invoice) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Invoice" breadcrumbs={[{ label: 'Invoices', path: '/invoices' }, { label: 'Not found' }]} />
        <p className="text-sm text-red-600">{getErrorMessage(invoiceQuery.error, 'Invoice not found')}</p>
        <Button variant="outline" onClick={() => navigate('/invoices')} className="min-h-11 w-fit">
          Back to invoices
        </Button>
      </div>
    );
  }

  const status = String(invoice.status);
  const netDue = Number(invoice.netAmountDue ?? 0);
  const isTerminal = status === 'void' || status === 'cancelled';
  const customerId =
    invoice.customer?.id ??
    (invoice.userId && typeof invoice.userId === 'object'
      ? String((invoice.userId as { id?: string; _id?: string }).id ?? (invoice.userId as { _id?: string })._id ?? '')
      : String(invoice.userId ?? ''));
  const phone = customerPhone(invoice);
  const sentAt = invoice.sentAt ?? invoice.sentDate;
  const paidAt = invoice.paidAt ?? invoice.paidDate;
  const replacedBy = invoice.replacedByInvoice ?? invoice.replacedInvoiceId;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={`Invoice ${invoice.invoiceNumber}`}
        breadcrumbs={[{ label: 'Invoices', path: '/invoices' }, { label: invoice.invoiceNumber }]}
        actions={
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="inline-flex flex-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs sm:flex-initial">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(invoicesApi.pdfUrl(getId(invoice)), '_blank', 'noopener')}
                className="h-9 flex-1 gap-1.5 rounded-md px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:flex-initial"
              >
                <FileText className="size-3.5" />
                <span>PDF</span>
              </Button>
              <div className="my-1.5 w-px bg-slate-200" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  window.open(invoicesApi.pdfUrl(getId(invoice), true), '_blank', 'noopener')
                }
                className="h-9 flex-1 gap-1.5 rounded-md px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:flex-initial"
              >
                <Download className="size-3.5" />
                <span>Detailed</span>
              </Button>
            </div>
            <Button
              onClick={handleSendWhatsapp}
              loading={sendWhatsapp.isPending}
              disabled={isTerminal}
              className="h-10 flex-1 gap-2 px-4 text-sm font-medium whitespace-nowrap sm:flex-initial"
            >
              <MessageSquare className="size-4" />
              <span>Send WhatsApp</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Main content (left 2 columns) */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Bill details</CardTitle>
                <StatusBadge status={status} />
                {invoice.isEarlyBilling ? <Badge variant="warning">Early billing</Badge> : null}
                {replacedBy ? (
                  <Link
                    to={`/invoices/${replacedBy}`}
                    className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
                  >
                    Replaced by {replacedBy}
                  </Link>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">Customer</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {customerId ? (
                      <Link to={`/customers/${customerId}`} className="hover:underline">
                        {customerLabel(invoice)}
                      </Link>
                    ) : (
                      customerLabel(invoice)
                    )}
                    {phone ? <p className="text-xs font-normal text-slate-500">{phone}</p> : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Bill No</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                    {invoice.invoiceNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Billing period</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{periodLabel(invoice)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Bill date</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                    {formatDate(invoice.billDate ?? invoice.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Sent date</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                    {formatDate(sentAt)}
                    {invoice.sentVia ? (
                      <span className="ml-1.5 text-xs font-normal text-slate-500 uppercase">
                        ({invoice.sentVia})
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Paid date</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                    {formatDate(paidAt)}
                  </dd>
                </div>
                {invoice.billingCutoffDate ? (
                  <div>
                    <dt className="text-xs text-slate-500">Billing cutoff</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                      {formatDate(invoice.billingCutoffDate)}
                    </dd>
                  </div>
                ) : null}
                {invoice.generatedBy ? (
                  <div>
                    <dt className="text-xs text-slate-500">Generated by</dt>
                    <dd className="mt-0.5 font-medium capitalize text-slate-900">
                      {invoice.generatedBy}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {invoice.notes ? (
                <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-700">Notes: </span>
                  {invoice.notes}
                </div>
              ) : null}
              {status === 'void' && invoice.voidReason ? (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <span className="font-medium">Void reason: </span>
                  {invoice.voidReason}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <InvoiceLineItems invoice={invoice} />
        </div>

        {/* Sidebar (right 1 column) */}
        <div className="flex flex-col gap-4">
          {isTerminal ? (
            <Card>
              <CardContent className="p-5 text-center">
                <p className="text-sm font-medium text-slate-700">
                  This invoice is <span className="font-semibold">{STATUS_LABELS[status] ?? status}</span>.
                </p>
                <p className="mt-1 text-xs text-slate-500">No payment is required.</p>
              </CardContent>
            </Card>
          ) : netDue > 0 ? (
            <UpiQrSection invoiceId={getId(invoice)} amount={netDue} />
          ) : (
            <Card className="border-emerald-200 bg-emerald-50/50">
              <CardContent className="flex flex-col items-center gap-1.5 p-5 text-center text-emerald-800">
                <CheckCircle2 className="size-6 text-emerald-600" />
                <p className="text-sm font-semibold">Fully paid</p>
                <p className="text-xs text-emerald-700">Thank you — no balance remaining.</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Button
                onClick={() => setMarkPaidOpen(true)}
                disabled={status === 'paid' || isTerminal}
                className="min-h-11 w-full gap-2"
              >
                <CheckCircle2 className="size-4" />
                <span>Mark as paid</span>
              </Button>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="invoice-status-select" className="text-xs font-medium text-slate-500">
                  Change status
                </label>
                <Select
                  id="invoice-status-select"
                  value={selectedStatus}
                  disabled={updateStatus.isPending}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="min-h-10"
                >
                  <option value="">Select status…</option>
                  {INVOICE_STATUSES.filter((s) => s !== status).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s] ?? s}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  onClick={() => setRegenerateOpen(true)}
                  disabled={isTerminal}
                  className="min-h-10 gap-1.5 text-xs"
                >
                  <RefreshCw className="size-3.5" />
                  <span>Regenerate</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setVoidOpen(true)}
                  disabled={status === 'void'}
                  className="min-h-10 gap-1.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Ban className="size-3.5" />
                  <span>Void</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={markPaidOpen}
        onOpenChange={setMarkPaidOpen}
        title="Mark invoice as paid?"
        description={`This will mark ${invoice.invoiceNumber} (${formatCurrency(netDue)}) as paid.`}
        confirmLabel="Mark paid"
        danger={false}
        loading={updateStatus.isPending}
        onConfirm={() =>
          updateStatus.mutate(
            { id: getId(invoice), status: 'paid' },
            {
              onSuccess: () => setMarkPaidOpen(false),
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          )
        }
      />

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Void invoice</DialogTitle>
          </DialogHeader>
        <DialogBody>
          <form
            onSubmit={voidForm.handleSubmit(handleVoid)}
            className="flex flex-col gap-4"
            id="void-invoice-form"
          >
            <FormField label="Reason" required error={voidForm.formState.errors.voidReason?.message}>
              <Textarea
                placeholder="Why is this invoice being voided?"
                {...voidForm.register('voidReason')}
              />
            </FormField>
          </form>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setVoidOpen(false)} className="min-h-11">
            Cancel
          </Button>
          <Button
            type="submit"
            form="void-invoice-form"
            variant="destructive"
            loading={voidForm.formState.isSubmitting || updateStatus.isPending}
            className="min-h-11"
          >
            Void invoice
          </Button>
        </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={regenerateOpen} onOpenChange={setRegenerateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regenerate invoice</DialogTitle>
          </DialogHeader>
        <DialogBody>
          <form
            onSubmit={regenForm.handleSubmit(handleRegenerate)}
            className="flex flex-col gap-4"
            id="regenerate-invoice-form"
          >
            <p className="text-sm text-slate-600">
              This will regenerate the invoice from current ledger data and take you to the new invoice.
            </p>
            <FormField label="Notes (optional)" error={regenForm.formState.errors.notes?.message}>
              <Textarea
                rows={2}
                placeholder="Reason for regeneration or note…"
                {...regenForm.register('notes')}
              />
            </FormField>
          </form>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRegenerateOpen(false)} className="min-h-11">
            Cancel
          </Button>
          <Button
            type="submit"
            form="regenerate-invoice-form"
            loading={regenForm.formState.isSubmitting || regenerate.isPending}
            className="min-h-11"
          >
            Regenerate
          </Button>
        </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
