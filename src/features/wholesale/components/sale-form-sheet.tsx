import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FormField } from '@/components/form/form-field';
import { todayLocal } from '@/lib/utils';
import { useCreateWholesaleSale, useUpdateDraftWholesaleSale, useWholesaleBuyers } from '../hooks';
import { createSaleSchema, type CreateSaleInput, type WholesaleSale } from '../schemas';

interface SaleFormSheetProps {
  open: boolean;
  onClose: () => void;
  sale?: WholesaleSale | null;
}

export function SaleFormSheet({ open, onClose, sale }: SaleFormSheetProps) {
  const isEdit = !!sale;
  const buyers = useWholesaleBuyers({ isActive: 'true', limit: 100 });
  const createMut = useCreateWholesaleSale();
  const updateMut = useUpdateDraftWholesaleSale(sale?.id ?? '');

  const form = useForm<CreateSaleInput>({
    resolver: zodResolver(createSaleSchema) as any,
    defaultValues: {
      buyerId: '',
      saleDate: todayLocal(),
      milkType: 'cow',
      requestedQtyLiters: 0,
      pricingMethod: 'per_liter',
      appliedRate: 0,
      appliedSnfRate: undefined,
      notes: '',
    },
  });

  const pricingMethod = form.watch('pricingMethod');

  useEffect(() => {
    if (sale) {
      form.reset({
        buyerId: sale.buyerId,
        saleDate: sale.saleDate,
        milkType: sale.milkType,
        requestedQtyLiters: Number(sale.requestedQtyLiters),
        pricingMethod: sale.pricingMethod,
        appliedRate: Number(sale.appliedRate),
        appliedSnfRate: sale.appliedSnfRate ? Number(sale.appliedSnfRate) : undefined,
        notes: sale.notes ?? '',
      });
    } else {
      form.reset({
        buyerId: buyers.data?.data[0]?.id ?? '',
        saleDate: todayLocal(),
        milkType: 'cow',
        requestedQtyLiters: 0,
        pricingMethod: 'per_liter',
        appliedRate: 0,
        appliedSnfRate: undefined,
        notes: '',
      });
    }
  }, [sale, open, form, buyers.data?.data]);

  const isPending = createMut.isPending || updateMut.isPending;

  const onSubmit = form.handleSubmit((data) => {
    const payload: CreateSaleInput = {
      buyerId: data.buyerId,
      saleDate: data.saleDate,
      milkType: data.milkType,
      requestedQtyLiters: data.requestedQtyLiters,
      pricingMethod: data.pricingMethod,
      appliedRate: data.appliedRate,
      ...(data.pricingMethod === 'fat_snf' && data.appliedSnfRate ? { appliedSnfRate: data.appliedSnfRate } : {}),
      ...(data.notes ? { notes: data.notes } : {}),
    };

    if (isEdit) {
      updateMut.mutate(payload, { onSuccess: onClose });
    } else {
      createMut.mutate(payload, { onSuccess: onClose });
    }
  });

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit Draft Wholesale Sale' : 'Create Wholesale Sale'}</SheetTitle>
        </SheetHeader>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <FormField label="Buyer" error={form.formState.errors.buyerId?.message} required>
            <Select {...form.register('buyerId')}>
              <option value="">Select active buyer</option>
              {(buyers.data?.data ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.phone})
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Sale Date" error={form.formState.errors.saleDate?.message} required>
              <Input type="date" {...form.register('saleDate')} />
            </FormField>
            <FormField label="Milk Type" error={form.formState.errors.milkType?.message} required>
              <Select {...form.register('milkType')}>
                <option value="cow">Cow</option>
                <option value="buffalo">Buffalo</option>
                <option value="mixed">Mixed</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Requested Quantity (Litres)" error={form.formState.errors.requestedQtyLiters?.message} required>
            <Input type="number" step="0.001" {...form.register('requestedQtyLiters')} />
          </FormField>
          <FormField label="Pricing Method" error={form.formState.errors.pricingMethod?.message} required>
            <Select {...form.register('pricingMethod')}>
              <option value="per_liter">Per Litre</option>
              <option value="per_kg">Per Kg</option>
              <option value="per_kg_fat">Per Kg FAT</option>
              <option value="fat_snf">FAT + SNF</option>
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Applied Rate (₹)" error={form.formState.errors.appliedRate?.message} required>
              <Input type="number" step="0.01" {...form.register('appliedRate')} />
            </FormField>
            {pricingMethod === 'fat_snf' && (
              <FormField label="Applied SNF Rate (₹)" error={form.formState.errors.appliedSnfRate?.message} required>
                <Input type="number" step="0.01" {...form.register('appliedSnfRate')} />
              </FormField>
            )}
          </div>
          <FormField label="Notes" error={form.formState.errors.notes?.message}>
            <Input {...form.register('notes')} placeholder="Optional notes" />
          </FormField>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Saving...' : isEdit ? 'Update Draft' : 'Create Draft Sale'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
