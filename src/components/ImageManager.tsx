'use client';
import Icon from '@/components/Icon';
import { useRef, useState } from 'react';
import { uploadImage } from '@/lib/image-upload';

const MAX_IMAGES = 9;          // رئيسية + 8 إضافية
type Item = { key: string; url?: string; preview?: string; status: 'done' | 'uploading' | 'error'; error?: string };

/** قائمة صور المنتج: الأولى هي الرئيسية. onChange يعيد روابط الصور المرفوعة بالترتيب */
export default function ImageManager({ initial, onChange, onUploading }: { initial: string[]; onChange: (urls: string[]) => void; onUploading?: (n: number) => void }) {
  const [items, setItems] = useState<Item[]>(initial.map((url) => ({ key: url, url, status: 'done' })));
  const [link, setLink] = useState('');
  const [msg, setMsg] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const commit = (next: Item[]) => {
    setItems(next);
    onChange(next.filter((i) => i.status === 'done' && i.url).map((i) => i.url!));
    onUploading?.(next.filter((i) => i.status === 'uploading').length);
  };

  async function addFiles(files: FileList | null) {
    setMsg('');
    if (!files?.length) return;
    const room = MAX_IMAGES - items.length;
    if (room <= 0) return setMsg(`الحد ${MAX_IMAGES} صور`);
    const picked = [...files].slice(0, room);
    if (files.length > room) setMsg(`أُضيفت ${room} فقط (الحد ${MAX_IMAGES} صور)`);
    const pending: Item[] = picked.map((f) => ({ key: crypto.randomUUID(), preview: URL.createObjectURL(f), status: 'uploading' }));
    let cur = [...items, ...pending];
    commit(cur);
    await Promise.all(picked.map(async (f, i) => {
      const key = pending[i].key;
      let patch: Partial<Item>;
      try { patch = { url: await uploadImage(f, 'products'), status: 'done' }; }
      catch (e) { patch = { status: 'error', error: e instanceof Error ? e.message : 'تعذّر الرفع' }; }
      cur = cur.map((it) => (it.key === key ? { ...it, ...patch } : it));
      commit(cur);
    }));
    if (input.current) input.current.value = '';
  }

  function addLink() {
    const u = link.trim();
    if (!/^https:\/\/\S+$/.test(u)) return setMsg('الرابط يجب أن يبدأ بـ https://');
    if (items.length >= MAX_IMAGES) return setMsg(`الحد ${MAX_IMAGES} صور`);
    commit([...items, { key: u + Date.now(), url: u, status: 'done' }]); setLink(''); setMsg('');
  }
  const remove = (key: string) => commit(items.filter((i) => i.key !== key));
  const makeMain = (key: string) => { const it = items.find((i) => i.key === key)!; commit([it, ...items.filter((i) => i.key !== key)]); };
  const move = (key: string, d: -1 | 1) => {
    const i = items.findIndex((x) => x.key === key), j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items]; [next[i], next[j]] = [next[j], next[i]]; commit(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm">صور المنتج <span className="text-neutral-500">(الأولى هي الرئيسية، حتى {MAX_IMAGES})</span></span>
        <button type="button" onClick={() => input.current?.click()} disabled={items.length >= MAX_IMAGES} className="btn-ghost">
          <Icon name="upload-simple" className="h-[18px] w-[18px]" />
          رفع صور من الجهاز
        </button>
        {/* accept=image/* يفتح الألبوم أو الكاميرا أو الملفات في الجوال */}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>

      {items.length === 0 ? (
        <button type="button" onClick={() => input.current?.click()}
          className="flex h-32 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-neutral-300 text-sm text-neutral-500 transition hover:border-brand hover:text-accent">
          <span className="text-2xl">＋</span>اضغط لاختيار صور من الألبوم أو الملفات
        </button>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {items.map((it, i) => (
            <li key={it.key} className={`group relative aspect-square overflow-hidden rounded-xl border ${i === 0 ? 'border-brand ring-2 ring-brand/40' : 'border-neutral-200'}`}>
              <img src={it.url ?? it.preview} alt="" className={`h-full w-full object-cover ${it.status === 'uploading' ? 'opacity-40' : ''}`} />
              {i === 0 && <span className="absolute start-1 top-1 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-brand-ink">الرئيسية</span>}
              {it.status === 'uploading' && <span className="absolute inset-0 grid place-items-center text-xs font-bold">جارٍ الرفع…</span>}
              {it.status === 'error' && <span className="absolute inset-0 grid place-items-center bg-red-50/90 p-1 text-center text-[11px] text-red-700">{it.error}</span>}
              {it.status !== 'uploading' && (
                <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-black/60 p-1 text-[11px] text-white">
                  <span className="flex gap-1">
                    <button type="button" aria-label="تقديم" onClick={() => move(it.key, -1)} disabled={i === 0} className="px-1 disabled:opacity-30"><Icon name="arrow-right" className="h-4 w-4" /></button>
                    <button type="button" aria-label="تأخير" onClick={() => move(it.key, 1)} disabled={i === items.length - 1} className="px-1 disabled:opacity-30"><Icon name="arrow-left" className="h-4 w-4" /></button>
                  </span>
                  {i !== 0 && it.status === 'done' && <button type="button" onClick={() => makeMain(it.key)} className="px-1">رئيسية</button>}
                  <button type="button" aria-label="حذف" onClick={() => remove(it.key)} className="px-1 text-red-300"><Icon name="x" className="h-4 w-4" /></button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="أو الصق رابط صورة https://" dir="ltr" maxLength={500} className="input py-2 text-sm"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} />
        <button type="button" onClick={addLink} className="btn-ghost whitespace-nowrap">إضافة رابط</button>
      </div>
      {msg && <p className="text-xs text-red-600">{msg}</p>}
      <p className="text-xs text-neutral-500">JPG أو PNG أو WEBP أو GIF، حتى 5 ميجابايت. تُصغَّر الصور تلقائيًا قبل الرفع.</p>
    </div>
  );
}
