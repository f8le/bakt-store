import { useSyncExternalStore } from 'react';

/** تنقّل بدأ من أحد الشريطين ولم تصل صفحته بعد. ينتهي بتغيّر المسار أو الرجوع أو بعد 10 ثوانٍ (انقطاع الشبكة) */
type Pending = { from: string; to: string } | null;
let state: Pending = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();

export function setPending(next: Pending) {
  clearTimeout(timer);
  if (next) timer = setTimeout(() => setPending(null), 10_000);
  if (state === next) return;
  state = next;
  subs.forEach((f) => f());
}
const cancel = () => setPending(null);
const subscribe = (f: () => void) => {
  if (!subs.size) window.addEventListener('popstate', cancel);
  subs.add(f);
  return () => { subs.delete(f); if (!subs.size) window.removeEventListener('popstate', cancel); };
};
/** وجهة التنقل الجاري من هذا المسار، أو null */
export function usePending(path: string): string | null {
  const p = useSyncExternalStore(subscribe, () => state, () => null);
  return p && p.from === path ? p.to : null;
}

/** شكل الهيكل لكل تبويب. غيرها ينتقل بلا هيكل */
export const TAB_SKELETON: Record<string, 'home' | 'grid' | 'list'> = { '/': 'home', '/products': 'grid', '/wishlist': 'grid', '/cart': 'list', '/account': 'list' };

/** زائر في صفحة الدخول يضغط «حسابي» فيعود إليها نفسها: المسار لا يتغير، فلا انتظار */
export const tracksNav = (from: string, to: string) => from !== to && to in TAB_SKELETON && !(to === '/account' && ['/login', '/signup'].includes(from));
