/** محتوى يكتبه الأدمن: حسابات التواصل وصفحة شرح التفعيل. مشترك بين النموذج والخادم والعرض */
export const SOCIALS = [
  { key: 'instagram', label: 'إنستقرام', icon: 'instagram-logo', base: 'https://www.instagram.com/', hosts: ['instagram.com'] },
  { key: 'x', label: 'إكس', icon: 'x-logo', base: 'https://x.com/', hosts: ['x.com', 'twitter.com'] },
  { key: 'tiktok', label: 'تيك توك', icon: 'tiktok-logo', base: 'https://www.tiktok.com/@', hosts: ['tiktok.com'] },
  { key: 'snapchat', label: 'سناب شات', icon: 'snapchat-logo', base: 'https://www.snapchat.com/add/', hosts: ['snapchat.com'] },
  { key: 'telegram', label: 'تيليجرام', icon: 'telegram-logo', base: 'https://t.me/', hosts: ['t.me', 'telegram.me'] },
] as const;
export type SocialKey = (typeof SOCIALS)[number]['key'];
export type Socials = Partial<Record<SocialKey, string>>;

/** يقبل اسم الحساب (مع @ أو بدونها) أو رابطه، ويعيد رابط https، أو null إن لم يكن من المنصة نفسها */
export function socialUrl(key: SocialKey, input: string): string | null {
  const s = SOCIALS.find((x) => x.key === key)!;
  const v = input.trim();
  if (/^@?[A-Za-z0-9._-]{1,60}$/.test(v) && !s.hosts.some((h) => v.toLowerCase() === h)) return s.base + v.replace(/^@/, '');
  try {
    const u = new URL(/^[a-z]+:/i.test(v) ? v : `https://${v}`);
    const host = u.hostname.replace(/^(www|m)\./, '');
    if (!/^https?:$/.test(u.protocol) || u.username || u.port || !(s.hosts as readonly string[]).includes(host) || u.pathname.length < 2) return null;
    return `https://${u.hostname}${u.pathname}`.slice(0, 300);
  } catch { return null; }
}

/** ما يُعرض للعميل فقط: روابط صالحة من منصاتها */
export const readSocials = (v: unknown) => SOCIALS.flatMap((s) => {
  const raw = v && typeof v === 'object' ? (v as Record<string, unknown>)[s.key] : null;
  const url = typeof raw === 'string' ? socialUrl(s.key, raw) : null;
  return url ? [{ key: s.key, label: s.label, icon: s.icon, url }] : [];
});

export type GuideStep = { title: string; body: string };
export type Guide = { title: string; intro: string; steps: GuideStep[]; note: string; product_ids: string[] };
export const GUIDE_TITLE = 'طريقة تفعيل القيم باس';
export const GUIDE_MAX_STEPS = 15;

const str = (v: unknown) => (typeof v === 'string' ? v : '');
export function readGuide(v: unknown): Guide {
  const g = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const steps = Array.isArray(g.steps) ? g.steps.map((s) => ({ title: str(s?.title), body: str(s?.body) })).filter((s) => s.title || s.body) : [];
  return { title: str(g.title) || GUIDE_TITLE, intro: str(g.intro), steps, note: str(g.note), product_ids: Array.isArray(g.product_ids) ? g.product_ids.filter((x) => typeof x === 'string') : [] };
}
/** الصفحة وروابطها تظهر للعملاء بعد كتابة خطوة واحدة على الأقل */
export const guideReady = (g: Guide) => g.steps.length > 0;

/** يقسم النص إلى نص وروابط https حتى تُعرض الروابط قابلة للضغط */
export const linkify = (text: string) => text.split(/(https?:\/\/[^\s<>"«»]+)/g).filter(Boolean).flatMap((t) => {
  if (!/^https?:\/\//.test(t)) return [{ text: t, href: null }];
  const url = t.replace(/[.,،؛:!?؟)\]]+$/, '');
  const rest = t.slice(url.length);
  return [{ text: url, href: url as string | null }, ...(rest ? [{ text: rest, href: null }] : [])];
});
