'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import SoundToggle from './SoundToggle';
import { listenForTouch, play } from '@/lib/sound';
import { LOUNGE_EVENT, NOTICE_ICONS, agoText, currentSub, knownGuest, loungeShows, pingPush, readPush, subArgs, subscribePush, type Notice, type NoticeSync, type PushState } from '@/lib/notices';

const POLL = 25_000, SEEN = 'bakt_notice_seen';
/** اتصال مباشر بالقاعدة. المكتبة تُحمّل بعد الصفحة، ولمن له إشعارات فقط */
async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { browserClient } = await import('@/lib/supabase/browser');
  const { data, error } = await browserClient().rpc(fn, args);
  if (error) throw error;
  return data as T;
}

/** الجرس في الشريط العلوي: طلبات ومخزون وتقييمات للمالك، وطلبات العميل، وردود وتحديات الاستراحة */
export default function NoticeBell({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const [unread, setUnread] = useState<number | null>(null);             // null = لم يرد بعد، أو زائر لم يدخل الاستراحة
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[] | null>(null);
  const [toast, setToast] = useState<Notice | null>(null);
  const [failed, setFailed] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), refresh = useRef<() => void>(() => {});
  const token = useCallback(() => (loggedIn ? null : knownGuest()), [loggedIn]);

  const go = useCallback((url: string) => {
    setToast(null); setOpen(false);
    const u = new URL(url, location.origin), tab = u.searchParams.get('lounge');
    if (tab && !/^\/(admin|pay\/)/.test(location.pathname)) window.dispatchEvent(new CustomEvent(LOUNGE_EVENT, { detail: tab }));
    else router.push(u.pathname + u.search);
  }, [router]);

  useEffect(listenForTouch, []);
  useEffect(() => {
    let stop = false, busy = false, first = true, t: ReturnType<typeof setTimeout>, hide: ReturnType<typeof setTimeout>;
    const seen = () => { try { return Number(localStorage.getItem(SEEN)) || 0; } catch { return 0; } };
    const tick = async () => {
      clearTimeout(t);
      const tok = token();
      if (!busy && document.visibilityState === 'visible' && (loggedIn || tok)) {
        busy = true;
        try {
          const d = await call<NoticeSync>('notices_sync', { p_token: tok, p_after: seen(), p_list: false });
          if (!stop) {
            setUnread(d.unread);
            const n = d.new.filter((x) => !loungeShows(x.kind, document.documentElement.dataset.lounge)).at(-1);
            if (n) { setToast(n); play(n.kind === 'challenge' ? 'challenge' : 'notice'); clearTimeout(hide); hide = setTimeout(() => setToast(null), 8000); }
            try { localStorage.setItem(SEEN, String(d.last)); } catch {}
            if (d.flush) pingPush();
          }
        } catch { /* نحاول في النبضة القادمة */ }
        busy = false;
      }
      if (!stop) t = setTimeout(tick, POLL);
      // الجهاز المشترك يتبع الحساب الحالي: بعد الدخول أو الخروج يتحدّث صاحبه
      if (first) { first = false; const s = await currentSub().catch(() => null); if (s && !stop) void call('push_save', { ...subArgs(s), p_token: tok }).catch(() => {}); }
    };
    refresh.current = tick;
    const vis = () => { if (document.visibilityState === 'visible') void tick(); };
    const sw = (e: MessageEvent) => { if (e.data === 'bakt-notice') void tick(); else if (typeof e.data?.open === 'string' && e.data.open.startsWith('/')) go(e.data.open); };
    void tick();
    document.addEventListener('visibilitychange', vis); navigator.serviceWorker?.addEventListener('message', sw);
    return () => { stop = true; clearTimeout(t); clearTimeout(hide); document.removeEventListener('visibilitychange', vis); navigator.serviceWorker?.removeEventListener('message', sw); };
  }, [loggedIn, token, go]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const d = await call<NoticeSync>('notices_sync', { p_token: token(), p_after: 0, p_list: true });
      setItems(d.items);
      if (d.unread) { await call('notices_read', { p_token: token(), p_upto: d.last }); }
      setUnread(0);
      try { localStorage.setItem(SEEN, String(d.last)); } catch {}
    } catch { setFailed(true); }
  }, [token]);
  const show = () => { setToast(null); setOpen(true); void load(); };
  const close = useCallback(() => { setOpen(false); btn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!open) return;
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };          // على الصفحة: زر التفعيل يختفي بعد ضغطه فيضيع التركيز
    document.addEventListener('keydown', key); document.documentElement.dataset.bell = '1';       // يخفي الأزرار العائمة تحت القائمة
    return () => { document.removeEventListener('keydown', key); delete document.documentElement.dataset.bell; };
  }, [open, close]);

  if (unread === null) return null;
  return (
    <>
      <button ref={btn} type="button" onClick={() => (open ? close() : show())} aria-label={unread ? `الإشعارات، ${unread} جديد` : 'الإشعارات'} aria-expanded={open} aria-haspopup="dialog" title="الإشعارات"
        className="relative grid h-10 w-10 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
        <Icon name="bell" className="h-6 w-6" />
        {unread > 0 && <span className="absolute end-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-bold leading-none tabular-nums text-brand-ink">{unread > 9 ? '+9' : unread}</span>}
      </button>
      {open && (
        // نسبةً إلى الشريط لا الشاشة: backdrop-blur يحصر fixed داخله
        <div className="absolute inset-x-0 top-full z-10">
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={close} className="absolute left-1/2 top-0 h-dvh w-screen -translate-x-1/2 cursor-default bg-black/50" />
          <div ref={box} role="dialog" aria-label="الإشعارات" tabIndex={-1}
            className="search-panel absolute inset-x-0 top-0 overflow-y-auto overscroll-contain rounded-b-2xl border border-t-0 border-neutral-200 bg-page shadow-xl outline-none sm:inset-x-auto sm:end-4 sm:w-[400px]">
            <div className="flex items-center justify-between px-4 pb-2 pt-4"><h2 className="font-bold">الإشعارات</h2><div className="-me-2 flex"><SoundToggle /><button type="button" onClick={close} aria-label="إغلاق" className="grid h-11 w-11 place-items-center text-neutral-500 hover:text-neutral-900"><Icon name="x" className="h-5 w-5" /></button></div></div>
            <PushCard token={token} />
            {failed ? <p role="alert" className="p-6 text-center text-sm text-neutral-600">ما قدرنا نجيب إشعاراتك. <button type="button" onClick={load} className="font-bold text-accent">جرّب مرة ثانية</button></p>
              : !items ? <div className="space-y-2 p-4" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />)}</div>
              : !items.length ? <p className="px-6 py-10 text-center text-sm leading-7 text-neutral-500">ما عندك إشعارات. طلباتك والردود عليك وتحدياتك تظهر هنا.</p>
              : <ul className="divide-y divide-neutral-200 border-t border-neutral-200">{items.map((n) => (
                <li key={n.id}><button type="button" onClick={() => go(n.url)} className={`flex w-full items-start gap-3 px-4 py-3 text-start transition hover:bg-neutral-100 ${n.read ? '' : 'bg-brand/10'}`}><Body n={n} /><time className="shrink-0 pt-0.5 text-xs text-neutral-500">{agoText(n.at)}</time></button></li>
              ))}</ul>}
          </div>
        </div>
      )}
      {createPortal(
        <div role="status" className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[60] mx-auto max-w-sm">
          {toast && !open && (
            <div key={toast.id} className="notice-toast pointer-events-auto flex items-start rounded-2xl border border-neutral-200 bg-surface shadow-xl">
              <button type="button" onClick={() => go(toast.url)} className="flex min-w-0 flex-1 items-start gap-3 py-3 ps-4 text-start"><Body n={toast} /></button>
              <button type="button" onClick={() => setToast(null)} aria-label="إخفاء" className="grid h-11 w-11 shrink-0 place-items-center text-neutral-500"><Icon name="x" className="h-4 w-4" /></button>
            </div>
          )}
        </div>, document.body)}
    </>
  );
}

