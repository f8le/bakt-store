import type { SupabaseClient } from '@supabase/supabase-js';
import { formatSAR } from '@/lib/format';

export type OrderAmounts = { id: string; subtotal_halalas: number; discount_halalas: number; total_halalas: number; coupon_code: string | null };

/** عناصر الطلب والمجموع. sb عميل المستخدم (RLS) أو الأدمن */
export default async function OrderSummary({ sb, order }: { sb: SupabaseClient; order: OrderAmounts }) {
  const { data: items } = await sb.from('order_items').select('product_name,quantity,unit_price_halalas,line_total_halalas').eq('order_id', order.id).order('product_name');
  return (
    <div className="space-y-2 text-sm">
      <ul className="divide-y divide-neutral-200">
        {(items ?? []).map((it, i) => (
          <li key={i} className="flex items-baseline justify-between gap-3 py-2">
            <span><span className="font-semibold">{it.product_name}</span> <span className="text-neutral-500">× {it.quantity}</span></span>
            <span className="whitespace-nowrap">{formatSAR(it.line_total_halalas)}</span>
          </li>
        ))}
      </ul>
      <div className="space-y-1 border-t border-neutral-200 pt-2">
        {order.discount_halalas > 0 && <>
          <div className="flex justify-between text-neutral-500"><span>المجموع</span><span>{formatSAR(order.subtotal_halalas)}</span></div>
          <div className="flex justify-between text-green-700"><span>خصم <span dir="ltr" className="font-mono">{order.coupon_code}</span></span><span>−{formatSAR(order.discount_halalas)}</span></div>
        </>}
        <div className="flex justify-between text-base"><span>الإجمالي</span><span className="font-bold">{formatSAR(order.total_halalas)}</span></div>
      </div>
    </div>
  );
}
