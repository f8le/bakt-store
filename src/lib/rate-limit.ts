// حدود المحاولات عبر Rate Limiting المدمج في Cloudflare Workers (يعمل على workers.dev بلا دومين).
// الإعداد في wrangler.jsonc (ratelimits). المفتاح = عنوان IP الزائر كما تراه Cloudflare.
// عند غياب الربط (تطوير محلي أو اختبارات) أو تعطله: نسمح بالطلب (فشل مفتوح) حتى لا يتوقف المتجر.

export type Limiter = 'RL_COUPON' | 'RL_CHECKOUT' | 'RL_ADMIN' | 'RL_WRITE' | 'RL_READ';

// الحدود الفعلية في wrangler.jsonc؛ هنا للعرض والاختبار فقط
export const LIMITS: Record<Limiter, { limit: number; period: number; what: string }> = {
  RL_COUPON: { limit: 10, period: 60, what: 'معاينة السلة والكوبون' },
  RL_CHECKOUT: { limit: 10, period: 60, what: 'إنشاء الطلبات' },
  RL_ADMIN: { limit: 60, period: 60, what: 'تعديلات لوحة الإدارة' },
  RL_WRITE: { limit: 30, period: 60, what: 'بقية التعديلات (السلة، المفضلة، التقييمات)' },
  RL_READ: { limit: 120, period: 60, what: 'قراءة واجهات الموقع' },
};

/** أي محدِّد ينطبق على الطلب (null = بلا حد، مثل الصفحات العادية و Webhook الدفع) */
export function limiterFor(method: string, pathname: string): Limiter | null {
  if (!pathname.startsWith('/api/') || pathname.startsWith('/api/webhooks/')) return null;
  const write = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  if (!write) return 'RL_READ';
  if (pathname === '/api/cart/quote') return 'RL_COUPON';
  if (pathname === '/api/checkout') return 'RL_CHECKOUT';
  if (pathname.startsWith('/api/admin/')) return 'RL_ADMIN';
  return 'RL_WRITE';
}

type RateLimitBinding = { limit: (o: { key: string }) => Promise<{ success: boolean }> };

/** true = مسموح. لا يرمي أبدًا */
export async function allowRequest(limiter: Limiter, key: string): Promise<boolean> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const binding = (getCloudflareContext().env as unknown as Record<string, RateLimitBinding | undefined>)[limiter];
    if (!binding) return true;
    const { success } = await binding.limit({ key: `${limiter}:${key}` });
    return success;
  } catch { return true; }
}
