'use client';
import { useState } from 'react';
import { CopyButton } from './motion';

export default function SecretReveal({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code dir="ltr" className="min-w-0 flex-1 break-all rounded-lg bg-neutral-100 px-3 py-2 text-sm">{shown ? value : '••••••••••••••••'}</code>
      <button className="btn-ghost" onClick={() => setShown((s) => !s)}>{shown ? 'إخفاء' : 'إظهار'}</button>
      <CopyButton value={value} />
    </div>
  );
}
