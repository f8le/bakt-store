'use client';
import { useRef, useState } from 'react';
import { formatSAR } from '@/lib/format';
import Spinner from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';

type Phase = 'idle' | 'loading' | 'redirecting';

// منطق إنشاء الطلب (Idempotency-Key، الكمية، المسارات) كما هو. أُضيفت الحالات البصرية فقط.
// الإجمالي المعروض للعرض فقط: السعر الحقيقي يُحسب في الخادم من قاعدة البيانات.
export default function BuyButton({ productId, slug, inStock, unitHalalas }: { productId: string; slug: string; inStock: boolean; unitHalalas: number }) {
  const [qty, setQty] = useState(1);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');
  const idem = useRef(crypto.randomUUID());   // ضغطات متتالية = نفس الطلب
  const toast = useToast();
  const busy = phase !== 'idle';

  async function buy() {
    if (busy) return;                          // يمنع النقر المتكرر
    setPhase('loading'); setError('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem.current },
        body: JSON.stringify({ productId, quantity: qty }),
      });
      if (res.status === 401) { window.location.href = `/login?next=${encodeURIComponent(`/products/${slug}`)}`; return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { const m = data.error ?? 'تعذّر إنشاء الطلب'; setError(m); toast.error(m); setPhase('idle'); return; }
      idem.current = crypto.randomUUID();      // الشراء التالي طلب جديد
      setPhase('redirecting');                 // تم إنشاء الطلب فقط. الدفع لم يتم بعد
      window.location.href = `/pay/${data.orderId}`;
    } catch { const m = 'تحقق من اتصالك بالإنترنت وحاول مجددًا'; setError(m); toast.error(m); setPhase('idle'); }
  }

  if (!inStock) return <button className="btn w-full" disabled>غير متوفر حاليًا</button>;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <span id="qty-label" className="text-sm text-ink-2">الكمية</span>
        <div role="group" aria-labelledby="qty-label" className="inline-flex items-center overflow-hidden rounded-xl border border-line bg-surface-2">
          <button type="button" aria-label="تقليل الكمية" disabled={qty <= 1 || busy} onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="grid h-11 w-11 place-items-center text-xl transition active:scale-90 hover:bg-white/5 disabled:opacity-40">−</button>
          <output key={qty} aria-live="polite" className="bump w-10 text-center text-lg font-bold">{qty}</output>
          <button type="button" aria-label="زيادة الكمية" disabled={qty >= 5 || busy} onClick={() => setQty((q) => Math.min(5, q + 1))}
            className="grid h-11 w-11 place-items-center text-xl transition active:scale-90 hover:bg-white/5 disabled:opacity-40">+</button>
        </div>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-ink-2">الإجمالي</span>
        <span key={qty} className="bump text-2xl font-bold">{formatSAR(unitHalalas * qty)}</span>
      </div>
      <button onClick={buy} disabled={busy} data-loading={busy ? 'true' : 'false'} aria-busy={busy} className="btn min-h-[3.25rem] w-full text-lg">
        {phase === 'idle' && 'اشترِ الآن'}
        {phase === 'loading' && <><Spinner />جارٍ إنشاء الطلب…</>}
        {phase === 'redirecting' && <><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>تم إنشاء الطلب، جارٍ التحويل للدفع…</>}
      </button>
      {error && <p role="alert" className="anim-pop rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    </div>
  );
}
