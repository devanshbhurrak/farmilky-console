import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FormField } from '@/components/form/form-field';
import { todayLocal } from '@/lib/utils';
import { useRecordBuyerPayment } from '../hooks';
import { recordBuyerPaymentSchema, type RecordBuyerPaymentInput } from '../schemas';

interface BuyerPaymentSheetProps {
  open: boolean;
  onClose: () => void;
  buyerId: string;
  buyerName: string;
}

export function BuyerPaymentSheet({ open, onClose, buyerId, buyerName }: BuyerPaymentSheetProps) {
  const mut = useRecordBuyerPayment(buyerId);
  const idempotencyKeyRef = useRef<string>('');

  const form = useForm<RecordBuyerPaymentInput>({
    resolver: zodResolver(recordBuyerPaymentSchema) as any,
    defaultValues: {
      paymentDate: todayLocal(),
      amount: 0,
      paymentMethod: 'cash',
      paymentRef: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      idempotencyKeyRef.current = crypto.randomUUID();
      form.reset({
        paymentDate: todayLocal(),
        amount: 0,
        paymentMethod: 'cash',
        paymentRef: '',
        notes: '',
      });
    }
  }, [open, form]);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    void form.handleSubmit((data) => {
      const payload: RecordBuyerPaymentInput = {
        paymentDate: data.paymentDate,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        ...(data.paymentRef ? { paymentRef: data.paymentRef } : {}),
        ...(data.notes ? { notes: data.notes } : {}),
      };

      mut.mutate(
        { input: payload, idempotencyKey: idempotencyKeyRef.current },
        { onSuccess: onClose },
      );
    })(e);
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Record Payment — {buyerName}</SheetTitle>
        </SheetHeader>
        <p className="mt-2 text-xs text-muted-foreground">
          Recorded payments are added as buyer credit and can be allocated to receivables via Allocate Advance.
        </p>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <FormField label="Payment Date" error={form.formState.errors.paymentDate?.message} required>
            <Input type="date" {...form.register('paymentDate')} />
          </FormField>
          <FormField label="Amount (₹)" error={form.formState.errors.amount?.message} required>
            <Input type="number" step="0.01" {...form.register('amount')} />
          </FormField>
          <FormField label="Payment Method" error={form.formState.errors.paymentMethod?.message} required>
            <Select {...form.register('paymentMethod')}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
              <option value="online">Online</option>
              <option value="COD">COD</option>
            </Select>
          </FormField>
          <FormField label="Payment Reference" error={form.formState.errors.paymentRef?.message}>
            <Input {...form.register('paymentRef')} placeholder="UTR / Cheque / Ref # (optional)" />
          </FormField>
          <FormField label="Notes" error={form.formState.errors.notes?.message}>
            <Input {...form.register('notes')} placeholder="Optional notes" />
          </FormField>
          <Button type="submit" className="w-full" disabled={mut.isPending}>
            {mut.isPending ? 'Recording...' : 'Record Payment'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
