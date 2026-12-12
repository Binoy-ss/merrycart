import { getAdmin } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { buildOrdersQuery, filtersFromParams, itemsSummary, METHOD_LABEL, PAY_LABEL, STATUS_LABEL } from '@/lib/orders';
import { csvResponse } from '@/lib/csv';
import { first, formatDate, formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'orders')) return new Response('Forbidden', { status: 403 });

  const url = new URL(req.url);
  const sp: Record<string, string> = {};
  url.searchParams.forEach((v, k) => (sp[k] = v));
  const { data, error } = await buildOrdersQuery(filtersFromParams(sp)).limit(5000);
  if (error) return new Response('Export failed', { status: 500 });

  const rows: (string | number | null)[][] = [
    ['Order ID', 'Date', 'Customer', 'Phone', 'Products', 'Qty', 'Amount (INR)', 'Order status', 'Payment status', 'Payment method', 'Amount paid', 'Balance', 'Payment ref', 'Delivery date', 'Address'],
  ];
  for (const o of (data ?? []) as any[]) {
    const pay = first<any>(o.payments);
    const items = (o.order_items ?? []) as any[];
    const paid = Number(pay?.amount_paid ?? 0);
    rows.push([
      o.order_no,
      formatDateTime(o.created_at),
      o.customer_name,
      o.customer_phone,
      itemsSummary(items),
      items.reduce((s, i) => s + i.qty, 0),
      Number(o.total),
      STATUS_LABEL[o.status],
      PAY_LABEL[pay?.status ?? 'unpaid'],
      pay?.method ? METHOD_LABEL[pay.method] : '',
      paid,
      Math.max(0, Number(o.total) - paid),
      pay?.reference_no ?? '',
      o.delivery_date ? formatDate(o.delivery_date) : '',
      o.address ?? '',
    ]);
  }
  return csvResponse(rows, `orders-${new Date().toISOString().slice(0, 10)}.csv`);
}
