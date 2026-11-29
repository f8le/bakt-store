#!/usr/bin/env bash
# تزامن حقيقي: 10 عمليات متوازية على كوبون محدود. يتطلب قاعدة اختبار (DB=t افتراضيًا) طُبّق عليها 001..005.
# يترك بيانات اختبار في القاعدة، فشغّله على قاعدة اختبار فقط.
set -euo pipefail
DB=${DB:-t}
q() { psql -X -qAt -v ON_ERROR_STOP=1 -d "$DB" -c "$1"; }
q "insert into products (id, slug, name, price_halalas, product_type) values ('99999999-0000-0000-0000-000000000009', 'conc', 'تزامن', 3000, 'code') on conflict do nothing;
   insert into inventory_items (product_id, secret) select '99999999-0000-0000-0000-000000000009', 'C-' || g || '-' || gen_random_uuid() from generate_series(1, 30) g;
   insert into coupons (code, amount_halalas, max_uses) values ('RACE3', 500, 3);
   insert into coupons (code, amount_halalas, once_per_customer) values ('RACE1PC', 500, true);
   insert into auth.users (id, email) select ('dddddddd-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid, 'r' || g || '@t' from generate_series(1, 10) g;"
ITEMS='[{"product_id":"99999999-0000-0000-0000-000000000009","qty":1}]'
# 1) عشرة عملاء مختلفين في نفس اللحظة على كوبون حده 3
for g in $(seq 1 10); do
  q "select create_cart_order('dddddddd-0000-0000-0000-$(printf %012d "$g")', '$ITEMS', 'RACE3', 'race3-$g')" >/dev/null 2>&1 &
done; wait
n=$(q "select count(*) from orders where coupon_code = 'RACE3'")
[ "$n" = 3 ] && echo "PASS: كوبون حده 3 مع 10 طلبات متزامنة → $n" || { echo "FAIL: RACE3 = $n (المتوقع 3)"; exit 1; }
# 2) نفس العميل 10 مرات متزامنة بمفاتيح مختلفة على كوبون «مرة لكل عميل»
for g in $(seq 1 10); do
  q "select create_cart_order('dddddddd-0000-0000-0000-000000000001', '$ITEMS', 'RACE1PC', 'race1pc-$g')" >/dev/null 2>&1 &
done; wait
n=$(q "select count(*) from orders where coupon_code = 'RACE1PC'")
[ "$n" = 1 ] && echo "PASS: مرة لكل عميل مع 10 طلبات متزامنة → $n" || { echo "FAIL: RACE1PC = $n (المتوقع 1)"; exit 1; }
echo "CONCURRENCY: ALL PASS"
