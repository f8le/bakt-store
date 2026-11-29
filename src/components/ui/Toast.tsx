'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { DURATIONS, toastReducer, type ToastItem, type ToastKind } from '@/lib/toast-reducer';

type Api = { success: (m: string) => void; error: (m: string) => void; info: (m: string) => void; warning: (m: string) => void };
const Ctx = createContext<Api | null>(null);
export const useToast = (): Api => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside <ToastProvider>');
  return c;
};

const ICONS: Record<ToastKind, { color: string; path: string }> = {
  success: { color: 'text-green-400', path: 'M5 13l4 4L19 7' },
  error: { color: 'text-red-400', path: 'M6 6l12 12M18 6L6 18' },
  warning: { color: 'text-amber-300', path: 'M12 8v5m0 3.5h.01' },
  info: { color: 'text-link', path: 'M12 11v5m0-8.5h.01' },
};
const LABELS: Record<ToastKind, string> = { success: 'نجاح', error: 'خطأ', warning: 'تنبيه', info: 'معلومة' };

function Item({ t, dispatch }: { t: ToastItem; dispatch: (a: { type: 'leave' | 'remove'; id: number }) => void }) {
  useEffect(() => {
    if (t.leaving) return;
    const id = setTimeout(() => dispatch({ type: 'leave', id: t.id }), t.duration);
    return () => clearTimeout(id);
  }, [t.leaving, t.id, t.duration, dispatch]);
  const ic = ICONS[t.kind];
  return (
    <div className="toast" data-leaving={t.leaving ? 'true' : 'false'} role={t.kind === 'error' ? 'alert' : 'status'}
      onAnimationEnd={(e) => { if (t.leaving && e.currentTarget === e.target) dispatch({ type: 'remove', id: t.id }); }}>
      <svg className={`mt-0.5 h-5 w-5 flex-none ${ic.color}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" strokeOpacity=".35" /><path d={ic.path} />
      </svg>
      <p className="min-w-0 flex-1 text-sm leading-6 text-ink"><span className="sr-only">{LABELS[t.kind]}: </span>{t.message}</p>
      <button type="button" aria-label="إغلاق الإشعار" onClick={() => dispatch({ type: 'leave', id: t.id })}
        className="-m-1 rounded-md p-1 text-ink-3 transition hover:bg-white/10 hover:text-ink">
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);
  const seq = useRef(0);
  const push = useCallback((kind: ToastKind, message: string) => {
    dispatch({ type: 'add', toast: { id: ++seq.current, kind, message, duration: DURATIONS[kind] } });
  }, []);
  const api = useMemo<Api>(() => ({
    success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m), warning: (m) => push('warning', m),
  }), [push]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-relevant="additions">
        {toasts.map((t) => <Item key={t.id} t={t} dispatch={dispatch} />)}
      </div>
    </Ctx.Provider>
  );
}
