'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function LoungeButton({ body, label, done, className = 'btn' }: { body: object; label: string; done?: string; className?: string }) {
  const router = useRouter(); const [s, set] = useState<{ busy?: boolean; msg?: string; bad?: boolean }>({});
  return (
    <div className="space-y-2">
      <button type="button" disabled={s.busy} className={className} onClick={async () => {
        set({ busy: true });
        const r = await fetch('/api/admin/lounge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
        const d = await r?.json().catch(() => ({}));
        set(r?.ok ? { msg: done } : { msg: d?.error ?? 'تعذّر التنفيذ', bad: true }); if (r?.ok) router.refresh();
      }}>{s.busy ? '…' : label}</button>
      {s.msg && <p role="status" className={`text-sm ${s.bad ? 'text-red-700' : 'text-green-700'}`}>{s.msg}</p>}
    </div>
  );
}