const Body = ({ n }: { n: Notice }) => (
  <>
    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/15 text-accent"><Icon name={NOTICE_ICONS[n.kind] ?? 'bell'} className={`h-5 w-5 ${n.kind === 'reply' ? '-scale-x-100' : ''}`} /></span>
    <span className="min-w-0 flex-1 text-sm leading-6"><span className="block font-bold">{n.title}</span>{n.body && <span className="line-clamp-2 break-words text-neutral-600">{n.body}</span>}</span>
  </>
);

function PushCard({ token }: { token: () => string | null }) {
  const [st, setSt] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(false);
  useEffect(() => { void readPush().then(setSt); }, []);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setErr(false); try { await f(); } catch { setErr(true); } setSt(await readPush()); setBusy(false); };
  const on = () => run(async () => {
    const s = await subscribePush(); if (!s) return;
    try { await call('push_save', { ...subArgs(s), p_token: token() }); } catch (e) { await s.unsubscribe(); throw e; }       // لا نقول «مفعّلة» والقاعدة لا تعرف الجهاز
  });
  const off = () => run(async () => { const s = await currentSub(); if (s) { await call('push_drop', { p_endpoint: s.endpoint }); await s.unsubscribe(); } });
  if (!st || st === 'unsupported') return null;
  if (st === 'on') return <p className="flex items-center justify-between px-4 pb-3 text-sm text-neutral-600"><span className="flex items-center gap-2"><Icon name="check-circle" className="h-5 w-5 text-accent" />إشعارات هذا الجهاز مفعّلة</span><button type="button" disabled={busy} onClick={off} className="p-1 text-neutral-500 underline-offset-4 hover:underline">إيقاف</button></p>;
  return (
    <div className="mx-4 mb-4 flex items-start gap-3 rounded-2xl border border-neutral-200 bg-surface p-4 text-sm leading-6">
      <Icon name="device-mobile" className="mt-0.5 h-6 w-6 text-accent" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-bold">توصلك حتى والموقع مقفل</p>
        {st === 'install' ? <ol className="list-inside list-decimal space-y-1 text-neutral-600"><li>اضغط زر المشاركة <Icon name="export" className="inline h-4 w-4 align-[-2px]" /> في سفاري</li><li>اختر «إضافة إلى الشاشة الرئيسية»</li><li>افتح بكت من الأيقونة، وسجّل دخولك، ثم اضغط الجرس</li></ol>
          : st === 'denied' ? <p className="text-neutral-600">الإشعارات ممنوعة لهذا الموقع. اسمح بها من إعدادات جهازك ثم ارجع هنا.</p>
          : <button type="button" disabled={busy} onClick={on} className="btn px-4 py-2 text-sm">{busy ? 'لحظة…' : 'فعّل الإشعارات'}</button>}
        {err && <p role="alert" className="text-red-700">ما تفعّلت، جرّب مرة ثانية.</p>}
      </div>
    </div>
  );
}
