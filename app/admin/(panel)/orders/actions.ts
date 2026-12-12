'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { done, fail } from '@/lib/flash';
import { ORDER_STATUSES, PAY_METHODS, PAY_STATUSES } from '@/lib/orders';

const uuid = z.string().uuid();
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

function refresh(id: string) {
  revalidatePath('/admin', 'layout');
  revalidatePath('/my-orders');
  return `/admin/orders/${id}`;
}

export async function updateOrderStatus(fd: FormData) {
  const admin = await requireAdmin('orders');
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) fail('/admin/orders', 'Invalid order.');
  const path = `/admin/orders/${id.data}`;
  const status = str(fd, 'status');
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) fail(path, 'Invalid status.');
  const note = str(fd, 'note').slice(0, 300);

  const supabase = db();
  const { data: order } = await supabase.from('orders').select('id, status, order_items(product_id, qty)').eq('id', id.data).maybeSingle();
  if (!order) fail('/admin/orders', 'Order not found.');
  if (order.status === status && !note) fail(path, 'The order is already in that status.');

  const { error } = await supabase.from('orders').update({ status }).eq('id', order.id);
  if (error) fail(path, 'Could not update the order.');
  await supabase.from('order_status_history').insert({ order_id: order.id, status, note: note || null, changed_by: admin.user.phone });

  // Stock is reserved once an order is confirmed and released if it is cancelled afterwards.
  const reserved = (s: string) => s !== 'pending' && s !== 'cancelled';
  const delta = !reserved(order.status) && reserved(status) ? -1 : reserved(order.status) && !reserved(status) ? 1 : 0;
  if (delta !== 0) {
    for (const item of (order.order_items ?? []) as { product_id: string | null; qty: number }[]) {
      if (!item.product_id) continue;
      const { data: p } = await supabase.from('products').select('stock').eq('id', item.product_id).maybeSingle();
      if (p) await supabase.from('products').update({ stock: Math.max(0, p.stock + delta * item.qty) }).eq('id', item.product_id);
    }
  }
  done(refresh(order.id), 'Order status updated.');
}

export async function updateOrderDetails(fd: FormData) {
  await requireAdmin('orders');
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) fail('/admin/orders', 'Invalid order.');
  const path = `/admin/orders/${id.data}`;
  const date = str(fd, 'delivery_date');
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(path, 'Invalid delivery date.');
  const { error } = await db()
    .from('orders')
    .update({
      delivery_date: date || null,
      address: str(fd, 'address').slice(0, 500) || null,
      notes: str(fd, 'notes').slice(0, 500) || null,
    })
    .eq('id', id.data);
  if (error) fail(path, 'Could not save the details.');
  done(refresh(id.data), 'Delivery details saved.');
}

const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? '').trim() === '' ? 0 : v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
};

export async function savePayment(fd: FormData) {
  await requireAdmin('orders');
  const id = uuid.safeParse(str(fd, 'order_id'));
  if (!id.success) fail('/admin/orders', 'Invalid order.');
  const path = `/admin/orders/${id.data}`;
  const supabase = db();

  const { data: order } = await supabase.from('orders').select('id, total').eq('id', id.data).maybeSingle();
  if (!order) fail('/admin/orders', 'Order not found.');
  const total = Number(order.total);

  const method = str(fd, 'method');
  if (method && !(PAY_METHODS as readonly string[]).includes(method)) fail(path, 'Invalid payment method.');
  let status = str(fd, 'status');
  if (!(PAY_STATUSES as readonly string[]).includes(status)) fail(path, 'Invalid payment status.');

  let paid = num(fd.get('amount_paid'));
  const refund = num(fd.get('refund_amount'));
  if (Number.isNaN(paid) || Number.isNaN(refund)) fail(path, 'Amounts must be valid positive numbers.');
  if (status === 'paid' && paid < total) paid = total;
  if (paid > total) fail(path, `Amount paid cannot be more than the order total (₹${total}).`);
  if (refund > paid) fail(path, 'Refund cannot be more than the amount paid.');
  if (status === 'refunded' && refund === 0) fail(path, 'Enter the refunded amount.');

  const paidDate = str(fd, 'paid_at');
  let paid_at: string | null = null;
  if (paidDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paidDate)) fail(path, 'Invalid payment date.');
    paid_at = new Date(paidDate + 'T12:00:00+05:30').toISOString();
  } else if (paid > 0) {
    paid_at = new Date().toISOString();
  }

  const patch: Record<string, unknown> = {
    order_id: order.id,
    method: method || null,
    status,
    amount_paid: paid,
    refund_amount: refund,
    reference_no: str(fd, 'reference_no').slice(0, 80) || null,
    paid_at,
    notes: str(fd, 'notes').slice(0, 500) || null,
  };

  // optional payment-proof screenshot -> PRIVATE bucket
  const proof = fd.get('proof');
  if (proof instanceof File && proof.size > 0) {
    const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' } as Record<string, string>)[proof.type];
    if (!ext) fail(path, 'Proof must be a JPG, PNG, WebP or PDF file.');
    if (proof.size > 5 * 1024 * 1024) fail(path, 'Proof file is too large (max 5 MB).');
    const key = `${order.id}/${randomUUID()}.${ext}`;
    const up = await supabase.storage.from('payment-proofs').upload(key, Buffer.from(await proof.arrayBuffer()), { contentType: proof.type });
    if (up.error) fail(path, 'Could not upload the proof file.');
    const { data: old } = await supabase.from('payments').select('proof_url').eq('order_id', order.id).maybeSingle();
    if (old?.proof_url) await supabase.storage.from('payment-proofs').remove([old.proof_url]);
    patch.proof_url = key;
  }
  if (str(fd, 'remove_proof') === '1' && !patch.proof_url) {
    const { data: old } = await supabase.from('payments').select('proof_url').eq('order_id', order.id).maybeSingle();
    if (old?.proof_url) await supabase.storage.from('payment-proofs').remove([old.proof_url]);
    patch.proof_url = null;
  }

  const { error } = await supabase.from('payments').upsert(patch, { onConflict: 'order_id' });
  if (error) {
    console.error('[savePayment]', error);
    fail(path, 'Could not save the payment details.');
  }
  done(refresh(order.id), 'Payment details saved.');
}

/** One-tap "payment received": marks the full amount as paid. */
export async function markPaymentReceived(fd: FormData) {
  await requireAdmin('orders');
  const id = uuid.safeParse(str(fd, 'order_id'));
  if (!id.success) fail('/admin/orders', 'Invalid order.');
  const path = `/admin/orders/${id.data}`;
  const supabase = db();
  const { data: order } = await supabase.from('orders').select('id, total').eq('id', id.data).maybeSingle();
  if (!order) fail('/admin/orders', 'Order not found.');
  const method = str(fd, 'method');
  const patch: Record<string, unknown> = {
    order_id: order.id,
    status: 'paid',
    amount_paid: order.total,
    refund_amount: 0,
    paid_at: new Date().toISOString(),
  };
  if ((PAY_METHODS as readonly string[]).includes(method)) patch.method = method;
  const { error } = await supabase.from('payments').upsert(patch, { onConflict: 'order_id' });
  if (error) fail(path, 'Could not record the payment.');
  done(refresh(order.id), 'Payment marked as received.');
}
