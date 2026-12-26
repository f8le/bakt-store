'use client';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { onlineLabel } from '@/lib/lounge';
import { LOUNGE_EVENT } from '@/lib/notices';

const load = () => import('./LoungePanel');
const LoungePanel = dynamic(load, { ssr: false });
type Tab = 'chat' | 'board';
const PULSE = 30_000, SEEN = 'bakt_lounge_seen';
type Pulse = { online: number; last: number; events: { id: number; body: string }[] };

/** الزر العائم: عدد المتواجدين، وإشعار التسليم لمن يتصفح المتجر والاستراحة مقفلة */
export default function LoungeWidget() {
  const path = usePathname();
  const hidden = path.startsWith('/admin') || path.startsWith('/pay/');       // لا نشتّت الدفع ولا الإدارة
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState<number | null>(null);                    // null = الخدمة لم ترد بعد، فلا زر
  const [toast, setToast] = useState<string | null>(null);
  const fab = useRef<HTMLButtonElement>(null);
  const [start, setStart] = useState<{ tab: Tab; k: number }>({ tab: 'chat', k: 0 });

  useEffect(() => { if (hidden) setOpen(false); }, [hidden]);
  // من إشعار: رابط ‎/?lounge=1‎ أو ضغطة داخل الموقع
  useEffect(() => {
    if (hidden) return;
    const show = (t: string | null) => { if (!t) return; setStart({ tab: t === 'board' ? 'board' : 'chat', k: Date.now() }); setOpen(true); };
    const u = new URL(location.href), q = u.searchParams.get('lounge');
    if (q) { show(q); u.searchParams.delete('lounge'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
    const on = (e: Event) => show(String((e as CustomEvent).detail || '1'));
    window.addEventListener(LOUNGE_EVENT, on);
    return () => window.removeEventListener(LOUNGE_EVENT, on);
  }, [hidden, path]);
  useEffect(() => {
    if (hidden || open) return;
    let stop = false, t: ReturnType<typeof setTimeout>, hide: ReturnType<typeof setTimeout>;
    const seen = () => { try { return Number(localStorage.getItem(SEEN)) || 0; } catch { return 0; } };
    const tick = async () => {
      clearTimeout(t);
      if (document.visibilityState === 'visible') {
        try {
          const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/lounge_pulse`, { method: 'POST', headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_after: seen() }) });
          if (r.ok && !stop) {
            const d: Pulse = await r.json();
            setOnline(d.online);
            const e = d.events.at(-1);
            if (e) { setToast(e.body); clearTimeout(hide); hide = setTimeout(() => setToast(null), 7000); }
            try { localStorage.setItem(SEEN, String(d.last)); } catch {}
          }
        } catch {}
      }
      if (!stop) t = setTimeout(tick, PULSE);
    };
    const vis = () => { if (document.visibilityState === 'visible') tick(); };
    tick(); document.addEventListener('visibilitychange', vis);
    return () => { stop = true; clearTimeout(t); clearTimeout(hide); setToast(null); document.removeEventListener('visibilitychange', vis); };
  }, [hidden, open]);
  const close = useCallback(() => { setOpen(false); requestAnimationFrame(() => fab.current?.focus({ preventScroll: true })); }, []);

  if (hidden || (online === null && !open)) return null;
  return (
    <div className="lounge">
      <div role="status" className="float-fab pointer-events-none fixed end-4 z-30 mb-14 max-w-[min(20rem,calc(100vw-2rem))]">
        {toast && !open && <button type="button" onClick={() => setToast(null)} className="lounge-toast pointer-events-auto block w-full rounded-2xl border border-brand/40 bg-surface px-4 py-3 text-start text-sm font-medium leading-6 text-accent shadow-xl shadow-black/20">{toast}</button>}
      </div>
      <button ref={fab} type="button" onPointerEnter={load} onClick={() => { setToast(null); setStart({ tab: 'chat', k: 0 }); setOpen(true); }} aria-haspopup="dialog" aria-expanded={open}
        className={`float-fab fixed end-4 z-30 flex h-12 items-center gap-2 rounded-full border border-brand bg-surface px-4 text-sm font-bold shadow-lg shadow-black/20 hover:border-brand ${open ? 'invisible' : ''}`}>
        {online ? <span className="lounge-dot h-2.5 w-2.5 rounded-full" /> : <Icon name="game-controller" className="h-5 w-5 text-accent" />}
        {onlineLabel(online ?? 0)}
      </button>
      {open && <LoungePanel key={start.k} start={start.tab} onClose={close} />}
    </div>
  );
}
