import 'server-only';
import { notFound } from 'next/navigation';
import { admin } from './supabase/admin';
import { can, currentAccess, requireAdmin, requirePageUser, requirePerm } from './auth';
import type { Perm, StaffRow } from './staff';
import { audit } from './audit';
import { mask } from './mask';

export const PAGE_SIZE = 50;

/** لصفحات الإدارة: للمالك فقط ما لم تُذكر صلاحية تكفي. غير المسجّل → دخول، ومن لا يملكها → 404 (لا نكشف وجود اللوحة) */
export async function requireAdminPage(path: string, ...any: Perm[]) {
  const me = await currentAccess();
  if (me && can(me, ...any)) return me;
  await requirePageUser(path);
  notFound();
}

/** رئيسية اللوحة: المالك وأي موظف فعّال، ولو بلا صلاحيات بعد */
export async function requirePanelPage(path: string) {
  const me = await currentAccess();
  if (me) return me;
  await requirePageUser(path);
  notFound();
}

/** تسجيل دخول الأدمن للوحة (مرة كل ساعة كحد أقصى لتجنب الضجيج) */
export async function logAdminAccess(userId: string) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { data } = await admin().from('audit_logs').select('id').eq('actor_id', userId).eq('action', 'admin.access').gte('created_at', since).limit(1);
  if (!data?.length) await audit(userId, 'admin.access', 'admin', userId);
}

export async function getStats() {
  await requireAdmin();
  const { data } = await admin().rpc('admin_stats');
  return data as {
    sales_halalas: number; orders_total: number; orders_paid: number; orders_pending: number; orders_new_24h: number;
    fulfillment_failed: number; customers: number;
    top_products: { product_name: string; qty: number; revenue: number }[];
    low_stock: { id: string; name: string; available: number }[];
  };
}

export async function getInventorySummary() {
  await requirePerm('products', 'inventory', 'coupons');
  const { data } = await admin().rpc('admin_inventory_summary');
  return (data ?? []) as { product_id: string; name: string; is_active: boolean; available: number; sold: number }[];
}

export async function listProductsAdmin() {
  await requirePerm('products', 'coupons');
  const [{ data: products }, stock] = await Promise.all([
    admin().from('products').select('id,slug,name,image_url,category_id,duration,price_halalas,compare_at_halalas,is_active,allow_backorder,product_type,created_at').is('deleted_at', null).order('created_at', { ascending: false }),
    getInventorySummary(),
  ]);
  const avail = new Map(stock.map((s) => [s.product_id, Number(s.available)]));
  return (products ?? []).map((p) => ({ ...p, available: avail.get(p.id) ?? 0 }));
}

export async function getProductAdmin(id: string) {
  await requirePerm('products');
  const { data } = await admin().from('products').select('*').eq('id', id).is('deleted_at', null).maybeSingle();
  return data;
}

export async function listCategoriesAdmin() {
  await requirePerm('products', 'banner');
  const { data } = await admin().from('categories').select('id,slug,name').is('deleted_at', null).order('sort_order').order('created_at');
  return data ?? [];
}

export async function getInventoryForProduct(productId: string) {
  await requirePerm('inventory');
  const db = admin();
  const [{ data: product }, { data: available }, { data: sold }, { count: soldTotal }, { count: sold30 }] = await Promise.all([
    db.from('products').select('id,name,slug,image_url,is_active,sales_paused,low_stock_threshold,allow_backorder,backorder_eta').eq('id', productId).is('deleted_at', null).maybeSingle(),
    db.from('inventory_items').select('id,secret,created_at,batch_note').eq('product_id', productId).eq('status', 'available').order('created_at').order('id').limit(1000),
    db.from('inventory_items').select('id,secret,order_id,sold_at,batch_note').eq('product_id', productId).eq('status', 'sold').order('sold_at', { ascending: false }).limit(300),
    db.from('inventory_items').select('id', { count: 'exact', head: true }).eq('product_id', productId).eq('status', 'sold'),
    db.from('inventory_items').select('id', { count: 'exact', head: true }).eq('product_id', productId).eq('status', 'sold').gte('sold_at', new Date(Date.now() - 30 * 864e5).toISOString()),
  ]);
  return {
    product: product as { id: string; name: string; slug: string; image_url: string | null; is_active: boolean; sales_paused: boolean; low_stock_threshold: number; allow_backorder: boolean; backorder_eta: string } | null,
    available: (available ?? []).map((i) => ({ id: i.id, preview: mask(i.secret), date: i.created_at as string, note: (i.batch_note as string | null) ?? null })),
    sold: (sold ?? []).map((i) => ({ id: i.id, preview: mask(i.secret), order_id: i.order_id as string, date: i.sold_at as string, note: (i.batch_note as string | null) ?? null })),
    soldTotal: soldTotal ?? 0, sold30: sold30 ?? 0,
  };
}

