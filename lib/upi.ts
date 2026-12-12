export const MERCART_UPI_ID = 'binoyss@ybl';

export function buildUpiPaymentUrl(params: {
  amount: number;
  orderNo: string;
  payeeName?: string;
}) {
  const amount = params.amount.toFixed(2);
  const query = new URLSearchParams({
    pa: MERCART_UPI_ID,
    pn: params.payeeName || 'Merrycart',
    tr: params.orderNo,
    tn: `Merry Cart order ${params.orderNo}`,
    am: amount,
    cu: 'INR',
  });
  return `upi://pay?${query.toString()}`;
}
