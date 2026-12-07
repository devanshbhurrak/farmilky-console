import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogBody, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form/form-field';
import { useDebounce } from '@/hooks/use-debounce';
import { cn, getErrorMessage, getId, getName, normalizeList } from '@/lib/utils';
import { invoicesApi } from '../api';
import { generateSchema, type GenerateInvoiceInput } from '../schemas';
import { useGenerateInvoice } from '../hooks';

export function GenerateInvoiceDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (invoiceId: string) => void;
}) {
  const [customerSearch, setCustomerSearch] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const debouncedCustomerSearch = useDebounce(customerSearch);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<GenerateInvoiceInput>({
    resolver: zodResolver(generateSchema),
    defaultValues: {
      userId: '',
      period: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      force: false,
      isEarlyBilling: false,
      billingCutoffDate: '',
      notes: '',
    },
  });

  const selectedUserId = watch('userId');
  const isEarlyBilling = watch('isEarlyBilling');

  const customersQuery = useQuery({
    queryKey: ['invoices', 'customers-lite', debouncedCustomerSearch],
    queryFn: async () => {
      const res = await invoicesApi.customersLite(debouncedCustomerSearch || undefined);
      return normalizeList<{ id?: string; _id?: string; name: string; phone?: string }>(res, [
        'customers',
        'users',
      ]).items;
    },
    enabled: open,
  });

  const generateInvoice = useGenerateInvoice();

  const onSubmit = (values: GenerateInvoiceInput) => {
    const [year, month] = values.period.split('-').map(Number);
    generateInvoice.mutate(
      {
        userId: values.userId,
        input: {
          month,
          year,
          force: values.force || undefined,
          isEarlyBilling: values.isEarlyBilling || undefined,
          billingCutoffDate:
            values.isEarlyBilling && values.billingCutoffDate ? values.billingCutoffDate : undefined,
          notes: values.notes?.trim() || undefined,
        },
      },
      {
        onSuccess: (res) => {
          const data = (res as { data?: { id?: string; _id?: string; invoice?: { id?: string; _id?: string } } }).data;
          const target = data?.invoice ?? data;
          const id = target && typeof target === 'object' ? String(target.id ?? target._id ?? '') : '';
          onOpenChange(false);
          onSuccess?.(id);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const customers = customersQuery.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Generate invoice</DialogTitle>
      </DialogHeader>
      <DialogBody>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" id="generate-invoice-form">
          <FormField label="Search customer" hint="Type name or phone to filter">
            <Input
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search by name or phone…"
              className="min-h-11"
            />
          </FormField>
          <FormField label="Customer" required error={errors.userId?.message}>
            <Select
              value={selectedUserId}
              onChange={(e) => setValue('userId', e.target.value, { shouldValidate: true })}
              className="min-h-11"
            >
              <option value="">
                {customersQuery.isPending ? 'Loading customers…' : 'Select customer'}
              </option>
              {customers.map((c) => (
                <option key={getId(c)} value={getId(c)}>
                  {getName(c)}
                  {c.phone ? ` (${c.phone})` : ''}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Billing month" required error={errors.period?.message}>
            <Input type="month" {...register('period')} className="min-h-11" />
          </FormField>

          <div className="border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <span>Advanced options</span>
              <ChevronDown className={cn('size-4 transition-transform', showAdvanced && 'rotate-180')} />
            </button>
            {showAdvanced ? (
              <div className="mt-3 flex flex-col gap-3 rounded-lg bg-slate-50 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-slate-300"
                    {...register('force')}
                  />
                  <span>Force regenerate if invoice already exists</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-slate-300"
                    {...register('isEarlyBilling')}
                  />
                  <span>Early billing (partial month)</span>
                </label>
                {isEarlyBilling ? (
                  <FormField label="Billing cutoff date" error={errors.billingCutoffDate?.message}>
                    <Input type="date" {...register('billingCutoffDate')} className="min-h-10 bg-white" />
                  </FormField>
                ) : null}
                <FormField label="Notes (optional)" error={errors.notes?.message}>
                  <Textarea
                    rows={2}
                    placeholder="Internal or customer-facing note…"
                    className="bg-white"
                    {...register('notes')}
                  />
                </FormField>
              </div>
            ) : null}
          </div>
        </form>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)} className="min-h-11">
          Cancel
        </Button>
        <Button
          type="submit"
          form="generate-invoice-form"
          loading={isSubmitting || generateInvoice.isPending}
          className="min-h-11"
        >
          Generate
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