export type InventoryRow = { product_id: string; name: string; image_url: string | null; is_active: boolean; sales_paused: boolean; low_stock_threshold: number;
  available: number; sold: number; sold_30d: number; last_added_at: string | null };
export async function getInventoryV2() {
  await requirePerm('inventory');
  const [{ data }, { data: bo }] = await Promise.all([
    admin().rpc('admin_inventory_v2'),
    admin().from('products').select('id').eq('allow_backorder', true).is('deleted_at', null),
  ]);
  const backorder = new Set((bo ?? []).map((p) => p.id as string));
  return ((data ?? []) as InventoryRow[]).map((r) => ({ ...r, available: Number(r.available), sold: Number(r.sold), sold_30d: Number(r.sold_30d), allow_backorder: backorder.has(r.product_id) }));
}

export async function listOrdersAdmin(f: { q?: string; pay?: string; ful?: string; page: number }) {
  await requirePerm('orders');
  const { data } = await admin().rpc('admin_orders', {
    p_search: f.q || null, p_pay: f.pay || null, p_fulfil: f.ful || null, p_limit: PAGE_SIZE, p_offset: (f.page - 1) * PAGE_SIZE,
  });
  return (data ?? []) as { id: string; email: string; product_name: string; quantity: number; total_halalas: number; payment_status: string; fulfillment_status: string; created_at: string; total_count: number }[];
}

export async function getOrderAdmin(id: string) {
  await requirePerm('orders');
  const db = admin();
  const { data: order } = await db.from('orders').select('*').eq('id', id).maybeSingle();
  if (!order) return null;
  const [{ data: payments }, { data: deliveries }, { data: logs }, { data: u }] = await Promise.all([
    db.from('payments').select('provider,provider_payment_id,amount_halalas,status,created_at').eq('order_id', id).order('created_at'),
    db.from('deliveries').select('inventory_item_id,delivered_at').eq('order_id', id),
    db.from('audit_logs').select('action,meta,created_at').eq('entity_id', id).order('created_at'),
    db.auth.admin.getUserById(order.user_id),
  ]);
  return { order, email: u?.user?.email ?? '—', payments: payments ?? [], deliveries: deliveries ?? [], logs: logs ?? [] };
}

export async function listCustomersAdmin(q: string, page: number) {
  await requirePerm('customers');
  const { data } = await admin().rpc('admin_customers_v3', { p_search: q || null, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE });
  return (data ?? []) as { id: string; email: string; full_name: string | null; role: string; is_banned: boolean; created_at: string; orders_count: number; total_spent: number; total_count: number; avatar: string | null; is_staff: boolean }[];
}

export async function listAudit() {
  await requireAdmin();
  const { data } = await admin().from('audit_logs').select('id,actor_id,action,entity,entity_id,meta,created_at').order('id', { ascending: false }).limit(150);
  return data ?? [];
}

export async function listReviewsAdmin() {
  await requirePerm('reviews');
  const { data } = await admin().from('product_reviews')
    .select('id,rating,comment,created_at,updated_at,products(name,slug),profiles(full_name)')
    .order('created_at', { ascending: false }).limit(200);
  return (data ?? []) as unknown as {
    id: string; rating: number; comment: string | null; created_at: string; updated_at: string;
    products: { name: string; slug: string } | null; profiles: { full_name: string | null } | null;
  }[];
}

