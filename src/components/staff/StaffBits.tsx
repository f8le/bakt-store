import { WORK_LABEL, duration, isOnline, lastSeen, workState, type StaffRow } from '@/lib/staff';
import Avatar from '../Avatar';

export function StaffAvatar({ s, now, size = 48 }: { s: Pick<StaffRow, 'avatar' | 'full_name' | 'email' | 'last_seen_at'>; now: number; size?: number }) {
  return (
    <span className="relative shrink-0">
      <Avatar id={s.avatar} name={s.full_name || s.email} size={size} />
      {isOnline(s.last_seen_at, now) && <span className="absolute bottom-0 end-0 h-3.5 w-3.5 rounded-full border-2 border-surface bg-green-500" />}
    </span>
  );
}

const TONE = { working: 'bg-green-50 text-green-700', browsing: 'bg-amber-50 text-amber-900', absent: 'bg-neutral-100 text-neutral-500' };
export function WorkBadge({ s }: { s: StaffRow }) {
  const w = workState(s);
  const [t, c] = !s.is_active ? ['موقوف', 'bg-red-50 text-red-700'] : s.is_banned ? ['محظور', 'bg-red-50 text-red-700'] : [WORK_LABEL[w], TONE[w]];
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${c}`}>{t}</span>;
}
export const seenText = (s: StaffRow, now: number) => <span className={isOnline(s.last_seen_at, now) ? 'font-semibold text-green-700' : ''}>{lastSeen(s.last_seen_at, now)}</span>;

/** أعمدة ساعات النشاط اليومية */
export function HoursChart({ days }: { days: { day: string; seconds: number }[] }) {
  const max = Math.max(...days.map((d) => d.seconds), 3600);
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString('ar-SA-u-nu-latn', { ...o, timeZone: 'UTC' });
  const every = Math.ceil(days.length / 7);
  return (
    <div className="flex h-40 items-end gap-1" role="list" aria-label="وقت النشاط اليومي">
      {days.map((d, i) => (
        <div key={d.day} role="listitem" aria-label={`${f(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${duration(d.seconds)}`} title={duration(d.seconds)} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1 text-center">
          {days.length <= 7 && <span className="whitespace-nowrap text-[10px] tabular-nums text-neutral-500">{d.seconds ? duration(d.seconds) : ''}</span>}
          <span className="bar-grow mx-auto w-full max-w-8 rounded-t-[4px]" style={{ height: d.seconds ? `max(${(d.seconds / max) * 72}%, 3px)` : '2px', background: d.seconds ? 'var(--color-chart)' : 'var(--color-neutral-200)' }} />
          <span className="h-4 whitespace-nowrap text-[10px] text-neutral-500">{i % every === 0 ? f(d.day, days.length <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'numeric' }) : ''}</span>
        </div>
      ))}
    </div>
  );
}
