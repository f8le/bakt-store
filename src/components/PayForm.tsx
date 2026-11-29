'use client';
import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';

type Cfg = { orderId: string; amount: number; description: string; publishableKey: string; callbackUrl: string };
declare global { interface Window { Moyasar?: { init: (c: Record<string, unknown>) => void } } }

// إعدادات Moyasar.init ومنطق الدفع بلا أي تغيير. أُضيف فقط: هيكل تحميل، ورسالة عند تعذّر تحميل النموذج.
// نجاح الدفع لا يُعرض هنا أبدًا: تؤكده صفحة الطلب من قاعدة البيانات بعد وصول الـ Webhook.
export default function PayForm(c: Cfg) {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const host = useRef<HTMLDivElement>(null);

  const init = useCallback(() => {
    if (!window.Moyasar || document.querySelector('.mysr-form')?.childElementCount) return;
    window.Moyasar.init({
      element: '.mysr-form', amount: c.amount, currency: 'SAR', description: c.description,
      publishable_api_key: c.publishableKey, callback_url: c.callbackUrl, methods: ['creditcard'],
      metadata: { order_id: c.orderId },
    });
  }, [c.amount, c.callbackUrl, c.description, c.orderId, c.publishableKey]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const mo = new MutationObserver(() => { if (el.childElementCount > 0) setPhase('ready'); });
    mo.observe(el, { childList: true });
    const t = setTimeout(() => setPhase((p) => (p === 'loading' ? 'failed' : p)), 12000);
    return () => { mo.disconnect(); clearTimeout(t); };
  }, []);

  return (
    <>
      <link rel="stylesheet" href="https://cdn.moyasar.com/mpf/1.15.0/moyasar.css" />
      <Script src="https://cdn.moyasar.com/mpf/1.15.0/moyasar.js" strategy="afterInteractive" onReady={init} onError={() => setPhase('failed')} />
      <div className="pay-light relative" aria-busy={phase === 'loading'}>
        {phase === 'loading' && (
          <div className="absolute inset-0 space-y-3 p-4" role="status"><span className="sr-only">جارٍ تحميل نموذج الدفع الآمن…</span>
            <div className="skeleton h-4 w-1/3" /><div className="skeleton h-12 w-full" /><div className="skeleton h-4 w-1/4" /><div className="skeleton h-12 w-full" /><div className="skeleton h-12 w-full" /></div>)}
        <div ref={host} className="mysr-form" />
        {phase === 'failed' && <p role="alert" className="anim-pop rounded-lg bg-red-50 p-3 text-sm text-red-700">تعذّر تحميل نموذج الدفع. تحقق من اتصالك ثم حدّث الصفحة.</p>}
      </div>
    </>
  );
}