export async function listCouponsAdmin() {
  await requirePerm('coupons');
  const { data } = await admin().rpc('admin_coupons');
  return (data ?? []) as {
    id: string; code: string; amount_halalas: number | null; percent: number | null; for_user: string | null; expires_at: string | null; max_uses: number | null; once_per_customer: boolean;
    applies_to_all: boolean; is_active: boolean; created_at: string; used_paid: number; product_names: string[] | null;
  }[];
}

export type Slide = { id: string; title: string; subtitle: string | null; badge: string | null; image_url: string | null;
  button_text: string | null; button_link: string | null; sort_order: number; is_active: boolean;
  placement: 'hero' | 'section'; after_category_id: string | null; text_align: 'start' | 'center'; show_text: boolean };
export async function listSlidesAdmin() {
  await requirePerm('banner');
  const { data } = await admin().from('banner_slides').select('id,title,subtitle,badge,image_url,button_text,button_link,sort_order,is_active,placement,after_category_id,text_align,show_text').order('sort_order').order('created_at');
  return (data ?? []) as Slide[];
}

export type CustomerDetail = { id: string; email: string; full_name: string | null; phone: string | null; role: 'customer' | 'admin'; is_banned: boolean;
  banned_at: string | null; ban_reason: string | null; created_at: string; last_sign_in_at: string | null; orders_paid: number; total_spent: number; reviews: number };
