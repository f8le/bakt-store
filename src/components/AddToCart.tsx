'use client';
import Icon from '@/components/Icon';
import { useEffect, useRef, useState } from 'react';
import { useCart } from './CartProvider';
import { pop } from './motion';

/** زر «أضف للسلة» داخل بطاقة المنتج */
export default function AddToCart({ productId, name, inStock }: { productId: string; name: string; inStock: boolean }) {
  const { add, ready } = useCart();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const click = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = add(productId, 1);
    if (r.ok) pop(e.currentTarget.querySelector('span'));
    setNote({ ok: r.ok, text: r.ok ? 'أُضيف للسلة' : r.reason ?? 'تعذّرت الإضافة' });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 2200);
  };
  if (!inStock) return <button type="button" disabled className="btn w-full px-2 py-2.5 text-sm">غير متوفر</button>;
  // حتى تُحمَّل السلة المحفوظة، وإلا حلّت الإضافة محلها
  return (
    <button type="button" onClick={click} disabled={!ready} aria-label={note ? undefined : `أضف ${name} للسلة`} className="btn w-full px-2 py-2.5 text-sm disabled:opacity-100">
      <span aria-live="polite" className="inline-flex items-center gap-1.5">{note?.ok && <Icon name="check" className="h-4 w-4" />}{note?.text ?? 'أضف للسلة'}</span>
    </button>
  );
}
