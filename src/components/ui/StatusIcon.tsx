// أيقونة حالة الطلب. حالة النجاح لا تُعرض إلا من الصفحة بناءً على حالة الطلب الحقيقية في قاعدة البيانات
type Kind = 'pending' | 'success' | 'warning' | 'error' | 'refund';
const STYLE: Record<Kind, string> = {
  pending: 'bg-brand/15 text-link', success: 'bg-green-500/15 text-green-400', warning: 'bg-amber-500/15 text-amber-300',
  error: 'bg-red-500/15 text-red-400', refund: 'bg-white/10 text-ink-2',
};

export default function StatusIcon({ kind }: { kind: Kind }) {
  return (
    <span className={`relative grid h-16 w-16 place-items-center rounded-full ${STYLE[kind]} ${kind === 'success' ? 'status-ring anim-pop' : ''}`} aria-hidden="true">
      {kind === 'pending' && <span className="spinner !h-7 !w-7 !border-[3px]" />}
      {kind === 'success' && <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path className="check-path" d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
      {kind === 'warning' && <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8v5M12 17h.01" /><path d="M10.3 3.9L2.5 17.5A2 2 0 004.2 20.5h15.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></svg>}
      {kind === 'error' && <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M7 7l10 10M17 7L7 17" /></svg>}
      {kind === 'refund' && <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></svg>}
    </span>
  );
}
