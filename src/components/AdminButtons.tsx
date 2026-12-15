'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

// زر حذف عام: يستدعي DELETE ثم يحدّث الصفحة
export function DeleteButton({ url, confirmText, label = 'حذف' }: { url: string; confirmText: string; label?: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  return (
    <button disabled={busy} className="text-sm text-red-600 hover:underline disabled:opacity-50" onClick={async () => {
      if (!confirm(confirmText)) return;
      setBusy(true);
      const r = await fetch(url, { method: 'DELETE' });
      if (!r.ok) alert((await r.json().catch(() => ({}))).error ?? 'تعذّر الحذف');
      setBusy(false); router.refresh();
    }}>{label}</button>
  );
}
