'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Spinner from './Spinner';

type Props = { open: boolean; title: string; message: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void };

export default function ConfirmDialog({ open, title, message, confirmLabel = 'تأكيد', cancelLabel = 'إلغاء', danger, busy, onConfirm, onCancel }: Props) {
  const [closing, setClosing] = useState(false);       // نبقي النافذة لحين انتهاء حركة الخروج
  const wasOpen = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const show = open || closing;                          // تُرسم في نفس دورة الفتح (بلا مرحلة وسيطة)

  useEffect(() => {
    if (open) { wasOpen.current = true; setClosing(false); return; }
    if (!wasOpen.current) return;
    wasOpen.current = false; setClosing(true);
    const t = setTimeout(() => setClosing(false), 190);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {                                       // التركيز + قفل التمرير + استعادة التركيز
    if (!open) return;
    prevFocus.current = document.activeElement as HTMLElement | null;
    const html = document.documentElement; const old = html.style.overflow; html.style.overflow = 'hidden';
    cancelBtn.current?.focus();
    return () => { html.style.overflow = old; prevFocus.current?.focus?.(); };
  }, [open]);

  useEffect(() => {                                       // Escape + حبس Tab داخل النافذة
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) { e.preventDefault(); onCancel(); }
      if (e.key !== 'Tab' || !panel.current) return;
      const f = Array.from(panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'));
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!panel.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!show) return null;
  return createPortal(
    <div className="dialog-backdrop" data-closing={!open ? 'true' : 'false'} onPointerDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div ref={panel} role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-msg" className="dialog card p-5 shadow-2xl">
        <h2 id="dlg-title" className="text-lg font-bold">{title}</h2>
        <p id="dlg-msg" className="mt-2 text-sm leading-6 text-ink-2">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelBtn} type="button" className="btn-ghost" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
          <button type="button" data-loading={busy ? 'true' : 'false'} aria-busy={busy}
            className={`btn !py-2 text-sm ${danger ? '!bg-red-600 hover:!bg-red-700' : ''}`} disabled={busy} onClick={onConfirm}>
            {busy && <Spinner />}{confirmLabel}
          </button>
        </div>
      </div>
    </div>, document.body);
}
