// خادم يحاكي Supabase (Auth + PostgREST) لاختبار الواجهة والإدارة في المتصفح بلا بيانات حقيقية.
// التشغيل: node mock-supabase.js   (المنفذ 54321). CREATE_DELAY=900 يؤخر إنشاء الطلب لاختبار النقر المتكرر.
const http = require('http');
const ADMIN = 'cccccccc-0000-0000-0000-000000000003', CUST = 'bbbbbbbb-0000-0000-0000-000000000002';
const now = new Date().toISOString();
const P = (n, o = {}) => ({ id: `1111111${n}-1111-1111-1111-111111111111`, slug: `p${n}`, name: o.name, description: o.desc ?? 'وصف المنتج التجريبي الطويل نسبيًا لاختبار التخطيط والنص العربي.', image_url: o.img ?? null, price_halalas: o.price, compare_at_halalas: o.cmp ?? null, duration: o.dur ?? 'شهر', product_type: o.type ?? 'subscription', features: o.f ?? ['تسليم تلقائي', 'دعم مباشر'], category_id: o.cat ?? null, in_stock: o.stock ?? true });
const products = [P(1, { name: 'اشتراك تجريبي شهري', price: 5000, cmp: 7500, cat: 'c1' }), P(2, { name: 'كود لعبة تجريبي', price: 12900, type: 'code', cat: 'c2', dur: '' }),
  P(3, { name: 'منتج نافد للاختبار', price: 2500, stock: false, type: 'key' }), P(4, { name: 'بطاقة هدية رقمية بقيمة كبيرة لاختبار الأسطر الطويلة', price: 10000, type: 'code' }),
  P(5, { name: 'اشتراك سنوي', price: 49900, cmp: 59900, cat: 'c1', dur: 'سنة' }), P(6, { name: 'حساب تجريبي', price: 1500, type: 'account' })];
const mkOrder = (id, pay, ful) => ({ id, user_id: CUST, product_id: products[0].id, product_name: 'اشتراك تجريبي شهري', quantity: 1, unit_price_halalas: 5000, total_halalas: 5000, currency: 'SAR', payment_status: pay, fulfillment_status: ful, payment_reference: 'pay_1', created_at: now });
const O = ['pending', 'paidwait', 'ok', 'fulfail', 'failed', 'refund'].map((k, i) => `00000000-0000-4000-8000-00000000000${i + 1}`);
const orders = [mkOrder(O[0], 'pending', 'pending'), mkOrder(O[1], 'paid', 'pending'), mkOrder(O[2], 'paid', 'fulfilled'), mkOrder(O[3], 'paid', 'failed'), mkOrder(O[4], 'failed', 'pending'), mkOrder(O[5], 'refunded', 'fulfilled')];
const stats = { sales_halalas: 5000, orders_total: 6, orders_paid: 3, orders_pending: 1, orders_new_24h: 6, fulfillment_failed: 1, customers: 3, top_products: [{ product_name: 'اشتراك تجريبي شهري', qty: 3, revenue: 15000 }], low_stock: [{ id: products[0].id, name: 'اشتراك تجريبي شهري', available: 2 }] };
const DELAY = Number(process.env.CREATE_DELAY || 0);
http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const u = decodeURIComponent(req.url), accept = req.headers['accept'] || '', m = req.method;
    const json = (d, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
    const rows = (a) => accept.includes('vnd.pgrst.object') ? (a.length ? json(a[0]) : json({ code: 'PGRST116', message: 'no rows' }, 406)) : json(a);
    if (u.startsWith('/auth/v1/user')) { const t = (req.headers.authorization || '').replace('Bearer ', ''); const id = t === 'admin-tok' ? ADMIN : t === 'cust-tok' ? CUST : null;
      return id ? json({ id, aud: 'authenticated', role: 'authenticated', email: id === ADMIN ? 'admin@x.com' : 'cust@x.com', app_metadata: {}, user_metadata: {}, created_at: now }) : json({ msg: 'bad token' }, 401); }
    if (u.startsWith('/auth/v1/admin/users/')) return json({ id: CUST, email: 'cust@x.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: now });
    if (u.startsWith('/rest/v1/rpc/create_order')) { const d = () => json(orders[0]); return DELAY ? setTimeout(d, DELAY) : d(); }
    if (u.startsWith('/rest/v1/rpc/my_deliveries')) return json([{ order_id: O[2], product_name: 'اشتراك تجريبي شهري', secret: 'TEST-CODE-0001', instructions: 'افتح التطبيق ثم أدخل الكود.', delivered_at: now }]);
    if (u.startsWith('/rest/v1/rpc/admin_stats')) return json(stats);
    if (u.startsWith('/rest/v1/rpc/admin_inventory_summary')) return json(products.slice(0, 3).map((p) => ({ product_id: p.id, name: p.name, is_active: true, available: p.in_stock ? 2 : 0, sold: 1 })));
    if (u.startsWith('/rest/v1/rpc/admin_orders')) return json(orders.map((o) => ({ ...o, email: 'cust@x.com', total_count: orders.length })));
    if (u.startsWith('/rest/v1/rpc/admin_customers')) return json([{ id: CUST, email: 'cust@x.com', full_name: 'عميل', role: 'customer', created_at: now, orders_count: 1, total_spent: 5000, total_count: 1 }]);
    if (u.startsWith('/rest/v1/storefront_products')) { const s = (u.match(/slug=eq\.([\w-]+)/) || [])[1]; let l = products; if (s) l = products.filter((p) => p.slug === s); const c = (u.match(/category_id=eq\.([\w-]+)/) || [])[1]; if (c) l = l.filter((p) => p.category_id === c); const q = (u.match(/name=ilike\.%(.*)%/) || [])[1]; if (q) l = l.filter((p) => p.name.includes(q.replace(/\\/g, ''))); return rows(l); }
    if (u.startsWith('/rest/v1/categories')) return rows([{ id: 'c1', slug: 'subs', name: 'اشتراكات' }, { id: 'c2', slug: 'games', name: 'ألعاب' }]);
    if (u.startsWith('/rest/v1/profiles')) { const id = (u.match(/id=eq\.([0-9a-f-]+)/) || [])[1]; return rows([{ role: id === ADMIN ? 'admin' : 'customer', full_name: 'عميل تجريبي', phone: null }]); }
    if (u.startsWith('/rest/v1/orders')) { const id = (u.match(/id=eq\.([0-9a-f-]+)/) || [])[1]; return rows(id ? orders.filter((o) => o.id === id) : orders); }
    if (u.startsWith('/rest/v1/audit_logs')) { if (m === 'POST') { res.writeHead(201); return res.end(); } return rows([{ id: 1, actor_id: ADMIN, action: 'admin.access', entity: 'admin', entity_id: ADMIN, meta: {}, created_at: now }]); }
    if (u.startsWith('/rest/v1/products')) { if (m === 'POST') return json({ id: products[0].id }, 201); if (m === 'PATCH') return json([{ id: products[0].id }]); return rows([{ ...products[0], deleted_at: null, delivery_instructions: 'تعليمات', created_at: now, is_active: true, product_type: 'code' }]); }
    if (u.startsWith('/rest/v1/inventory_items')) return rows([{ id: 'i1', secret: 'SECRET-ABC-123', created_at: now }]);
    if (u.startsWith('/rest/v1/payments') || u.startsWith('/rest/v1/deliveries')) return rows([]);
    json([]);
  });
}).listen(54321, '127.0.0.1');
