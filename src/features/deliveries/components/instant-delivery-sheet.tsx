import { usePermission } from '@/hooks/use-permission';
import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { customersApi } from '@/features/customers/api';
import { useDebounce } from '@/hooks/use-debounce';
import { queryKeys } from '@/lib/query-keys';
import { cn, formatCurrency, getId, getName, normalizeList, todayLocal } from '@/lib/utils';
import type { Customer } from '@/types/customer';
import type { Product, ProductVariant } from '@/types/product';
import { effectivePrice, variantKey } from '@/types/product';
import { deliveriesApi } from '../api';
import { useRecordInstantDelivery } from '../hooks';

interface InstantDeliveryItem {
  key: string;
  productId: string;
  variantId?: string;
  productName: string;
  variantLabel?: string;
  unit?: string | null;
  quantity: number;
  catalogPrice: number;
  unitPrice: number;
}

interface VariantOption {
  variant: ProductVariant;
  key: string;
}

function getVariantOptions(product: Product | undefined): VariantOption[] {
  if (!product?.variants) return [];
  return product.variants
    .map((variant, index) => ({ variant, key: variantKey(variant, index) }))
    .filter(({ variant }) => variant.isAvailable !== false && Boolean(variant.id || variant._id));
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function InstantDeliverySheet({
  open,
  onOpenChange,
  defaultDate,
  defaultSlot,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: string;
  defaultSlot?: 'morning' | 'evening';
}) {
  const recordMutation = useRecordInstantDelivery();

  // Customer state
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>('existing');
  const [customerSearch, setCustomerSearch] = useState('');
  const debouncedSearch = useDebounce(customerSearch, 250);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');

  // Delivery meta
  const [deliveryDate, setDeliveryDate] = useState(defaultDate || todayLocal());
  const [deliverySlot, setDeliverySlot] = useState<'morning' | 'evening' | ''>(defaultSlot ?? '');
  const [notes, setNotes] = useState('');

  // Product adder state
  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [items, setItems] = useState<InstantDeliveryItem[]>([]);

  // Pricing & payment state
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMode, setPaymentMode] = useState<'pay_at_delivery' | 'subscription_ledger' | 'prepaid'>('pay_at_delivery');
  const canCollect = usePermission('collection.record');
  const [paymentSelected, setCollectPaymentNow] = useState(false);
  const collectPaymentNow = canCollect && paymentSelected;
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAmountDirty, setPaymentAmountDirty] = useState(false);
  const [paymentRef, setPaymentRef] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDeliveryDate(defaultDate || todayLocal());
      setDeliverySlot(defaultSlot ?? '');
    }
  }, [open, defaultDate, defaultSlot]);

  const customersQuery = useQuery({
    queryKey: ['customers', 'instant-search', debouncedSearch],
    queryFn: () =>
      customersApi.list({
        search: debouncedSearch || undefined,
        limit: 8,
        isActive: true,
      }),
    enabled: open && customerMode === 'existing' && !selectedCustomer,
    placeholderData: keepPreviousData,
  });

  const productsQuery = useQuery({
    queryKey: queryKeys.products.list({ lite: true }),
    queryFn: async () => {
      const res = await deliveriesApi.productsLite();
      return normalizeList<Product>(res, ['products']).items;
    },
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const products = useMemo(
    () => (productsQuery.data ?? []).filter((p) => p.isAvailable !== false),
    [productsQuery.data],
  );
  const selectedProduct = products.find((p) => getId(p) === productId);
  const variantOptions = getVariantOptions(selectedProduct);
  const hasVariants = (selectedProduct?.variants?.length ?? 0) > 0;
  const hasNoAvailableVariants = hasVariants && variantOptions.length === 0;
  const selectedVariant = variantOptions.find((o) => o.key === variantId)?.variant;

  const draftQty = Number(quantity);
  const draftPrice = Number(unitPrice);
  const draftLineTotal =
    Number.isFinite(draftQty) && draftQty > 0 && Number.isFinite(draftPrice) && draftPrice >= 0
      ? round2(draftQty * draftPrice)
      : 0;

  const subtotal = useMemo(
    () => round2(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)),
    [items],
  );

  const discountAmount = useMemo(() => {
    const raw = Number(discountValue);
    if (!Number.isFinite(raw) || raw <= 0 || subtotal <= 0) return 0;
    if (discountType === 'percent') {
      return round2(Math.min(subtotal, (subtotal * Math.min(raw, 100)) / 100));
    }
    return round2(Math.min(subtotal, raw));
  }, [discountType, discountValue, subtotal]);

  const finalTotal = useMemo(() => round2(Math.max(0, subtotal - discountAmount)), [subtotal, discountAmount]);

  const resetForm = () => {
    setCustomerMode('existing');
    setCustomerSearch('');
    setSelectedCustomer(null);
    setNewName('');
    setNewPhone('');
    setNewAddress('');
    setDeliveryDate(defaultDate || todayLocal());
    setDeliverySlot(defaultSlot ?? '');
    setNotes('');
    setProductId('');
    setVariantId('');
    setQuantity('1');
    setUnitPrice('');
    setItems([]);
    setDiscountType('flat');
    setDiscountValue('');
    setPaymentMode('pay_at_delivery');
    setCollectPaymentNow(false);
    setPaymentMethod('cash');
    setPaymentAmount('');
    setPaymentAmountDirty(false);
    setPaymentRef('');
    setFormError(null);
  };

  const handleProductChange = (id: string) => {
    setProductId(id);
    setFormError(null);
    const product = products.find((p) => getId(p) === id);
    const options = getVariantOptions(product);
    const defaultVar = options.find(({ variant }) => variant.isDefault) ?? options[0];
    setVariantId(defaultVar?.key ?? '');
    const price = defaultVar
      ? effectivePrice(defaultVar.variant)
      : product?.basePrice ?? product?.price;
    setUnitPrice(price != null ? String(price) : '');
  };

  const handleVariantChange = (key: string) => {
    setVariantId(key);
    const opt = variantOptions.find((o) => o.key === key);
    if (opt) {
      setUnitPrice(String(effectivePrice(opt.variant)));
    }
  };

  const handleAddItem = () => {
    if (!selectedProduct) {
      setFormError('Select a product to add');
      return;
    }
    if (hasNoAvailableVariants) {
      setFormError('No available variants for this product');
      return;
    }
    if (hasVariants && !selectedVariant) {
      setFormError('Select a product variant');
      return;
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Enter a valid quantity');
      return;
    }
    const price = Number(unitPrice);
    if (!Number.isFinite(price) || price < 0) {
      setFormError('Enter a valid unit price');
      return;
    }

    const catalogPrice = selectedVariant
      ? effectivePrice(selectedVariant)
      : Number(selectedProduct.basePrice ?? selectedProduct.price ?? price);

    const baseKey = `${getId(selectedProduct)}:${selectedVariant?.id ?? selectedVariant?._id ?? 'base'}`;
    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.key.startsWith(`${baseKey}:`) && i.unitPrice === round2(price),
      );
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: round2(item.quantity + qty) } : item,
        );
      }
      return [
        ...prev,
        {
          key: `${baseKey}:${Date.now()}`,
          productId: getId(selectedProduct),
          variantId: selectedVariant ? String(selectedVariant.id ?? selectedVariant._id ?? '') : undefined,
          productName: getName(selectedProduct),
          variantLabel: selectedVariant?.label || undefined,
          unit: selectedVariant?.unit ?? selectedProduct.unit ?? null,
          quantity: qty,
          catalogPrice: round2(catalogPrice),
          unitPrice: round2(price),
        },
      ];
    });

    setProductId('');
    setVariantId('');
    setQuantity('1');
    setUnitPrice('');
    setFormError(null);
  };

  const handleSubmit = async () => {
    setFormError(null);

    if (customerMode === 'existing' && !selectedCustomer) {
      setFormError('Please select a customer');
      return;
    }
    if (customerMode === 'new') {
      if (!newName.trim()) {
        setFormError('Please enter the new customer name');
        return;
      }
      if (newPhone.trim() && !/^[6-9]\d{9}$/.test(newPhone.trim())) {
        setFormError('Enter a valid 10-digit mobile number or leave it blank');
        return;
      }
    }
    if (items.length === 0) {
      setFormError('Add at least one product item');
      return;
    }

    const ratio = subtotal > 0 ? finalTotal / subtotal : 1;
    const payloadItems = items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId || undefined,
      productName: item.productName,
      variantLabel: item.variantLabel,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: round2(item.unitPrice * ratio),
      deliveredQuantity: item.quantity,
      status: 'delivered' as const,
    }));

    const parsedPayAmount = paymentAmountDirty && paymentAmount ? Number(paymentAmount) : finalTotal;
    if (collectPaymentNow && (!Number.isFinite(parsedPayAmount) || parsedPayAmount <= 0)) {
      setFormError('Enter a valid payment amount');
      return;
    }

    const discountNote =
      discountAmount > 0 ? `Discount applied: ${formatCurrency(discountAmount)}` : '';
    const combinedNotes = [notes.trim(), discountNote].filter(Boolean).join(' | ') || undefined;

    await recordMutation.mutateAsync({
      customerId: customerMode === 'existing' ? selectedCustomer!.id : undefined,
      newCustomer:
        customerMode === 'new'
          ? {
              name: newName.trim(),
              phone: newPhone.trim() || undefined,
              address: newAddress.trim() || undefined,
            }
          : undefined,
      deliveryDate,
      deliverySlot: deliverySlot || undefined,
      items: payloadItems,
      paymentMode,
      notes: combinedNotes,
      paymentReceived: collectPaymentNow
        ? {
            amount: round2(parsedPayAmount),
            paymentMethod,
            paymentRef: paymentRef.trim() || undefined,
          }
        : undefined,
    });

    resetForm();
    onOpenChange(false);
  };

  const customerList = customersQuery.data?.items ?? [];

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="flex h-[100dvh] w-full flex-col gap-0 p-0 sm:h-full sm:max-w-xl"
      >
        <SheetHeader className="shrink-0 border-b px-4 py-3.5 sm:px-5 sm:py-4">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Zap className="h-4 w-4 text-amber-500" />
            Instant Delivery
          </SheetTitle>
          <SheetDescription className="text-xs">
            Record a walk-in or ad-hoc delivery for an existing or new customer.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:space-y-5 sm:px-5">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Customer Section */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                1. Customer
              </Label>
              <div className="grid w-full grid-cols-2 rounded-lg border bg-muted/40 p-0.5 sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerMode('existing');
                    setFormError(null);
                  }}
                  className={cn(
                    'flex min-h-[34px] items-center justify-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                    customerMode === 'existing'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Users className="h-3.5 w-3.5" />
                  Existing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerMode('new');
                    setSelectedCustomer(null);
                    setFormError(null);
                  }}
                  className={cn(
                    'flex min-h-[34px] items-center justify-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                    customerMode === 'new'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  New Customer
                </button>
              </div>
            </div>

            {customerMode === 'existing' ? (
              selectedCustomer ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border bg-primary/5 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">{selectedCustomer.name}</span>
                      <Badge variant="secondary" className="shrink-0 text-[10px]">
                        Selected
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {[selectedCustomer.phone, selectedCustomer.areaName].filter(Boolean).join(' • ') ||
                        'No phone'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 shrink-0"
                    onClick={() => setSelectedCustomer(null)}
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search by name or 10-digit phone..."
                      className="h-10 pl-8"
                    />
                  </div>
                  <div className="max-h-44 divide-y overflow-y-auto rounded-lg border">
                    {customersQuery.isLoading ? (
                      <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Searching customers...
                      </div>
                    ) : customerList.length === 0 ? (
                      <p className="p-3 text-xs text-muted-foreground">
                        No matching customers found. Switch to &ldquo;New Customer&rdquo; to create one.
                      </p>
                    ) : (
                      customerList.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCustomer(c)}
                          className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60 active:bg-muted"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-medium">{c.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {[c.phone, c.areaName].filter(Boolean).join(' • ') || 'Walk-in'}
                            </p>
                          </div>
                          <Check className="h-4 w-4 shrink-0 text-muted-foreground/40" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 gap-2.5 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="instant-cust-name" className="text-xs">
                    Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="instant-cust-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Customer name"
                    className="mt-1 h-10"
                  />
                </div>
                <div>
                  <Label htmlFor="instant-cust-phone" className="text-xs">
                    Phone (optional)
                  </Label>
                  <Input
                    id="instant-cust-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={10}
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="mt-1 h-10"
                  />
                </div>
                <div>
                  <Label htmlFor="instant-cust-address" className="text-xs">
                    Address (optional)
                  </Label>
                  <Input
                    id="instant-cust-address"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="House / street / landmark"
                    className="mt-1 h-10"
                  />
                </div>
              </div>
            )}
          </section>

          <Separator />

          {/* 2. Products Section */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              2. Products &amp; Pricing
            </Label>

            <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Product</Label>
                  <Select
                    value={productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="mt-1 h-10"
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={getId(p)} value={getId(p)}>
                        {getName(p)}
                      </option>
                    ))}
                  </Select>
                </div>

                {hasVariants && (
                  <div>
                    <Label className="text-xs">Variant</Label>
                    <Select
                      value={variantId}
                      onChange={(e) => handleVariantChange(e.target.value)}
                      disabled={hasNoAvailableVariants}
                      className="mt-1 h-10"
                    >
                      <option value="">
                        {hasNoAvailableVariants ? 'No variants available' : 'Select variant...'}
                      </option>
                      {variantOptions.map(({ variant, key }) => (
                        <option key={key} value={key}>
                          {variant.label || variant.unit || 'Variant'} —{' '}
                          {formatCurrency(effectivePrice(variant))}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div>
                  <Label className="text-xs">Qty</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0.1"
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 h-10"
                  />
                </div>
                <div>
                  <Label className="text-xs">Unit Price (₹)</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 h-10"
                  />
                </div>
                <div className="col-span-2 flex items-end justify-between gap-2 sm:col-span-1">
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-10 w-full"
                    disabled={!selectedProduct || hasNoAvailableVariants}
                    onClick={handleAddItem}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add{draftLineTotal > 0 ? ` (${formatCurrency(draftLineTotal)})` : ''}
                  </Button>
                </div>
              </div>
            </div>

            {items.length > 0 && (
              <div className="divide-y rounded-lg border">
                {items.map((item) => {
                  const isCustomPrice = item.unitPrice !== item.catalogPrice;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col gap-2 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-medium">{item.productName}</span>
                          {item.variantLabel && (
                            <Badge variant="outline" className="text-[10px]">
                              {item.variantLabel}
                            </Badge>
                          )}
                          {isCustomPrice && (
                            <Badge variant="secondary" className="text-[10px]">
                              Custom
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(item.unitPrice)} × {item.quantity}
                          {item.unit ? ` ${item.unit}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 sm:justify-end">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Decrease quantity"
                            className="h-8 w-8"
                            onClick={() =>
                              setItems((prev) =>
                                prev.map((i) =>
                                  i.key === item.key
                                    ? { ...i, quantity: Math.max(0.5, round2(i.quantity - 1)) }
                                    : i,
                                ),
                              )
                            }
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <span className="w-8 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Increase quantity"
                            className="h-8 w-8"
                            onClick={() =>
                              setItems((prev) =>
                                prev.map((i) =>
                                  i.key === item.key
                                    ? { ...i, quantity: round2(i.quantity + 1) }
                                    : i,
                                ),
                              )
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="min-w-[64px] text-right text-sm font-semibold tabular-nums">
                            {formatCurrency(round2(item.quantity * item.unitPrice))}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove item"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setItems((prev) => prev.filter((i) => i.key !== item.key))}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <Separator />

          {/* 3. Discount, Payment & Details */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              3. Delivery &amp; Payment
            </Label>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Delivery Date</Label>
                <Input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="mt-1 h-10"
                />
              </div>
              <div>
                <Label className="text-xs">Slot (optional)</Label>
                <Select
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value as 'morning' | 'evening' | '')}
                  className="mt-1 h-10"
                >
                  <option value="">Any / Walk-in</option>
                  <option value="morning">Morning</option>
                  <option value="evening">Evening</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <Label className="text-xs">Discount</Label>
                <div className="mt-1 flex gap-1.5">
                  <Select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'flat' | 'percent')}
                    className="h-10 w-16 shrink-0"
                  >
                    <option value="flat">₹</option>
                    <option value="percent">%</option>
                  </Select>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder="0"
                    className="h-10"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Payment Mode</Label>
                <Select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value as 'pay_at_delivery' | 'subscription_ledger' | 'prepaid',
                    )
                  }
                  className="mt-1 h-10"
                >
                  <option value="pay_at_delivery">Pay at Delivery</option>
                  <option value="subscription_ledger">Customer Ledger</option>
                  <option value="prepaid">Prepaid</option>
                </Select>
              </div>
            </div>

            {items.length > 0 && (
              <div className="space-y-1 rounded-lg border bg-muted/20 px-3 py-2.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-1 text-sm font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCurrency(finalTotal)}</span>
                </div>
              </div>
            )}

            {canCollect && <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
              <label className="flex min-h-[28px] cursor-pointer items-center gap-2.5 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={collectPaymentNow}
                  onChange={(e) => {
                    setCollectPaymentNow(e.target.checked);
                    if (e.target.checked && !paymentAmountDirty) {
                      setPaymentAmount(String(finalTotal));
                    }
                  }}
                  className="h-4 w-4 rounded border-input"
                />
                Record payment received now
              </label>

              {collectPaymentNow && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div>
                    <Label className="text-xs">Amount (₹)</Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="any"
                      value={paymentAmountDirty ? paymentAmount : String(finalTotal)}
                      onChange={(e) => {
                        setPaymentAmountDirty(true);
                        setPaymentAmount(e.target.value);
                      }}
                      placeholder={String(finalTotal)}
                      className="mt-1 h-10"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Method</Label>
                    <Select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="mt-1 h-10"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </Select>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <Label className="text-xs">Ref (optional)</Label>
                    <Input
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="UTR / ref"
                      className="mt-1 h-10"
                    />
                  </div>
                </div>
              )}
            </div>}

            <div>
              <Label className="text-xs">Notes (optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any delivery notes..."
                rows={2}
                className="mt-1"
              />
            </div>
          </section>
        </div>

        <SheetFooter className="shrink-0 border-t bg-background px-4 py-3 sm:px-5">
          <div className="flex w-full items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                {items.length} {items.length === 1 ? 'item' : 'items'}
                {discountAmount > 0 ? ` • Saved ${formatCurrency(discountAmount)}` : ''}
              </p>
              <p className="text-lg font-bold tabular-nums leading-tight">
                {formatCurrency(finalTotal)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => onOpenChange(false)}
                disabled={recordMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="h-11 px-4"
                onClick={handleSubmit}
                disabled={recordMutation.isPending || items.length === 0}
              >
                {recordMutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Recording...
                  </>
                ) : (
                  'Record Delivery'
                )}
              </Button>
            </div>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
