'use client';
import { useEffect } from 'react';

const KEY = 'bakt-staff';
/** يوضع في لوحة الموظف: يفعّل حساب وقته في هذا المتصفح */
export function StaffFlag({ on }: { on: boolean }) {
  useEffect(() => {
    try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { return; }
    if (on) window.dispatchEvent(new Event(KEY));
  }, [on]);
  return null;
}

/**
 * نبضة كل دقيقة من متصفح الموظف فقط، في اللوحة والمتجر، ما دامت الصفحة ظاهرة ويستخدمها (لمس أو تمرير أو كتابة خلال دقيقتين).
 * العملاء لا يرسلون شيئًا. الوقت نفسه يُحسب في القاعدة.
 */
export default function StaffPing() {
  useEffect(() => {
    let used = Date.now(), sent = 0;
    const flagged = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
    const beat = async () => {
      if (!flagged() || document.visibilityState !== 'visible' || Date.now() - used > 120_000 || Date.now() - sent < 20_000) return;
      sent = Date.now();
      const r = await fetch('/api/staff/ping', { method: 'POST' }).catch(() => null);
      if (r?.ok && (await r.json().catch(() => null))?.staff === false) try { localStorage.removeItem(KEY); } catch {}
    };
    const use = () => { const idle = Date.now() - used; used = Date.now(); if (idle > 120_000) void beat(); };
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchmove'] as const;
    evs.forEach((e) => window.addEventListener(e, use, { passive: true }));
    const onFlag = () => { void beat(); };
    window.addEventListener(KEY, onFlag);
    document.addEventListener('visibilitychange', onFlag);
    const t = setInterval(beat, 60_000);
    onFlag();
    return () => { clearInterval(t); evs.forEach((e) => window.removeEventListener(e, use)); window.removeEventListener(KEY, onFlag); document.removeEventListener('visibilitychange', onFlag); };
  }, []);
  return null;
}