export async function getCustomerAdmin(id: string) {
  await requirePerm('customers');
  const db = admin();
  const [{ data: c }, { data: orders }, { data: pic }, { data: st }] = await Promise.all([
    db.rpc('admin_customer', { p_id: id }).maybeSingle(),
    db.from('orders').select('id,product_name,quantity,total_halalas,discount_halalas,payment_status,fulfillment_status,created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(100),
    db.from('profiles').select('avatar').eq('id', id).maybeSingle(),
    db.from('staff').select('user_id').eq('user_id', id).eq('is_active', true).maybeSingle(),
  ]);
  return c ? { customer: c as CustomerDetail, orders: orders ?? [], avatar: (pic?.avatar ?? null) as string | null, isStaff: !!st } : null;
}

export async function getSalesDaily(days: number) {
  await requireAdmin();
  const { data } = await admin().rpc('admin_sales_daily', { p_days: days });
  return ((data ?? []) as { day: string; revenue: number; orders: number }[]).map((r) => ({ day: r.day, revenue: Number(r.revenue), orders: Number(r.orders) }));
}

export async function getRecentOrders() {
  await requireAdmin();
  const { data } = await admin().rpc('admin_orders', { p_search: null, p_pay: null, p_fulfil: null, p_limit: 10, p_offset: 0 });
  return (data ?? []) as { id: string; email: string; product_name: string; quantity: number; total_halalas: number; payment_status: string; fulfillment_status: string; created_at: string }[];
}

export async function getSettingsAdmin() {
  await requireAdmin();
  const { data } = await admin().from('store_settings').select('*').eq('id', 1).maybeSingle();
  type Row = { whatsapp: string | null; support_email: string | null; tagline: string | null; footer_description: string | null; freelance_doc: string | null; socials: Record<string, string> | null; guide: unknown };
  const { whatsapp = null, support_email = null, tagline = null, footer_description = null, freelance_doc = null, socials = null, guide = null } = (data ?? {}) as Partial<Row>;
  return { whatsapp, support_email, tagline, footer_description, freelance_doc, socials, guide } satisfies Row;
}

export type AdminCategory = { id: string; slug: string; name: string; image_url: string | null; sort_order: number; is_active: boolean; products: number; active_products: number };
export async function listCategoriesFull() {
  await requirePerm('products');
  const { data } = await admin().rpc('admin_categories');
  return ((data ?? []) as AdminCategory[]).map((c) => ({ ...c, products: Number(c.products), active_products: Number(c.active_products) }));
}

/** الطلبات المدفوعة المنتظرة لكل منتج */
export async function getWaitingByProduct() {
  await requirePerm('inventory');
  const { data } = await admin().rpc('admin_waiting_orders');
  return new Map(((data ?? []) as { product_id: string; orders: number; units: number }[]).map((r) => [r.product_id, { orders: Number(r.orders), units: Number(r.units) }]));
}

// ================= الموظفون =================
const staffNums = (r: StaffRow): StaffRow => ({ ...r, seconds_today: Number(r.seconds_today), seconds: Number(r.seconds), actions: Number(r.actions),
  orders: Number(r.orders), customers: Number(r.customers), revenue: Number(r.revenue) });
export async function listStaff(days: number) {
  await requireAdmin();
  const { data, error } = await admin().rpc('admin_staff', { p_days: days });
  if (error) throw error;
  return ((data ?? []) as StaffRow[]).map(staffNums);
}

/** أرقام الموظف الحالي نفسه (لصفحته الرئيسية) */
export async function getMyStaffStats(days: number) {
  const me = await currentAccess();
  if (!me || me.owner) return null;
  const { data } = await admin().rpc('admin_staff', { p_days: days, p_user: me.id }).maybeSingle();
  return data ? staffNums(data as StaffRow) : null;
}

export async function getStaffMember(id: string, days: number) {
  await requireAdmin();
  const db = admin();
  const from = new Date(Date.now() + 3 * 3600_000 - (days - 1) * 864e5).toISOString().slice(0, 10);   // الرياض = UTC+3
  const [{ data: row }, { data: week }, { data: logs }, { data: refs }, { data: coupons }] = await Promise.all([
    db.rpc('admin_staff', { p_days: days, p_user: id }).maybeSingle(),
    db.from('staff_days').select('day,seconds').eq('user_id', id).gte('day', from).order('day'),
    db.from('audit_logs').select('id,action,entity,entity_id,meta,created_at').eq('actor_id', id).order('id', { ascending: false }).limit(100),
    db.from('order_referrals').select('source,orders!inner(id,product_name,total_halalas,payment_status,created_at)').eq('staff_id', id)
      .eq('orders.payment_status', 'paid').order('created_at', { ascending: false }).limit(20),
    db.from('coupons').select('id,code').order('created_at', { ascending: false }).limit(200),
  ]);
  if (!row) return null;
  // أسماء المنتجات في السجل (السجل يحفظ المعرّف فقط)
  const pids = [...new Set((logs ?? []).filter((l) => l.entity === 'product' && l.entity_id).map((l) => l.entity_id as string))];
  const { data: names } = pids.length ? await db.from('products').select('id,name').in('id', pids) : { data: [] };
  const name = new Map((names ?? []).map((p) => [p.id as string, p.name as string]));
  const sec = new Map((week ?? []).map((d) => [d.day as string, Number(d.seconds)]));
  return {
    staff: staffNums(row as StaffRow),
    days: Array.from({ length: days }, (_, i) => { const day = new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10); return { day, seconds: sec.get(day) ?? 0 }; }),
    logs: (logs ?? []).map((l) => ({ ...l, name: l.entity === 'product' ? name.get(l.entity_id) ?? null : null })) as { id: number; action: string; entity: string | null; entity_id: string | null; meta: Record<string, unknown>; created_at: string; name: string | null }[],
    referrals: (refs ?? []) as unknown as { source: 'link' | 'coupon'; orders: { id: string; product_name: string; total_halalas: number; created_at: string } }[],
    coupons: (coupons ?? []) as { id: string; code: string }[],
  };
}

export type LoungeWinner = { rank: number; user_id: string; name: string; full_name: string | null; email: string; xp: number; code: string | null; percent: number | null };
export async function getLoungeAdmin(lastWeek: string, thisWeek: string) {
  await requireAdmin();
  const db = admin();
  const [last, now, banned] = await Promise.all([
    db.rpc('lounge_winners', { p_week: lastWeek }), db.rpc('lounge_winners', { p_week: thisWeek }),
    db.from('lounge_players').select('id,name,user_id,last_seen_at').eq('is_banned', true).order('last_seen_at', { ascending: false }).limit(50),
  ]);
  if (last.error || now.error) throw last.error ?? now.error;
  return { last: (last.data ?? []) as LoungeWinner[], now: (now.data ?? []) as LoungeWinner[], banned: (banned.data ?? []) as { id: string; name: string; user_id: string | null; last_seen_at: string }[] };
}
