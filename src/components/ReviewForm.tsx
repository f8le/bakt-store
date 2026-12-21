'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { pop } from './motion';

/** النجوم حتى المختارة تنبض واحدة تلو الأخرى */
function popStars(group: HTMLElement | null, upTo: number) {
  group?.querySelectorAll('svg').forEach((svg, k) => { if (k < upTo) pop(svg, 1.35, 460, k * 60); });
}

const LABELS = ['', 'سيئ', 'مقبول', 'جيد', 'جيد جدًا', 'ممتاز'];

export default function ReviewForm({ productId, initial }: { productId: string; initial: { rating: number; comment: string | null } | null }) {
  const router = useRouter();
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [editing, setEditing] = useState(!initial);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setMsg({ ok: false, t: 'اختر عدد النجوم أولًا' });
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/me/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, rating, comment: comment.trim() || null }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ ok: false, t: d.error ?? 'تعذّر حفظ التقييم' });
      setMsg({ ok: true, t: initial ? 'تم تعديل تقييمك' : 'شكرًا! تم نشر تقييمك' });
      setEditing(false); router.refresh();
    } catch { setMsg({ ok: false, t: 'تحقق من اتصالك وحاول مجددًا' }); }
    finally { setBusy(false); }
  }

  if (!editing) return (
    <div className="card flex items-center justify-between gap-3 p-4 text-sm">
      <span className={msg?.ok ? 'text-green-700' : 'text-neutral-500'}>{msg?.t ?? 'قيّمت هذا المنتج.'}</span>
      <button type="button" className="btn-ghost" onClick={() => { setEditing(true); setMsg(null); }}>تعديل تقييمي</button>
    </div>
  );
  const shown = hover || rating;
  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <h3 className="font-bold">{initial ? 'تعديل تقييمك' : 'قيّم المنتج'}</h3>
      <div className="flex items-center gap-3">
        <div className="flex gap-1" role="radiogroup" aria-label="عدد النجوم" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} — ${LABELS[i]}`}
              onClick={(e) => { setRating(i); popStars(e.currentTarget.parentElement, i); }} onMouseEnter={() => setHover(i)} className="rounded transition hover:scale-110">
              <svg viewBox="0 0 24 24" className={`h-8 w-8 ${i <= shown ? 'text-amber-400' : 'text-neutral-300'}`} fill="currentColor" aria-hidden="true">
                <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
              </svg>
            </button>
          ))}
        </div>
        <span className="text-sm text-neutral-500">{LABELS[shown]}</span>
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={3} className="input" placeholder="اكتب رأيك (اختياري)" />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-neutral-400">{comment.length}/500</span>
        <div className="flex gap-2">
          {initial && <button type="button" className="btn-ghost" onClick={() => { setEditing(false); setRating(initial.rating); setComment(initial.comment ?? ''); setMsg(null); }}>إلغاء</button>}
          <button className="btn py-2" disabled={busy}>{busy ? '…' : initial ? 'حفظ التعديل' : 'نشر التقييم'}</button>
        </div>
      </div>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
    </form>
  );
}
