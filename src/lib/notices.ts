import type { IconName } from './icons';
import { guestToken } from './lounge';

export type Kind = 'order' | 'stock' | 'review' | 'customer' | 'prize' | 'reply' | 'challenge' | 'match';
export type Notice = { id: number; kind: Kind; title: string; body: string; url: string; read: boolean; at: number };
export type NoticeSync = { unread: number; last: number; new: Notice[]; items: Notice[]; flush: boolean };
export const NOTICE_ICONS: Record<Kind, IconName> = { order: 'package', stock: 'stack', review: 'star', customer: 'user', prize: 'trophy', reply: 'arrow-bend-up-left', challenge: 'sword', match: 'game-controller' };
/** حدث داخلي: افتح الاستراحة (detail = التبويب) */
export const LOUNGE_EVENT = 'bakt-lounge';
/** أثناء فتح الاستراحة: التبويب الظاهر، حتى لا نكرر ما يراه أمامه */
export const loungeShows = (kind: Kind, tab?: string) => (kind === 'challenge' || kind === 'match' ? !!tab : kind === 'reply' && tab === 'chat');

export function agoText(at: number, now = Date.now()) {
  const m = Math.floor((now - at) / 60_000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return m < 1 ? 'الآن' : m < 60 ? `قبل ${m} د` : h < 24 ? `قبل ${h} س` : d < 7 ? `قبل ${d} ي` : new Date(at).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short' });
}
/** رمز الزائر إن سبق ودخل الاستراحة، وإلا null (لا ننشئ واحدًا) */
export function knownGuest() { try { return localStorage.getItem('bakt_lounge') ? guestToken(localStorage) : null; } catch { return null; } }
export const pingPush = () => { void fetch('/api/push/flush', { method: 'POST', keepalive: true }).catch(() => {}); };

// ---------- إشعارات الجوال ----------
export type PushState = 'install' | 'unsupported' | 'off' | 'denied' | 'on';
type Env = { ua: string; touch: number; standalone: boolean; push: boolean; permission?: NotificationPermission; subscribed: boolean };
/** الآيفون لا يسمح بالإشعارات إلا بعد إضافة الموقع للشاشة الرئيسية */
export function pushState(e: Env): PushState {
  const ios = /iPhone|iPad|iPod/.test(e.ua) || (/Macintosh/.test(e.ua) && e.touch > 1);
  if (!e.push) return ios && !e.standalone ? 'install' : 'unsupported';
  return e.permission === 'denied' ? 'denied' : e.permission === 'granted' && e.subscribed ? 'on' : 'off';
}
const hasPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const currentSub = async () => (hasPush() ? (await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription()) ?? null : null);
export async function readPush(): Promise<PushState> {
  return pushState({ ua: navigator.userAgent, touch: navigator.maxTouchPoints, push: hasPush(), standalone: matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone,
    permission: hasPush() ? Notification.permission : undefined, subscribed: !!(await currentSub().catch(() => null)) });
}
export const subArgs = (s: PushSubscription) => { const j = s.toJSON(); return { p_endpoint: s.endpoint, p_p256dh: j.keys!.p256dh.replace(/=+$/, ''), p_auth: j.keys!.auth.replace(/=+$/, '') }; };
/** يجب أن يُستدعى من ضغطة زر: طلب الإذن أولًا قبل أي انتظار، وإلا يرفضه سفاري */
export async function subscribePush(): Promise<PushSubscription | null> {
  if ((await Notification.requestPermission()) !== 'granted') return null;
  await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
  const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription();
  if (old) return old;
  const r = await fetch('/api/push/key'); if (!r.ok) throw new Error('key');
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: (await r.json()).key });
}
