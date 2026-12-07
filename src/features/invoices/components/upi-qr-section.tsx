import { Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { upiPaymentUrl } from '../api';

export function UpiQrSection({ invoiceId, amount }: { invoiceId: string; amount: number }) {
  const paymentUrl = upiPaymentUrl(invoiceId);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(paymentUrl);
      toast.success('Payment link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Pay via UPI</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-3 p-4">
        <p className="text-lg font-semibold tabular-nums text-slate-900">{formatCurrency(amount)}</p>
        <div className="rounded-xl border border-slate-100 bg-white p-2.5">
          <QRCodeSVG value={paymentUrl} size={184} aria-label="UPI payment QR code" />
        </div>
        <p className="text-center text-xs text-slate-500">Scan to open payment page</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="h-8 w-full gap-1.5 text-xs"
        >
          <Copy className="size-3.5" />
          <span>Copy payment link</span>
        </Button>
      </CardContent>
    </Card>
  );
}
