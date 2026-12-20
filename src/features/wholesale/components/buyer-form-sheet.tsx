import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FormField } from '@/components/form/form-field';
import { useCreateWholesaleBuyer, useUpdateWholesaleBuyer } from '../hooks';
import { createBuyerSchema, type CreateBuyerInput, type WholesaleBuyer } from '../schemas';

interface BuyerFormSheetProps {
  open: boolean;
  onClose: () => void;
  buyer?: WholesaleBuyer | null;
}

export function BuyerFormSheet({ open, onClose, buyer }: BuyerFormSheetProps) {
  const isEdit = !!buyer;
  const createMut = useCreateWholesaleBuyer();
  const updateMut = useUpdateWholesaleBuyer(buyer?.id ?? '');

  const form = useForm<CreateBuyerInput>({
    resolver: zodResolver(createBuyerSchema) as any,
    defaultValues: {
      name: '',
      phone: '',
      contactPerson: '',
      email: '',
      location: '',
      defaultPricingMethod: undefined,
      defaultRate: undefined,
      defaultSnfRate: undefined,
      notes: '',
    },
  });

  useEffect(() => {
    if (buyer) {
      form.reset({
        name: buyer.name,
        phone: buyer.phone,
        contactPerson: buyer.contactPerson ?? '',
        email: buyer.email ?? '',
        location: buyer.location ?? '',
        defaultPricingMethod: buyer.defaultPricingMethod ?? undefined,
        defaultRate: buyer.defaultRate ? Number(buyer.defaultRate) : undefined,
        defaultSnfRate: buyer.defaultSnfRate ? Number(buyer.defaultSnfRate) : undefined,
        notes: buyer.notes ?? '',
      });
    } else {
      form.reset({
        name: '',
        phone: '',
        contactPerson: '',
        email: '',
        location: '',
        defaultPricingMethod: undefined,
        defaultRate: undefined,
        defaultSnfRate: undefined,
        notes: '',
      });
    }
  }, [buyer, open, form]);

  const isPending = createMut.isPending || updateMut.isPending;

  const onSubmit = form.handleSubmit((data) => {
    const payload: CreateBuyerInput = {
      name: data.name,
      phone: data.phone,
      ...(data.contactPerson ? { contactPerson: data.contactPerson } : {}),
      ...(data.email ? { email: data.email } : {}),
      ...(data.location ? { location: data.location } : {}),
      ...(data.defaultPricingMethod ? { defaultPricingMethod: data.defaultPricingMethod } : {}),
      ...(data.defaultRate !== undefined && !Number.isNaN(data.defaultRate) ? { defaultRate: data.defaultRate } : {}),
      ...(data.defaultSnfRate !== undefined && !Number.isNaN(data.defaultSnfRate) ? { defaultSnfRate: data.defaultSnfRate } : {}),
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
          <SheetTitle>{isEdit ? 'Edit Wholesale Buyer' : 'Create Wholesale Buyer'}</SheetTitle>
        </SheetHeader>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <FormField label="Buyer Name" error={form.formState.errors.name?.message} required>
            <Input {...form.register('name')} placeholder="e.g., Amul Chilling Centre" />
          </FormField>
          <FormField label="Phone" error={form.formState.errors.phone?.message} required>
            <Input {...form.register('phone')} placeholder="10-digit phone number" />
          </FormField>
          <FormField label="Contact Person" error={form.formState.errors.contactPerson?.message}>
            <Input {...form.register('contactPerson')} placeholder="Optional" />
          </FormField>
          <FormField label="Email" error={form.formState.errors.email?.message}>
            <Input type="email" {...form.register('email')} placeholder="Optional" />
          </FormField>
          <FormField label="Location" error={form.formState.errors.location?.message}>
            <Input {...form.register('location')} placeholder="Optional" />
          </FormField>
          <FormField label="Default Pricing Method" error={form.formState.errors.defaultPricingMethod?.message}>
            <Select {...form.register('defaultPricingMethod')}>
              <option value="">None</option>
              <option value="per_liter">Per Litre</option>
              <option value="per_kg">Per Kg</option>
              <option value="per_kg_fat">Per Kg FAT</option>
              <option value="fat_snf">FAT + SNF</option>
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Default Rate (₹)" error={form.formState.errors.defaultRate?.message}>
              <Input type="number" step="0.01" {...form.register('defaultRate')} placeholder="Optional" />
            </FormField>
            <FormField label="Default SNF Rate (₹)" error={form.formState.errors.defaultSnfRate?.message}>
              <Input type="number" step="0.01" {...form.register('defaultSnfRate')} placeholder="Optional" />
            </FormField>
          </div>
          <FormField label="Notes" error={form.formState.errors.notes?.message}>
            <Input {...form.register('notes')} placeholder="Optional" />
          </FormField>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Buyer'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
