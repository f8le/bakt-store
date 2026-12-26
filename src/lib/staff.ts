// صلاحيات الموظفين وحالتهم (مشتركة بين السيرفر والواجهة والاختبارات). القائمة مطابقة لقيد الجدول في 017
export const PERMS = ['orders', 'products', 'inventory', 'customers', 'coupons', 'reviews', 'banner'] as const;
export type Perm = (typeof PERMS)[number];
export const PERM_INFO: Record<Perm, { label: string; hint: string }> = {
  orders: { label: 'الطلبات', hint: 'يشوف الطلبات ويسلّمها. الاسترداد لك فقط' },
  products: { label: 'المنتجات والأقسام', hint: 'يضيف ويعدّل الأسعار ويحذف' },
  inventory: { label: 'المخزون', hint: 'يضيف الأكواد ويحذف المتاح منها' },
  customers: { label: 'العملاء', hint: 'يشوف البريد والجوال، ويحظر العملاء' },
  coupons: { label: 'الكوبونات', hint: 'ينشئ خصومات بأي مبلغ' },
  reviews: { label: 'التقييمات', hint: 'يحذف التقييمات' },
  banner: { label: 'البانر', hint: 'يعدّل صور وبانرات الرئيسية' },
};
export const isPerm = (v: unknown): v is Perm => PERMS.includes(v as Perm);

export const REF_COOKIE = 'bakt_ref';
export const REF_DAYS = 30;
/** كود رابط الموظف من ‎?ref=‎ أو null إن كان غير صالح */
export const refCode = (v: string | null | undefined) => (v && /^[a-z0-9_-]{3,20}$/i.test(v) ? v.toLowerCase() : null);

/** 5400 ثانية ← «1 س 30 د» */
export function duration(sec: number) {
  const m = Math.floor(sec / 60), h = Math.floor(m / 60);
  if (sec <= 0) return '0 د';
  if (m < 1) return 'أقل من دقيقة';
  return h ? `${h} س${m % 60 ? ` ${m % 60} د` : ''}` : `${m} د`;
}

/** متصل = نبضة خلال آخر دقيقتين */
export const isOnline = (last: string | null, now: number) => !!last && now - Date.parse(last) < 120_000;
export function lastSeen(last: string | null, now: number) {
  if (!last) return 'ما دخل بعد';
  if (isOnline(last, now)) return 'متصل الآن';
  const m = Math.floor((now - Date.parse(last)) / 60_000);
  if (m < 60) return `قبل ${m} د`;
  if (m < 1440) return `قبل ${Math.floor(m / 60)} س`;
  const d = Math.floor(m / 1440);
  return d === 1 ? 'أمس' : d < 30 ? `قبل ${d} يوم` : new Date(last).toLocaleDateString('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh' });
}

export type StaffRow = {
  user_id: string; email: string; full_name: string | null; avatar: string | null; permissions: Perm[]; is_active: boolean; is_banned: boolean;
  ref_code: string; coupon_id: string | null; coupon_code: string | null; created_at: string; last_seen_at: string | null;
  seconds_today: number; seconds: number; actions: number; orders: number; customers: number; revenue: number;
};
/** يشتغل: له عمليات أو طلبات. يتصفح: دخل بلا أي عمل. غائب: لا شيء في الفترة */
export const workState = (s: Pick<StaffRow, 'seconds' | 'actions' | 'orders'>) => (s.actions || s.orders ? 'working' : s.seconds ? 'browsing' : 'absent');
export const WORK_LABEL = { working: 'يشتغل', browsing: 'دخل بدون شغل', absent: 'ما اشتغل' } as const;

export type SortKey = 'time' | 'actions' | 'sales';
const BY: Record<SortKey, (s: StaffRow) => number[]> = {
  time: (s) => [s.seconds, s.actions], actions: (s) => [s.actions, s.seconds], sales: (s) => [s.revenue, s.orders, s.actions],
};
export const rankStaff = (rows: StaffRow[], by: SortKey) => [...rows].sort((a, b) => {
  if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
  const x = BY[by](a), y = BY[by](b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i];
  return 0;
});

// ---------- سجل الشغل بالعربي ----------
type Log = { action: string; entity: string | null; meta: Record<string, unknown> | null };
const n = (v: unknown) => Number(v ?? 0);
const sar = (h: unknown) => `${n(h) / 100} ر.س`;
export function describeLog({ action, meta }: Log): string {
  const m = meta ?? {};
  switch (action) {
    case 'admin.access': return 'دخل لوحة الإدارة';
    case 'product.create': return 'أضاف منتجًا';
    case 'product.price_change': return `غيّر السعر من ${sar(m.from)} إلى ${sar(m.to)}`;
    case 'product.status_change': return m.is_active ? 'شغّل المنتج' : 'أوقف المنتج';
    case 'product.update': return 'عدّل بيانات المنتج';
    case 'product.delete': return 'حذف منتجًا';
    case 'image.upload': return 'رفع صورة';
    case 'inventory.add': return `أضاف ${n(m.count)} كود للمخزون`;
    case 'inventory.delete': return `حذف ${n(m.count)} كود من المخزون`;
    case 'category.create': return 'أضاف قسمًا';
    case 'category.update': return 'عدّل قسمًا';
    case 'category.delete': return 'حذف قسمًا';
    case 'review.delete': return 'حذف تقييمًا';
    case 'coupon.create': return `أنشأ الكوبون ${m.code ?? ''} بخصم ${m.percent ? `${m.percent}%` : sar(m.amount_halalas)}`;
    case 'coupon.status_change': return `${m.is_active ? 'شغّل' : 'أوقف'} الكوبون ${m.code ?? ''}`;
    case 'coupon.delete': return `حذف الكوبون ${m.code ?? ''}`;
    case 'banner.create': return 'أضاف بانر';
    case 'banner.update': return 'عدّل بانر';
    case 'banner.delete': return 'حذف بانر';
    case 'fulfillment.retry': return m.result === 'fulfilled' ? 'سلّم طلبًا' : 'حاول يسلّم طلبًا';
    case 'user.ban': return 'حظر عميلًا';
    case 'user.unban': return 'رفع الحظر عن عميل';
    case 'lounge.award': return 'صرف جوائز الاستراحة';
    case 'lounge.unban': return `فك حظر ${m.name ?? ''} في الاستراحة`;
    default: return action;
  }
}
