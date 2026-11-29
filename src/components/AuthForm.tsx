'use client';
import { useState } from 'react';
import Link from 'next/link';
import { browserClient } from '@/lib/supabase/browser';
import { safeNext } from '@/lib/safe-next';
import Spinner from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';

// منطق Supabase Auth كما هو. أُضيفت الحالات البصرية فقط
export default function AuthForm({ mode, next }: { mode: 'login' | 'signup'; next: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<{ type: 'err' | 'ok'; text: string } | null>(null);
  const toast = useToast();
  const signup = mode === 'signup';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email')).trim().toLowerCase();
    const password = String(f.get('password'));
    const name = String(f.get('name') ?? '').trim().slice(0, 100);
    if (signup && password.length < 8) return setMsg({ type: 'err', text: 'كلمة المرور يجب ألا تقل عن 8 أحرف' });
    if (signup && password !== String(f.get('confirm'))) return setMsg({ type: 'err', text: 'كلمتا المرور غير متطابقتين' });
    setBusy(true); setMsg(null);
    const sb = browserClient();
    if (signup) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name },
        emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}` } });
      setBusy(false);
      if (error) return setMsg({ type: 'err', text: 'تعذّر إنشاء الحساب. تأكد من البيانات أو جرّب بريدًا آخر' });
      if (data.session) { setDone(true); location.href = safeNext(next); return; }
      toast.success('تم إنشاء الحساب. تحقق من بريدك لتأكيده.');
      return setMsg({ type: 'ok', text: 'تم إنشاء الحساب. أرسلنا رابط التأكيد إلى بريدك، افتحه ثم سجّل الدخول.' });
    }
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { setBusy(false); return setMsg({ type: 'err', text: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' }); } // رسالة موحّدة
    setDone(true);                         // التأكيد البصري؛ التحويل فوري بلا تأخير مصطنع
    location.href = safeNext(next);
  }

  return (
    <form onSubmit={submit} className="card anim-rise mx-auto max-w-md space-y-4 p-6" aria-busy={busy}>
      <h1 className="text-xl font-bold">{signup ? 'إنشاء حساب' : 'تسجيل الدخول'}</h1>
      {signup && <input name="name" placeholder="الاسم" maxLength={100} className="input" autoComplete="name" aria-label="الاسم" />}
      <input name="email" type="email" required placeholder="البريد الإلكتروني" aria-label="البريد الإلكتروني" className="input" autoComplete="email" dir="ltr" aria-invalid={msg?.type === 'err' || undefined} />
      <input name="password" type="password" required minLength={signup ? 8 : undefined} placeholder="كلمة المرور" aria-label="كلمة المرور" className="input" autoComplete={signup ? 'new-password' : 'current-password'} dir="ltr" aria-invalid={msg?.type === 'err' || undefined} />
      {signup && <input name="confirm" type="password" required placeholder="تأكيد كلمة المرور" aria-label="تأكيد كلمة المرور" className="input" autoComplete="new-password" dir="ltr" />}
      {msg && <p role="alert" className={`anim-pop rounded-lg border p-3 text-sm ${msg.type === 'err' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-green-500/30 bg-green-500/10 text-green-400'}`}>{msg.text}</p>}
      {!signup && <p className="text-sm"><Link className="text-link hover:underline" href="/forgot-password">نسيت كلمة المرور؟</Link></p>}
      <button className="btn min-h-[3rem] w-full" disabled={busy || done} data-loading={busy ? 'true' : 'false'}>
        {done ? <><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>تم</>
          : busy ? <><Spinner />لحظة…</> : signup ? 'إنشاء الحساب' : 'دخول'}
      </button>
      <p className="text-center text-sm text-ink-2">
        {signup ? <>لديك حساب؟ <Link className="text-link underline underline-offset-4" href={`/login?next=${encodeURIComponent(next)}`}>سجّل الدخول</Link></>
                : <>ليس لديك حساب؟ <Link className="text-link underline underline-offset-4" href={`/signup?next=${encodeURIComponent(next)}`}>أنشئ حسابًا</Link></>}
      </p>
    </form>
  );
}
