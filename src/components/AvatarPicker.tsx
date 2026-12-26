'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AVATARS } from '@/lib/avatars';
import { browserClient } from '@/lib/supabase/browser';
import Avatar from './Avatar';
import Icon from './Icon';
import { press } from './motion';

/** صورة الحساب الحالية، والضغط عليها يفتح الصور الجاهزة. الاختيار يظهر فورًا ويعود إن فشل حفظه */
export default function AvatarPicker({ userId, avatar, name }: { userId: string; avatar: string | null; name: string }) {
  const router = useRouter();
  const [cur, setCur] = useState(avatar);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');

  async function pick(id: string | null) {
    const old = cur;
    setCur(id); setErr('');
    const { data, error } = await browserClient().from('profiles').update({ avatar: id }).eq('id', userId).select('id');
    if (error || !data?.length) { setCur(old); setErr('ما انحفظت الصورة، حاول مرة ثانية'); return; }
    router.refresh();
  }

  return (
    <div className="contents">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="avatar-list" aria-label="تغيير صورة الحساب"
        className="relative shrink-0 rounded-full transition active:scale-95">
        <Avatar id={cur} name={name} size={72} />
        <span className="absolute -bottom-0.5 -end-0.5 grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-brand text-brand-ink"><Icon name="pencil-simple" className="h-3.5 w-3.5" /></span>
      </button>
      {open && (
        <div id="avatar-list" className="order-last w-full space-y-2 border-t border-neutral-200 pt-4">
          <div className="grid grid-cols-5 justify-items-center gap-3 sm:grid-cols-7" role="group" aria-label="اختر صورتك">
            <Choice on={cur === null} label="أول حرف من اسمك" onPick={() => pick(null)}><Avatar name={name} size={52} /></Choice>
            {Object.entries(AVATARS).map(([id, a]) => <Choice key={id} on={cur === id} label={a.name} onPick={() => pick(id)}><Avatar id={id} size={52} /></Choice>)}
          </div>
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        </div>
      )}
    </div>
  );
}

function Choice({ on, label, onPick, children }: { on: boolean; label: string; onPick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={(e) => { press(e.currentTarget.firstElementChild); onPick(); }}
      className={`rounded-full p-0.5 ring-2 ring-offset-2 ring-offset-surface transition ${on ? 'ring-brand' : 'ring-transparent hover:ring-neutral-300'}`}>{children}</button>
  );
}
