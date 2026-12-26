'use client';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { parseLines } from '@/lib/inventory-lines';

const CHUNK = 500;           // حد الخادم لكل طلب

export default function InventoryAddForm({ productId, compact = false, onAdded }: { productId: string; compact?: boolean; onAdded?: (added: number, delivered: number) => void }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [res, setRes] = useState<{ ok: boolean; t: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const lines = parseLines(text), unique = new Set(lines);
    return { lines: lines.length, unique: unique.size, dup: lines.length - unique.size, items: [...unique] };
  }, [text]);

  async function loadFile(f?: File) {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return setRes({ ok: false, t: 'الملف أكبر من 2 ميجابايت' });
    const content = await f.text();
    setText((t) => (t.trim() ? `${t.trim()}\n` : '') + content);
    setRes({ ok: true, t: `قُرئ الملف «${f.name}». راجع العدد ثم اضغط «إضافة»` });
    if (file.current) file.current.value = '';
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!stats.unique) return setRes({ ok: false, t: 'أدخل عنصرًا واحدًا على الأقل' });
    setBusy(true); setRes(null);
    let added = 0, skipped = 0, delivered = 0;
    try {
      for (let i = 0; i < stats.items.length; i += CHUNK) {
        setProgress(stats.items.length > CHUNK ? `${Math.min(i + CHUNK, stats.items.length)} / ${stats.items.length}` : '');
        const r = await fetch('/api/admin/inventory', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId, items: stats.items.slice(i, i + CHUNK), batch_note: note.trim() || null }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? 'تعذّرت الإضافة');
        added += d.added; skipped += d.skipped; delivered += d.delivered ?? 0;
      }
      setRes({ ok: true, t: `أُضيف ${added} عنصر${skipped ? ` • تُخطّي ${skipped} موجود مسبقًا` : ''}${stats.dup ? ` • و${stats.dup} مكرر في القائمة` : ''}${delivered ? ` • سُلّم ${delivered} طلب كان ينتظر` : ''}` });
      onAdded?.(added, delivered); setText(''); router.refresh();
    } catch (err) {
      setRes({ ok: false, t: `${err instanceof Error ? err.message : 'تعذّرت الإضافة'}${added ? ` (أُضيف ${added} قبل الخطأ)` : ''}` });
      if (added) { onAdded?.(added, delivered); router.refresh(); }
    } finally { setBusy(false); setProgress(''); }
  }

  return (
    <form onSubmit={submit} className={compact ? 'space-y-3 rounded-xl bg-neutral-50 p-3' : 'card space-y-3 p-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {compact ? <span className="text-sm font-semibold">كود في كل سطر</span> : <h2 className="font-bold">إضافة مخزون</h2>}
        <button type="button" onClick={() => file.current?.click()} className="btn-ghost px-3 py-1.5" title="ملف .txt أو .csv بعنصر في كل سطر">رفع ملف أكواد</button>
        <input ref={file} type="file" accept=".txt,.csv,text/plain,text/csv" hidden onChange={(e) => loadFile(e.target.files?.[0])} />
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={compact ? 4 : 7} autoFocus={compact} aria-label="أكواد المخزون" dir="ltr" spellCheck={false}
        className="input font-mono text-sm leading-6" placeholder={'عنصر واحد في كل سطر (كود / حساب / مفتاح)\nXXXX-XXXX-XXXX\nuser@mail.com:password'} />
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-neutral-100 px-2.5 py-1">الأسطر: <b>{stats.lines}</b></span>
        <span className="rounded-full bg-green-50 px-2.5 py-1 text-green-700">سيُضاف حتى: <b>{stats.unique}</b></span>
        {stats.dup > 0 && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-900">مكرر في القائمة: <b>{stats.dup}</b> (سيُتخطى)</span>}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {!compact && <label className="min-w-48 flex-1 space-y-1 text-sm">ملاحظة الدفعة (اختياري)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} className="input py-2" placeholder="مثل: المورد أو تاريخ الشراء" /></label>}
        <button className="btn" disabled={busy || !stats.unique}>{busy ? `جارٍ الإضافة… ${progress}` : `إضافة ${stats.unique || ''}`}</button>
      </div>
      {!compact && <p className="text-xs text-neutral-500">المكرر (في القائمة أو الموجود مسبقًا للمنتج نفسه) يُتخطى تلقائيًا. الملفات الكبيرة تُرسل على دفعات.</p>}
      {res && <p role="status" className={`rounded-lg p-2 text-sm ${res.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{res.t}</p>}
    </form>
  );
}
