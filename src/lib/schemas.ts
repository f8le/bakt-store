import { PERMS } from './staff';
import { z } from 'zod';
import { GUIDE_MAX_STEPS, socialUrl, type SocialKey } from './store-content';

const CartLine = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(5).default(1),
}).strict();                                           // يرفض أي حقل زائد (Mass Assignment) مثل price
const CartLines = z.array(CartLine).min(1).max(10)
  .refine((a) => new Set(a.map((l) => l.productId)).size === a.length, 'duplicate product');
export const CouponCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, 'coupon');

// الدفع: منتجات السلة + كوبون اختياري. الأسعار والخصم تُحسب في قاعدة البيانات فقط
export const CheckoutBody = z.object({
  items: CartLines,
  couponCode: CouponCode.optional(),
}).strict();
export const QuoteBody = CheckoutBody;
// حفظ سلة المستخدم (قد تكون فارغة)
export const CartPut = z.object({ items: z.array(CartLine).max(10)
  .refine((a) => new Set(a.map((l) => l.productId)).size === a.length, 'duplicate product') }).strict();

// ================= المفضلة =================
export const WishlistAdd = z.object({
  productIds: z.array(z.string().uuid()).min(1).max(100),   // مصفوفة لدعم دمج مفضلة الزائر عند الدخول
}).strict();
export const WishlistRemove = z.object({ productId: z.string().uuid() }).strict();

// ================= التقييمات =================
export const ReviewInput = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  // التعليق اختياري؛ الفارغ بعد التنظيف يُحفظ null
  comment: z.string().trim().max(500).nullable().optional().transform((v) => (v ? v : null)),
}).strict();

// ================= الإدارة =================
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug').max(100);
const httpsUrl = z.string().max(500).url().refine((u) => u.startsWith('https://'), 'https only');

export const ProductInput = z.object({
  name: z.string().trim().min(1).max(120),
  slug,
  description: z.string().trim().max(5000).nullable().optional(),
  image_url: httpsUrl.nullable().optional(),               // الصورة الرئيسية
  images: z.array(httpsUrl).max(8).default([]),               // صور المعرض الإضافية
  price_halalas: z.number().int().min(0).max(10_000_000),          // حتى 100,000 ر.س
  compare_at_halalas: z.number().int().min(0).max(10_000_000).nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  duration: z.string().trim().max(60).nullable().optional(),
  product_type: z.enum(['code', 'account', 'subscription', 'key']),
  features: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
  delivery_instructions: z.string().trim().max(3000).nullable().optional(),
  is_active: z.boolean().default(true),
  sales_paused: z.boolean().default(false),                       // إغلاق البيع يدويًا (يبقى ظاهرًا «غير متوفر»)
  low_stock_threshold: z.number().int().min(0).max(100000).default(5),
  allow_backorder: z.boolean().default(false),                    // يُباع بلا مخزون وينتظر حتى تضيف الكود
  backorder_eta: z.string().trim().min(1).max(40).default('خلال 24 ساعة'),
}).strict();
export const ProductPatch = ProductInput.partial().strict();

export const InventoryAdd = z.object({
  productId: z.string().uuid(),
  items: z.array(z.string().trim().min(1).max(2000)).min(1).max(500),
  batch_note: z.string().trim().max(80).nullable().optional(),     // مثل: اسم المورد أو تاريخ الشراء
}).strict();
export const InventoryDelete = z.object({ ids: z.array(z.string().uuid()).min(1).max(500) }).strict();

export const CouponInput = z.object({
  code: CouponCode,
  amount_halalas: z.number().int().min(100).max(10_000_000).nullable().default(null),   // من 1 إلى 100,000 ر.س
  percent: z.number().int().min(1).max(90).nullable().default(null),
  expires_at: z.string().datetime({ offset: true }).nullable().optional(),
  max_uses: z.number().int().min(1).max(1_000_000).nullable().optional(),
  once_per_customer: z.boolean().default(false),
  product_ids: z.array(z.string().uuid()).max(200).default([]),   // فارغة = كل المتجر
}).strict().refine((c) => (c.amount_halalas === null) !== (c.percent === null), 'مبلغ أو نسبة');
export const CouponPatch = z.object({ is_active: z.boolean() }).strict();

