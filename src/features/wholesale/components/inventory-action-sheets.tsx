import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FormField } from '@/components/form/form-field';
import { todayLocal } from '@/lib/utils';
import {
  useAddStock,
  useAdjustStock,
  useCarryForwardMilk,
  useCreateOpeningStock,
  useImportCollectionToStock,
  useMixMilk,
  useRecordWastage,
} from '../hooks';
import {
  addStockSchema,
  adjustStockSchema,
  carryForwardSchema,
  importCollectionSchema,
  openingStockSchema,
  wastageSchema,
  type AddStockInput,
  type AdjustStockInput,
  type CarryForwardInput,
  type ImportCollectionInput,
  type MilkBatch,
  type OpeningStockInput,
  type WastageInput,
} from '../schemas';

export type InventoryActionType =
  | 'opening'
  | 'add'
  | 'import'
  | 'mix'
  | 'carry_forward'
  | 'wastage'
  | 'adjust'
  | null;

interface ActionSheetsProps {
  activeAction: InventoryActionType;
  onClose: () => void;
  activeBatches: MilkBatch[];
}

export function InventoryActionSheets({ activeAction, onClose, activeBatches }: ActionSheetsProps) {
  return (
    <Sheet open={activeAction !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        {activeAction === 'opening' && <OpeningStockForm onSuccess={onClose} />}
        {activeAction === 'add' && <AddStockForm onSuccess={onClose} />}
        {activeAction === 'import' && <ImportCollectionForm onSuccess={onClose} />}
        {activeAction === 'mix' && <MixMilkForm batches={activeBatches} onSuccess={onClose} />}
        {activeAction === 'carry_forward' && <CarryForwardForm batches={activeBatches} onSuccess={onClose} />}
        {activeAction === 'wastage' && <WastageForm batches={activeBatches} onSuccess={onClose} />}
        {activeAction === 'adjust' && <AdjustStockForm batches={activeBatches} onSuccess={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function OpeningStockForm({ onSuccess }: { onSuccess: () => void }) {
  const mut = useCreateOpeningStock();
  const form = useForm<OpeningStockInput>({
    resolver: zodResolver(openingStockSchema) as any,
    defaultValues: { batchDate: todayLocal(), session: 'morning', milkType: 'cow', qtyLiters: 0 },
  });

  const onSubmit = form.handleSubmit((data) => {
    mut.mutate(data, { onSuccess });
  });

  return (
    <>
      <SheetHeader><SheetTitle>Opening Stock</SheetTitle></SheetHeader>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <FormField label="Date" error={form.formState.errors.batchDate?.message} required>
          <Input type="date" {...form.register('batchDate')} />
        </FormField>
        <FormField label="Session" error={form.formState.errors.session?.message} required>
          <Select {...form.register('session')}>
            <option value="morning">Morning</option>
            <option value="evening">Evening</option>
          </Select>
        </FormField>
        <FormField label="Milk Type" error={form.formState.errors.milkType?.message} required>
          <Select {...form.register('milkType')}>
            <option value="cow">Cow</option>
            <option value="buffalo">Buffalo</option>
            <option value="mixed">Mixed</option>
          </Select>
        </FormField>
        <FormField label="Quantity (Litres)" error={form.formState.errors.qtyLiters?.message} required>
          <Input type="number" step="0.001" {...form.register('qtyLiters')} />
        </FormField>
        <FormField label="Notes" error={form.formState.errors.notes?.message}>
          <Input {...form.register('notes')} placeholder="Optional notes" />
        </FormField>
        <Button type="submit" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? 'Saving...' : 'Record Opening Stock'}
        </Button>
      </form>
    </>
  );
}

function AddStockForm({ onSuccess }: { onSuccess: () => void }) {
  const mut = useAddStock();
  const form = useForm<AddStockInput>({
    resolver: zodResolver(addStockSchema) as any,
    defaultValues: { batchDate: todayLocal(), session: 'morning', milkType: 'cow', qtyLiters: 0 },
  });

  const onSubmit = form.handleSubmit((data) => {
    mut.mutate(data, { onSuccess });
  });

  return (
    <>
      <SheetHeader><SheetTitle>Add Daily Stock</SheetTitle></SheetHeader>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <FormField label="Date" error={form.formState.errors.batchDate?.message} required>
          <Input type="date" {...form.register('batchDate')} />
        </FormField>
        <FormField label="Session" error={form.formState.errors.session?.message} required>
          <Select {...form.register('session')}>
            <option value="morning">Morning</option>
            <option value="evening">Evening</option>
          </Select>
        </FormField>
        <FormField label="Milk Type" error={form.formState.errors.milkType?.message} required>
          <Select {...form.register('milkType')}>
            <option value="cow">Cow</option>
            <option value="buffalo">Buffalo</option>
            <option value="mixed">Mixed</option>
          </Select>
        </FormField>
        <FormField label="Quantity (Litres)" error={form.formState.errors.qtyLiters?.message} required>
          <Input type="number" step="0.001" {...form.register('qtyLiters')} />
        </FormField>
        <FormField label="Notes" error={form.formState.errors.notes?.message}>
          <Input {...form.register('notes')} placeholder="Optional notes" />
        </FormField>
        <Button type="submit" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? 'Adding...' : 'Add Stock'}
        </Button>
      </form>
    </>
  );
}

function ImportCollectionForm({ onSuccess }: { onSuccess: () => void }) {
  const mut = useImportCollectionToStock();
  const form = useForm<ImportCollectionInput>({
    resolver: zodResolver(importCollectionSchema) as any,
    defaultValues: { collectionId: '', milkType: 'cow' },
  });

  const onSubmit = form.handleSubmit((data) => {
    mut.mutate(data, { onSuccess });
  });

  return (
    <>
      <SheetHeader><SheetTitle>Import Confirmed Collection</SheetTitle></SheetHeader>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <FormField label="Confirmed Collection ID" error={form.formState.errors.collectionId?.message} required>
          <Input {...form.register('collectionId')} placeholder="UUID of confirmed collection" />
        </FormField>
        <FormField label="Explicit Milk Type" error={form.formState.errors.milkType?.message} required>
          <Select {...form.register('milkType')}>
            <option value="cow">Cow</option>
            <option value="buffalo">Buffalo</option>
            <option value="mixed">Mixed</option>
          </Select>
        </FormField>
        <FormField label="Notes" error={form.formState.errors.notes?.message}>
          <Input {...form.register('notes')} placeholder="Optional notes" />
        </FormField>
        <Button type="submit" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? 'Importing...' : 'Import to Stock'}
        </Button>
      </form>
    </>
  );
}

function MixMilkForm({ batches, onSuccess }: { batches: MilkBatch[]; onSuccess: () => void }) {
  const mut = useMixMilk();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [targetDate, setTargetDate] = useState(todayLocal());
  const [targetSession, setTargetSession] = useState<'morning' | 'evening'>('morning');
  const [resultingQty, setResultingQty] = useState('');
  const [notes, setNotes] = useState('');

  const sources = Object.entries(selected)
    .filter(([, qty]) => Number(qty) > 0)
    .map(([batchId, qty]) => ({ batchId, qtyLiters: Number(qty) }));
  const totalIn = sources.reduce((s, x) => s + x.qtyLiters, 0);
  const resNum = Number(resultingQty) || 0;
  const loss = totalIn > 0 && resNum > 0 ? Math.max(0, totalIn - resNum) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sources.length < 2 || resNum <= 0) return;
    mut.mutate(
      { sources, targetDate, targetSession, resultingQtyLiters: resNum, notes: notes || undefined },
      { onSuccess },
    );
  };

  return (
    <>
      <SheetHeader><SheetTitle>Mix Milk Batches</SheetTitle></SheetHeader>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">Select at least 2 source batches (Litres):</p>
          <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border p-2">
            {batches.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">
                  {b.batchDate} · {b.session} · {b.milkType} ({b.availableQtyLiters} L)
                </span>
                <Input
                  type="number"
                  step="0.001"
                  max={b.availableQtyLiters}
                  placeholder="0"
                  className="w-24"
                  value={selected[b.id] ?? ''}
                  onChange={(e) => setSelected((prev) => ({ ...prev, [b.id]: e.target.value }))}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Target Date" required>
            <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </FormField>
          <FormField label="Target Session" required>
            <Select value={targetSession} onChange={(e) => setTargetSession(e.target.value as 'morning' | 'evening')}>
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
            </Select>
          </FormField>
        </div>
        <FormField label={`Resulting Mixed Qty (L) — Input Total: ${totalIn.toFixed(3)} L`} required>
          <Input type="number" step="0.001" value={resultingQty} onChange={(e) => setResultingQty(e.target.value)} />
        </FormField>
        {loss > 0 && (
          <p className="text-xs text-amber-600">Mixing loss to be recorded: {loss.toFixed(3)} L</p>
        )}
        <FormField label="Notes">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
        </FormField>
        <Button type="submit" className="w-full" disabled={mut.isPending || sources.length < 2 || resNum <= 0}>
          {mut.isPending ? 'Mixing...' : 'Mix Milk'}
        </Button>
      </form>
    </>
  );
}

function CarryForwardForm({ batches, onSuccess }: { batches: MilkBatch[]; onSuccess: () => void }) {
  const mut = useCarryForwardMilk();
  const form = useForm<CarryForwardInput>({
    resolver: zodResolver(carryForwardSchema) as any,
    defaultValues: { sourceBatchId: batches[0]?.id ?? '', targetDate: todayLocal(), targetSession: 'evening', qtyLiters: 0 },
  });

  const onSubmit = form.handleSubmit((data) => mut.mutate(data, { onSuccess }));

  return (
    <>
      <SheetHeader><SheetTitle>Carry Forward Stock</SheetTitle></SheetHeader>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <FormField label="Source Batch" error={form.formState.errors.sourceBatchId?.message} required>
          <Select {...form.register('sourceBatchId')}>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchDate} · {b.session} · {b.milkType} ({b.availableQtyLiters} L)
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Target Date" error={form.formState.errors.targetDate?.message} required>
          <Input type="date" {...form.register('targetDate')} />
        </FormField>
        <FormField label="Target Session" error={form.formState.errors.targetSession?.message} required>
          <Select {...form.register('targetSession')}>
            <option value="morning">Morning</option>
            <option value="evening">Evening</option>
          </Select>
        </FormField>
        <FormField label="Quantity (Litres)" error={form.formState.errors.qtyLiters?.message} required>
          <Input type="number" step="0.001" {...form.register('qtyLiters')} />
        </FormField>
        <FormField label="Notes" error={form.formState.errors.notes?.message}>
          <Input {...form.register('notes')} />
        </FormField>
        <Button type="submit" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? 'Transferring...' : 'Carry Forward'}
        </Button>
      </form>
    </>
  );
}

