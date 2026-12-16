import { inr } from '@/lib/utils';

export type PlacedOrder = {
  orderNo: string;
  total: number;
  whatsappUrl: string;
  paymentUrl: string;
};

export default function OrderConfirmation({ order }: { order: PlacedOrder }) {
  return (
    <div className="space-y-4 p-5" role="status">
      <h2 className="text-xl font-bold text-wine-900">Order placed</h2>
      <p className="text-sm text-stone-700">Order ID: <strong>{order.orderNo}</strong></p>
      <p className="text-sm text-stone-700">Total: <strong>{inr(order.total)}</strong>. Payment is not yet confirmed.</p>
      <p className="text-sm text-stone-700">If your payment app or WhatsApp did not open, use the links below. Please do not place the order again.</p>
      <a href={order.paymentUrl} className="btn btn-primary w-full">Open UPI payment</a>
      <a href={order.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline w-full">Open WhatsApp confirmation</a>
    </div>
  );
}
