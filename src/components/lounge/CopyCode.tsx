'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
export default function CopyCode({ code }: { code: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(code); setOk(true); setTimeout(() => setOk(false), 2000); } catch {} }} className="flex h-12 w-full items-center justify-between rounded-xl bg-brand-ink px-4 font-mono text-lg font-bold text-accent">
      <span dir="ltr" className="select-text">{code}</span><span className="flex items-center gap-1 font-sans text-sm"><Icon name={ok ? 'check' : 'copy'} className="h-4 w-4" />{ok ? 'انتسخ' : 'نسخ'}</span>
    </button>
  );
}
