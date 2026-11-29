'use client';
import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';

export default function SecretReveal({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code dir="ltr" className="min-w-0 flex-1 break-all rounded-lg bg-surface-2 px-3 py-2 text-sm">{shown ? value : '••••••••••••••••'}</code>
      <button className="btn-ghost" onClick={() => setShown((s) => !s)}>{shown ? 'إخفاء' : 'إظهار'}</button>
      <button className="btn-ghost" onClick={async () => { try { await navigator.clipboard.writeText(value); setCopied(true); toast.success('تم نسخ المنتج'); setTimeout(() => setCopied(false), 1500); } catch { toast.error('تعذّر النسخ، انسخه يدويًا'); } }}>{copied ? 'تم النسخ' : 'نسخ'}</button>
    </div>
  );
}