function WastageForm({ batches, onSuccess }: { batches: MilkBatch[]; onSuccess: () => void }) {
  const mut = useRecordWastage();
  const form = useForm<WastageInput>({
    resolver: zodResolver(wastageSchema) as any,
    defaultValues: { batchId: batches[0]?.id ?? '', qtyLiters: 0, reason: '' },
  });

  const onSubmit = form.handleSubmit((data) => mut.mutate(data, { onSuccess }));

  return (
    <>
      <SheetHeader><SheetTitle>Record Wastage</SheetTitle></SheetHeader>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <FormField label="Batch" error={form.formState.errors.batchId?.message} required>
          <Select {...form.register('batchId')}>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchDate} · {b.session} · {b.milkType} ({b.availableQtyLiters} L)
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Wastage Quantity (Litres)" error={form.formState.errors.qtyLiters?.message} required>
          <Input type="number" step="0.001" {...form.register('qtyLiters')} />
        </FormField>
        <FormField label="Reason" error={form.formState.errors.reason?.message} required>
          <Input {...form.register('reason')} placeholder="e.g., Spoilage, spillage" />
        </FormField>
        <Button type="submit" variant="destructive" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? 'Recording...' : 'Record Wastage'}
        </Button>
      </form>
    </>
  );
}

function AdjustStockForm({ batches, onSuccess }: { batches: MilkBatch[]; onSuccess: () => void }) {
  const mut = useAdjustStock();
  const form = useForm<AdjustStockInput>({
    resolver: zodResolver(adjustStockSchema) as any,
    defaultValues: { batchId: batches[0]?.id ?? '', direction: 'in', qtyLiters: 0, reason: '' },
  });

  const onSubmit = form.handleSubmit((data) => mut.mutate(data, { onSuccess }));

  return (
    <>
      <SheetHeader><SheetTitle>Manual Stock Adjustment</SheetTitle></SheetHeader>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <FormField label="Batch" error={form.formState.errors.batchId?.message} required>
          <Select {...form.register('batchId')}>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchDate} · {b.session} · {b.milkType} ({b.availableQtyLiters} L)
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Direction" error={form.formState.errors.direction?.message} required>
          <Select {...form.register('direction')}>
            <option value="in">Increase (+)</option>
            <option value="out">Decrease (-)</option>
          </Select>
        </FormField>
        <FormField label="Quantity (Litres)" error={form.formState.errors.qtyLiters?.message} required>
          <Input type="number" step="0.001" {...form.register('qtyLiters')} />
        </FormField>
        <FormField label="Reason" error={form.formState.errors.reason?.message} required>
          <Input {...form.register('reason')} placeholder="Mandatory audit reason" />
        </FormField>
        <Button type="submit" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? 'Adjusting...' : 'Apply Adjustment'}
        </Button>
      </form>
    </>
  );
}
