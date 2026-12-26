'use client';
import { useSyncExternalStore } from 'react';
import Icon from './Icon';
import { muted, onMuted, setMuted } from '@/lib/sound';

export default function SoundToggle({ className = '' }: { className?: string }) {
  const off = useSyncExternalStore(onMuted, muted, () => false);
  return <button type="button" onClick={() => setMuted(!off)} aria-pressed={!off} aria-label="الأصوات" title={off ? 'شغّل الأصوات' : 'اكتم الأصوات'} className={`grid h-11 w-11 place-items-center rounded-full text-neutral-500 hover:text-neutral-900 ${className}`}><Icon name={off ? 'speaker-slash' : 'speaker-high'} className="h-5 w-5" /></button>;
}
