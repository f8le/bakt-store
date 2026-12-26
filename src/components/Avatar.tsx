import { AVATARS, initialColor, isAvatar, type AvatarDef } from '@/lib/avatars';

export function Cat({ a }: { a: AvatarDef }) {
  const line = { fill: 'none', stroke: a.ink, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const eye = (x: number, kind: AvatarDef['eyes']) => {
    if (kind === 'none') return null;
    if (kind === 'happy') return <path key={x} d={`M${x - 5} 57q5-7 10 0`} {...line} />;
    if (kind === 'sleepy') return <path key={x} d={`M${x - 5} 55q5 5 10 0`} {...line} />;
    if (kind === 'star') return <path key={x} d={`M${x} 48l2 5 5 .4-4 3.3 1.3 5.2-4.3-3-4.3 3 1.3-5.2-4-3.3 5-.4z`} fill={a.ink} />;
    return <g key={x}><circle cx={x} cy="55" r="4.2" fill={a.ink} /><circle cx={x + 1.4} cy="53.6" r="1.3" fill={a.fur} /></g>;
  };
  return (
    <>
      <rect width="100" height="100" fill={a.bg} />
      {a.extra === 'headphones' && <path d="M20 58a30 30 0 0 1 60 0" fill="none" stroke={a.ink} strokeWidth="5" />}
      <path d="M22 26c0-3 3-4 5-2l13 11c6-2 14-2 20 0l13-11c2-2 5-1 5 2v32c0 16-12 26-28 26S22 74 22 58z" fill={a.fur} />
      <path d="M28 33l7 6M72 33l-7 6" {...line} strokeWidth="2.5" opacity=".45" />
      {a.extra === 'patch' && <path d="M50 34c8-1 15 0 20-3l8-6v33c-6 8-22 8-24-3-1-7-4-14-4-21z" fill="#f0a35c" />}
      {a.extra === 'ninja' && <><path d="M22 44h56v20H22z" fill={a.bg} /><path d="M78 46l12-6-3 9 6 5-15 4z" fill={a.bg} stroke={a.fur} strokeWidth="2" /></>}
      {eye(38, a.eyes)}{eye(62, a.eyes === 'wink' ? 'happy' : a.eyes)}
      {a.extra !== 'ninja' && <>
        <path d="M47 65h6l-3 3.5z" fill={a.ink} />
        <path d="M50 68.5q-1 5-6 4M50 68.5q1 5 6 4" {...line} strokeWidth="2.5" />
        <path d="M15 60l13 2M16 70l12-2M85 60l-13 2M84 70l-12-2" {...line} strokeWidth="2.2" />
      </>}
      {a.extra === 'glasses' && <g {...line}><circle cx="38" cy="55" r="9.5" /><circle cx="62" cy="55" r="9.5" /><path d="M47.5 54q2.5-2 5 0M28.5 53l-6-2M71.5 53l6-2" /></g>}
      {a.extra === 'shades' && <g fill="#0b0b0d" stroke={a.ink} strokeWidth="2"><path d="M26 48h22l-2 9q-2 6-9 6t-9-6zM52 48h22l-2 9q-2 6-9 6t-9-6z" /><path d="M46 50h8" strokeWidth="3" /></g>}
      {a.extra === 'headphones' && <g fill={a.bg} stroke={a.ink} strokeWidth="3"><rect x="14" y="50" width="11" height="19" rx="5" /><rect x="75" y="50" width="11" height="19" rx="5" /></g>}
      {a.extra === 'crown' && <path d="M34 33l-3-19 11 8 8-12 8 12 11-8-3 19z" fill="#ffd23f" stroke={a.ink} strokeWidth="2.5" strokeLinejoin="round" />}
      {a.extra === 'cap' && <><path d="M29 38c0-15 9-22 21-22s21 7 21 22z" fill="#2457d6" /><path d="M27 38h48q13 0 15 6-14 2-28 0-18-2-35 0z" fill="#17399a" /></>}
      {a.extra === 'bow' && <path d="M50 84l-15-8v16zM50 84l15-8v16z" fill="#e23a76" stroke={a.ink} strokeWidth="2.5" strokeLinejoin="round" />}
      {a.extra === 'party' && <><path d="M36 35L50 6l14 29q-14-5-28 0z" fill="#ff5d8f" stroke={a.ink} strokeWidth="2.5" strokeLinejoin="round" /><path d="M43 22l12 3M40 29l19 1" {...line} strokeWidth="2.5" /></>}
    </>
  );
}

/** صورة الحساب: قط مختار، أو أول حرف من الاسم بلون ثابت */
export default function Avatar({ id, name, size = 40, className = '' }: { id?: string | null; name?: string | null; size?: number; className?: string }) {
  const n = (name ?? '').trim() || 'ع';
  if (isAvatar(id)) return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={`shrink-0 rounded-full ${className}`}><Cat a={AVATARS[id]} /></svg>
  );
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-bold ${className}`}
      style={{ width: size, height: size, fontSize: size * .44, background: initialColor(n), color: '#0c1a12' }}>{[...n][0]}</span>
  );
}
