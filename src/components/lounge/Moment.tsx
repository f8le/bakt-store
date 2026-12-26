'use client';
import { useEffect } from 'react';
import { Cat } from '@/components/Avatar';
import { play } from '@/lib/sound';
import type { AvatarDef } from '@/lib/avatars';

export type Cheer = { k: string; kind: 'win' | 'lose' | 'draw' | 'top'; title: string; text?: string; rank?: number };
const MS = { win: 3400, lose: 2800, draw: 2200, top: 4800 };
const FACE: Record<Cheer['kind'], AvatarDef> = {
  win: { name: '', bg: '#2bf07a', fur: '#0d1f16', ink: '#eafff2', eyes: 'star', extra: 'party' },
  lose: { name: '', bg: '#5b6b8c', fur: '#d9e0ee', ink: '#1d2538', eyes: 'sleepy' },
  draw: { name: '', bg: '#8ab4ff', fur: '#ffffff', ink: '#1c2947', eyes: 'wink' },
  top: { name: '', bg: '#6d4bf0', fur: '#fff7e8', ink: '#2a1c4d', eyes: 'happy', extra: 'crown' },
};
const BITS = ['#2bf07a', '#ffd23f', '#ff6b57', '#4d9bff', '#b07cff', '#ff8fc0'];
/** قصاصات بمواضع ثابتة (لا عشوائية وقت العرض) */
const Confetti = ({ n }: { n: number }) => (
  <div className="absolute inset-0 overflow-hidden">{Array.from({ length: n }, (_, i) => (
    <i key={i} className="confetti" style={{ insetInlineStart: `${(i * 61.8) % 100}%`, background: BITS[i % 6], width: 7 + (i % 3) * 3, borderRadius: i % 4 ? 2 : 99, animationDelay: `${(i * 37) % 700}ms`, animationDuration: `${2300 + ((i * 53) % 900)}ms`, '--x': `${((i * 29) % 120) - 60}px`, '--r': `${360 + ((i * 97) % 540)}deg` } as React.CSSProperties} />
  ))}</div>
);

/** لحظة الفوز أو الخسارة أو الصدارة: فوق الاستراحة، تختفي وحدها أو بلمسة. النتيجة نفسها مكتوبة تحتها لقارئ الشاشة */
export default function Moment({ c, done }: { c: Cheer; done: () => void }) {
  useEffect(() => { play(c.kind); const t = setTimeout(done, MS[c.kind]); return () => clearTimeout(t); }, [c, done]);
  const party = c.kind === 'win' || (c.kind === 'top' && c.rank! <= 3), big = c.kind === 'top' && c.rank === 1;
  return (
    <div onClick={done} role={c.kind === 'top' ? 'status' : undefined} aria-hidden={c.kind === 'top' ? undefined : true} data-moment={c.kind} className="moment absolute inset-0 z-20 grid place-items-center bg-page/85 p-6 text-center backdrop-blur-sm">
      {party && (c.kind === 'win' || big) && <div className="moment-rays absolute" style={{ '--c': big ? '#ffd23f' : 'var(--color-brand)' } as React.CSSProperties} />}
      <div className="relative">
        <div className={`relative mx-auto w-fit moment-${c.kind}`}>
          <svg viewBox="0 0 100 100" className={`rounded-full ${big ? 'h-44 w-44' : 'h-36 w-36'} ${c.kind === 'lose' ? '' : c.kind === 'top' ? 'ring-4 ring-[#ffd23f]' : 'ring-4 ring-brand/50'}`} aria-hidden="true"><Cat a={FACE[c.kind]} />{c.kind === 'lose' && <path className="moment-tear" d="M37 61c3 5 4 6 4 8.500a4 4 0 0 1-8 0c0-2.500 1-3.500 4-8.500z" fill="#4d9bff" />}</svg>
          {c.kind === 'top' && <b className="absolute -bottom-3 left-1/2 grid h-12 min-w-12 -translate-x-1/2 place-items-center rounded-full bg-[#ffd23f] px-3 text-2xl text-[#2a1c00] ring-4 ring-page">{c.rank}</b>}
        </div>
        <p className={`moment-text mt-7 text-3xl font-bold leading-normal ${party ? 'text-accent' : ''}`}>{c.title}</p>
        {c.text && <p className="moment-text mt-1 leading-7 text-neutral-600">{c.text}</p>}
      </div>
      {party && <Confetti n={big ? 60 : c.kind === 'win' ? 44 : 26} />}
    </div>
  );
}
