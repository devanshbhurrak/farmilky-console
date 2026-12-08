import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/form/form-field';
import { cn, getErrorMessage } from '@/lib/utils';
import { bulkGenerateSchema, type BulkGenerateInput } from '../schemas';
import { useGenerateBulk } from '../hooks';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function BulkGenerateDialog({
  open,
  onOpenChange,
  defaultMonth,
  defaultYear,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMonth?: number;
  defaultYear?: number;
  onSuccess?: () => void;
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const now = new Date();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BulkGenerateInput>({
    resolver: zodResolver(bulkGenerateSchema) as unknown as Resolver<BulkGenerateInput>,
    defaultValues: {
      month: defaultMonth ?? now.getMonth() + 1,
      year: defaultYear ?? now.getFullYear(),
      force: false,
      isEarlyBilling: false,
      billingCutoffDate: '',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        month: defaultMonth ?? now.getMonth() + 1,
        year: defaultYear ?? now.getFullYear(),
        force: false,
        isEarlyBilling: false,
        billingCutoffDate: '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultMonth, defaultYear, reset]);

  const isEarlyBilling = watch('isEarlyBilling');
  const generateBulk = useGenerateBulk();
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  const onSubmit = (values: BulkGenerateInput) => {
    generateBulk.mutate(
      {
        month: Number(values.month),
        year: Number(values.year),
        force: values.force || undefined,
        isEarlyBilling: values.isEarlyBilling || undefined,
        billingCutoffDate:
          values.isEarlyBilling && values.billingCutoffDate ? values.billingCutoffDate : undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          onSuccess?.();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bulk generate invoices</DialogTitle>
        </DialogHeader>
      <DialogBody>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" id="bulk-generate-form">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Month" required error={errors.month?.message}>
              <Select {...register('month')} className="min-h-11">
                {MONTHS.map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Year" required error={errors.year?.message}>
              <Select {...register('year')} className="min-h-11">
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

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
                  <span>Force regenerate existing invoices</span>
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
              </div>
            ) : null}
          </div>

          <p className="text-xs text-slate-500">
            Generates invoices for all eligible customers for the selected billing month. Already-generated
            invoices are skipped unless force regenerate is enabled.
          </p>
        </form>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)} className="min-h-11">
          Cancel
        </Button>
        <Button
          type="submit"
          form="bulk-generate-form"
          loading={isSubmitting || generateBulk.isPending}
          className="min-h-11"
        >
          Generate all
        </Button>
      </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
