// أصوات قصيرة تُولَّد في المتصفح (بلا ملفات تُحمّل). تتبع زر الكتم، ووضع الصامت في الآيفون
export type Sound = 'notice' | 'challenge' | 'win' | 'lose' | 'draw' | 'top' | 'right' | 'wrong';
type Note = [freq: number, at: number, dur: number];                        // هرتز، ثانية، ثانية
export const SOUNDS: Record<Sound, { wave: OscillatorType; vol: number; notes: Note[] }> = {
  notice: { wave: 'sine', vol: .22, notes: [[880, 0, .16], [1318.5, .11, .34]] },
  challenge: { wave: 'triangle', vol: .24, notes: [[587.3, 0, .12], [587.3, .16, .12], [880, .32, .32]] },
  win: { wave: 'triangle', vol: .24, notes: [[523.3, 0, .14], [659.3, .12, .14], [784, .24, .14], [1046.5, .36, .5], [1318.5, .36, .5]] },
  lose: { wave: 'triangle', vol: .2, notes: [[440, 0, .2], [392, .2, .2], [329.6, .4, .2], [261.6, .6, .5]] },
  draw: { wave: 'sine', vol: .2, notes: [[523.3, 0, .16], [523.3, .2, .26]] },
  top: { wave: 'triangle', vol: .24, notes: [[523.3, 0, .12], [523.3, .14, .12], [523.3, .28, .12], [784, .42, .34], [659.3, .78, .16], [784, .95, .16], [1046.5, 1.12, .8], [1318.5, 1.12, .8], [1568, 1.12, .8]] },
  right: { wave: 'sine', vol: .18, notes: [[784, 0, .1], [1174.7, .09, .22]] },
  wrong: { wave: 'sine', vol: .18, notes: [[311.1, 0, .14], [246.9, .13, .26]] },
};

const KEY = 'bakt_mute', subs = new Set<() => void>();
let ctx: AudioContext | null = null, mute: boolean | null = null;
export function muted() { if (mute === null) try { mute = localStorage.getItem(KEY) === '1'; } catch { mute = false; } return mute; }
export function setMuted(v: boolean) { mute = v; try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch {} subs.forEach((f) => f()); if (!v) { wake(); play('notice'); } }
export const onMuted = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** المتصفح لا يسمح بالصوت إلا بعد لمسة: نجهّزه عند أول لمسة، ونعيده إن أوقفه الجهاز */
function wake() {
  if (muted() || ctx?.state === 'running') return;
  try {
    if (!ctx) {
      const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'ambient';          // لا يوقف موسيقى المستخدم
      ctx = new AudioContext();
    }
    void ctx.resume().catch(() => {});
  } catch { /* بلا صوت */ }
}
export function listenForTouch() {
  const on = ['click', 'touchend', 'keydown'] as const;
  on.forEach((e) => document.addEventListener(e, wake, { passive: true, capture: true }));
  return () => on.forEach((e) => document.removeEventListener(e, wake, { capture: true }));
}
export function play(s: Sound) {
  if (muted() || !ctx || (ctx.state !== 'running' && s !== 'notice')) return;
  const { wave, vol, notes } = SOUNDS[s], c = ctx;
  const run = () => {
    const t0 = c.currentTime + .02;
    for (const [f, at, dur] of notes) {
      const o = c.createOscillator(), g = c.createGain(), t = t0 + at;
      o.type = wave; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .03);
    }
    window.dispatchEvent(new CustomEvent('bakt-sound', { detail: s }));
  };
  if (c.state === 'running') run(); else void c.resume().then(run, () => {});
}
