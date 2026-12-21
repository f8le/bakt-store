'use client';
import { useRouter } from 'next/navigation';
import { HoldButton } from './motion-controls';
import { useState } from 'react';

// زر حذف عام: يستدعي DELETE ثم يحدّث الصفحة
export function DeleteButton({ url, confirmText, label = 'حذف' }: { url: string; confirmText: string; label?: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  // اضغط مطوّلًا للتأكيد بدل نافذة confirm؛ confirmText يظهر تلميحًا
  return (
    <HoldButton disabled={busy} hint={confirmText} className="px-3 py-1" onConfirm={async () => {
      setBusy(true);
      const r = await fetch(url, { method: 'DELETE' });
      if (!r.ok) alert((await r.json().catch(() => ({}))).error ?? 'تعذّر الحذف');
      setBusy(false); router.refresh();
    }}>{label}</HoldButton>
  );
}