// ================= شرائح البانر =================
const optText = (n: number) => z.string().trim().max(n).nullable().optional().transform((v) => (v ? v : null));
export const SlideInput = z.object({
  title: z.string().trim().min(1).max(120),
  subtitle: optText(300),
  badge: optText(60),
  image_url: httpsUrl.nullable().optional(),
  button_text: optText(40),
  // مسار داخلي (/products) أو https فقط
  button_link: z.string().trim().max(500).regex(/^(\/(?!\/)\S*|https:\/\/\S+)$/, 'link').nullable().optional().or(z.literal('').transform(() => null)),
  is_active: z.boolean().default(true),
  placement: z.enum(['hero', 'section']).default('hero'),           // العلوي أو بين الأقسام
  after_category_id: z.string().uuid().nullable().optional(),       // بانر بين الأقسام: يظهر بعد هذا القسم
  text_align: z.enum(['start', 'center']).default('center'),
  show_text: z.boolean().default(true),                              // إخفاء النص إن كانت الصورة فيها كتابتها
}).strict();
export const SlidePatch = SlideInput.partial().extend({ move: z.enum(['up', 'down']).optional() }).strict();

// ================= الإعدادات والعملاء =================
const text = (max: number) => z.string().transform((v) => v.replace(/\r\n?/g, '\n').trim()).pipe(z.string().max(max));
const social = (key: SocialKey) => z.string().max(300).transform((v, ctx) => {
  if (!v.trim()) return undefined;
  const url = socialUrl(key, v);
  if (!url) { ctx.addIssue({ code: 'custom', message: key }); return z.NEVER; }
  return url;
}).optional();
export const SettingsInput = z.object({
  whatsapp: z.string().trim().regex(/^[1-9][0-9]{7,14}$/, 'whatsapp').nullable().optional(),
  support_email: z.string().trim().toLowerCase().max(120).email().nullable().optional(),
  tagline: z.string().trim().max(160).nullable().optional(),
  footer_description: z.string().transform((v) => v.replace(/\r\n?/g, '\n').trim()).pipe(z.string().max(500)).nullable().optional(),   // أسفل الموقع، متعدد الأسطر
  socials: z.object({ instagram: social('instagram'), x: social('x'), tiktok: social('tiktok'), snapchat: social('snapchat'), telegram: social('telegram') }).strict().optional(),
  freelance_doc: z.string().trim().regex(/^[A-Za-z0-9-]{4,30}$/, 'freelance_doc').nullable().optional(),
  guide: z.object({
    title: text(80), intro: text(1000), note: text(1000), product_ids: z.array(z.string().uuid()).max(200),
    steps: z.array(z.object({ title: text(120), body: text(1500) }).strict()).max(GUIDE_MAX_STEPS),
  }).strict().optional(),
}).strict();
export const CustomerPatch = z.object({
  is_banned: z.boolean().optional(),
  ban_reason: z.string().trim().max(300).nullable().optional(),
  role: z.enum(['customer', 'admin']).optional(),
}).strict().refine((v) => v.is_banned !== undefined || v.role !== undefined, 'empty');

// الموظفون
const permissions = z.array(z.enum(PERMS)).max(PERMS.length).transform((a) => [...new Set(a)]);
export const StaffAdd = z.object({ email: z.string().trim().toLowerCase().max(255).email(), permissions }).strict();
export const StaffPatch = z.object({
  permissions: permissions.optional(),
  is_active: z.boolean().optional(),
  ref_code: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{3,20}$/).optional(),
  coupon_id: z.string().uuid().nullable().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'empty');

export const CategoryInput = z.object({
  name: z.string().trim().min(1).max(60), slug,
  image_url: httpsUrl.nullable().optional(),
  is_active: z.boolean().default(true),
}).strict();
export const CategoryPatch = CategoryInput.partial().extend({ move: z.enum(['up', 'down']).optional() }).strict();
// حذف الطلبات غير المدفوعة من «طلباتي»: طلب واحد، أو الكل صراحةً
export const HideOrders = z.union([z.object({ orderId: z.string().uuid() }).strict(), z.object({ all: z.literal(true) }).strict()]);

// ================= الاستراحة =================
export const LoungeAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('award'), week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(),
  z.object({ action: z.literal('unban'), player: z.string().uuid() }).strict(),
]);
