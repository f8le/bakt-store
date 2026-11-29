import Link from 'next/link';

export default function EmptyState({ title, text, href, action }: { title: string; text?: string; href?: string; action?: string }) {
  return (
    <div className="card anim-pop flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand/15 text-link" aria-hidden="true">
        <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></svg>
      </span>
      <h2 className="font-bold">{title}</h2>
      {text && <p className="max-w-sm text-sm text-ink-2">{text}</p>}
      {href && action && <Link href={href} className="btn mt-1 !py-2 text-sm">{action}</Link>}
    </div>
  );
}
