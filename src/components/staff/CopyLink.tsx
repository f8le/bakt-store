'use client';
import { useState } from 'react';
import Icon from '../Icon';

export default function CopyLink({ url }: { url: string }) {
  const [msg, setMsg] = useState('نسخ');
  return (
    <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2 ps-3">
      <span dir="ltr" className="min-w-0 flex-1 truncate text-start text-sm">{url.replace(/^https?:\/\//, '')}</span>
      <button type="button" className="btn shrink-0 px-3! py-2! text-sm" aria-live="polite" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setMsg('تم النسخ'); } catch { setMsg('ما انسخ'); }
        setTimeout(() => setMsg('نسخ'), 1800);
      }}><Icon name={msg === 'تم النسخ' ? 'check' : 'copy'} className="h-4 w-4" />{msg}</button>
    </div>
  );
}
