import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form/form-field';
import { useDebounce } from '@/hooks/use-debounce';
import { cn, getErrorMessage, getId, getName, normalizeList } from '@/lib/utils';
import { invoicesApi } from '../api';
import { generateSchema, type GenerateInvoiceInput } from '../schemas';
import { useGenerateInvoice } from '../hooks';

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

interface CustomerOption {
  id?: string;
  _id?: string;
  name: string;
  phone?: string;
}

export function GenerateInvoiceDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (invoiceId: string) => void;
}) {
  const [customerQuery, setCustomerQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const [pickerYear, setPickerYear] = useState(currentYear);
  const debouncedSearch = useDebounce(customerQuery, 250);
  const comboboxRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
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
  const selectedPeriod = watch('period');
  const isEarlyBilling = watch('isEarlyBilling');
  const [periodYear, periodMonth] = (selectedPeriod || `${currentYear}-${String(currentMonth).padStart(2, '0')}`)
    .split('-')
    .map(Number);

  useEffect(() => {
    if (!open) {
      setDropdownOpen(false);
      return;
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const customersQuery = useQuery({
    queryKey: ['invoices', 'customers-lite', debouncedSearch],
    queryFn: async () => {
      const res = await invoicesApi.customersLite(debouncedSearch || undefined);
      return normalizeList<CustomerOption>(res, ['customers', 'users']).items;
    },
    enabled: open,
  });

  const generateInvoice = useGenerateInvoice();

  const handleSelectCustomer = (c: CustomerOption) => {
    const id = getId(c);
    setSelectedCustomer(c);
    setCustomerQuery(`${getName(c)}${c.phone ? ` (${c.phone})` : ''}`);
    setValue('userId', id, { shouldValidate: true });
    setDropdownOpen(false);
  };

  const handleClearCustomer = () => {
    setSelectedCustomer(null);
    setCustomerQuery('');
    setValue('userId', '', { shouldValidate: true });
    setDropdownOpen(true);
  };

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
          const data = (res as { data?: { id?: string; _id?: string } }).data;
          const id = data && typeof data === 'object' ? String(data.id ?? data._id ?? '') : '';
          reset();
          setSelectedCustomer(null);
          setCustomerQuery('');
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate invoice</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" id="generate-invoice-form">
            <FormField label="Customer" required error={errors.userId?.message}>
              <div ref={comboboxRef} className="relative">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 size-4 text-slate-400" />
                  <Input
                    value={customerQuery}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomerQuery(val);
                      if (selectedCustomer) {
                        setSelectedCustomer(null);
                        setValue('userId', '', { shouldValidate: false });
                      }
                      setDropdownOpen(true);
                    }}
                    placeholder="Search or select customer by name or phone…"
                    className="min-h-11 pr-9 pl-9"
                    autoComplete="off"
                  />
                  {customerQuery ? (
                    <button
                      type="button"
                      onClick={handleClearCustomer}
                      aria-label="Clear customer"
                      className="absolute right-2.5 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="size-4" />
                    </button>
                  ) : (
                    <ChevronDown className="pointer-events-none absolute right-3 size-4 text-slate-400" />
                  )}
                </div>

                {dropdownOpen ? (
                  <div className="absolute z-50 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                    {customersQuery.isFetching ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Searching customers…</span>
                      </div>
                    ) : customers.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">No customers found</p>
                    ) : (
                      customers.map((c) => {
                        const id = getId(c);
                        const isSelected = id === selectedUserId;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleSelectCustomer(c)}
                            className={cn(
                              'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
                              isSelected ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-700 hover:bg-slate-50',
                            )}
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">{getName(c)}</p>
                              {c.phone ? <p className="truncate text-xs text-slate-500">{c.phone}</p> : null}
                            </div>
                            {isSelected ? <Check className="size-4 shrink-0 text-slate-900" /> : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : null}
              </div>
            </FormField>

            <FormField label="Billing month" required error={errors.period?.message}>
              <button
                type="button"
                onClick={() => {
                  setPickerYear(periodYear || currentYear);
                  setMonthPickerOpen(true);
                }}
                className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
              >
                <span className="tabular-nums">
                  {monthFormatter.format(new Date((periodYear || currentYear), (periodMonth || currentMonth) - 1, 1))}
                </span>
                <Calendar className="size-4 text-slate-400" />
              </button>
              {monthPickerOpen ? (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
                  onClick={() => setMonthPickerOpen(false)}
                >
                  <div
                    className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <button
                        type="button"
                        className="grid size-8 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
                        aria-label="Previous year"
                        onClick={() => setPickerYear((y) => y - 1)}
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      <span className="text-sm font-semibold tabular-nums text-slate-900">{pickerYear}</span>
                      <button
                        type="button"
                        className="grid size-8 place-items-center rounded-md text-slate-600 hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-30"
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
                        const isSelected = pickerYear === periodYear && m === periodMonth;
                        return (
                          <button
                            key={label}
                            type="button"
                            disabled={isFuture}
                            onClick={() => {
                              setValue('period', `${pickerYear}-${String(m).padStart(2, '0')}`, {
                                shouldValidate: true,
                              });
                              setMonthPickerOpen(false);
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
                  </div>
                </div>
              ) : null}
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
      </DialogContent>
    </Dialog>
  );
}
