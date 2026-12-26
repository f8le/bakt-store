// الاستراحة: الثوابت والأنواع المشتركة. النقاط والفوز تُحسب في القاعدة (018_lounge.sql) لا هنا
/** «+30 XP» بعزل الاتجاه، وإلا تنقلب داخل النص العربي */
export const xpText = (n: number | string, plus = false) => `\u2066${plus ? '+' : ''}${n} XP\u2069`;
export const REACTIONS = ['🔥', '😂', '🎮', '❤️', '⏳'] as const;
export const GAMES = {
  quiz: { name: 'تحدي الأسئلة', about: 'أنمي وألعاب ومسلسلات. 15 ثانية، والأسرع ياخذ أكثر', xp: `حتى ${xpText(15)}` },
  type: { name: 'أسرع كتابة', about: 'تطلع عبارة للكل، وأول من يكتبها يفوز', xp: xpText(15) },
  xo: { name: 'إكس أو', about: 'تحدّى واحد من الشات', xp: `${xpText(30)} للفائز` },
  rps: { name: 'حجر ورقة مقص', about: 'أول من يفوز بجولتين', xp: `${xpText(20)} للفائز` },
  c4: { name: 'أربعة تربح', about: 'نزّل أقراصك، وأول من يصف أربعة يفوز', xp: `${xpText(30)} للفائز` },
  mem: { name: 'لعبة الذاكرة', about: 'افتح كرتين، والمتطابق لك', xp: `${xpText(25)} للفائز` },
  math: { name: 'سباق الحساب', about: 'نفس المسائل، وأول من يحل 5 يفوز', xp: `${xpText(20)} للفائز` },
  box: { name: 'توصيل المربعات', about: 'ارسم خط، واللي يقفل المربع ياخذه', xp: `${xpText(30)} للفائز` },
} as const;
export type Duel = Exclude<keyof typeof GAMES, 'quiz' | 'type'>;
export const DUELS = (Object.keys(GAMES) as (keyof typeof GAMES)[]).filter((g): g is Duel => g !== 'quiz' && g !== 'type');
export const FACES = ['🎮', '🐉', '⚔️', '👾', '🍥', '🏆', '🚀', '👑'];
export const MATH_MS = 90_000;
export const PICKS = [['✊', 'حجر'], ['✋', 'ورقة'], ['✌️', 'مقص']] as const;
/** مطابقة لـ lounge_bump في 018 */
export const QUESTS = [
  { key: 'login', title: 'دخولك اليومي', goal: 1, xp: 20 },
  { key: 'chat', title: 'أرسل 5 رسائل', goal: 5, xp: 30 },
  { key: 'quiz', title: 'جاوب 5 أسئلة صح', goal: 5, xp: 50 },
  { key: 'play', title: 'العب 3 مباريات ضد أحد', goal: 3, xp: 40 },
  { key: 'win', title: 'فز بمباراة', goal: 1, xp: 50 },
] as const;
export const ORDER_XP = 500;
export const PRIZES = [15, 5, 5];

/** المستوى n يبدأ عند 50·n·(n−1): 2=100، 5=1000، 10=4500 */
export const levelAt = (n: number) => 50 * n * (n - 1);
export const level = (xp: number) => Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 50)) / 2));
export const rankOf = (lv: number) => (lv >= 10 ? { key: 'legend', name: 'أسطورة' } : lv >= 5 ? { key: 'pro', name: 'محترف' } : { key: 'rookie', name: 'مستجد' }) as { key: 'legend' | 'pro' | 'rookie'; name: string };
export const progress = (xp: number) => { const l = level(xp), a = levelAt(l), b = levelAt(l + 1); return { level: l, pct: ((xp - a) / (b - a)) * 100, left: b - xp }; };

export type Badge = 'team' | 'vip' | 'customer' | null;
export type Match = { id: string; game: Duel; status: 'open' | 'playing' | 'done' | 'cancelled'; side: 1 | 2; opp: string | null; opp_avatar: string | null; left: number; board: string; mine: boolean;
  my_score: number; opp_score: number; rounds: number; my_pick: number | null; opp_ready: boolean; last: [number, number] | null; result: 'win' | 'lose' | 'draw' | null; xp: number;
  to: string | null; cards?: (number | null)[]; starts?: number; q?: string | null; wrong?: number };
export type Person = { id: string; name: string; xp: number; avatar: string | null; badge: Badge; busy: boolean };
export type Msg = { id: number; del?: true; kind: 'chat' | 'order' | 'challenge' | 'prize'; body: string; at: number; by: string | null; name: string | null; xp: number; avatar: string | null; badge: Badge;
  re: Record<string, number> | null; my: string[] | null; match: { id: string; game: Duel; status: Match['status']; p2: string | null; winner: string | null; to: string | null; to_id: string | null } | null;
  re_to: { id: number; by: string; name: string; body: string | null } | null };
export type Round = { id: number; kind: 'quiz' | 'type'; q: string; options: string[] | null; over: boolean; left: number; answer: number | null; mine: { choice: number | null; correct: boolean | null; xp: number | null } | null; count: number; top: { name: string; ms: number; xp: number }[] | null };
export type Board = { ends: number; mine: number; rows: { rank: number; name: string; avatar: string | null; xp: number; total: number; badge: Badge; me: boolean }[]; prize: { rank: number; code: string; percent: number; expires: number } | null };
export type Quests = Record<(typeof QUESTS)[number]['key'] | 'orders', number>;
export type Me = { id: string; name: string; xp: number; registered: boolean; team: boolean; owner: boolean; avatar: string | null; badge: Badge };
export type Sync = { rev: number; online: number; messages: Msg[]; me: Me; match: Match | null; round?: Round; board?: Board; quests?: Quests };
export type View = 'chat' | 'games' | 'quiz' | 'type' | 'match' | 'quests' | 'board';
export const POLL: Record<View, number> = { chat: 2500, games: 3000, quiz: 1500, type: 1200, match: 1200, quests: 6000, board: 8000 };

const ERRORS: Record<string, string> = {
  lounge_banned: 'حسابك موقوف من الاستراحة', lounge_busy: 'فيه زحمة، جرّب بعد شوي', lounge_name: 'الاسم من 2 إلى 20 حرف، بدون رموز أو أرقام طويلة', lounge_name_reserved: 'هذا الاسم محجوز لفريق المتجر',
  lounge_name_taken: 'الاسم مأخوذ، جرّب غيره', lounge_length: 'الرسالة من 1 إلى 200 حرف', lounge_link: 'الروابط ممنوعة هنا', lounge_private: 'رسالتك فيها إيميل أو رقم أو كود. احذفه لحماية حسابك',
  lounge_slow: 'شوي شوي، انتظر 3 ثواني', lounge_repeat: 'أرسلت نفس الرسالة قبل شوي', lounge_late: 'انتهى الوقت', lounge_once: 'جاوبت من قبل', lounge_fast: 'سريع زيادة! اكتبها مرة ثانية',
  lounge_in_match: 'عندك مباراة شغالة', lounge_gone: 'التحدي انتهى', lounge_self: 'هذا تحديك أنت', lounge_turn: 'مو دورك', lounge_bad: 'حركة غير صالحة', lounge_wait: 'لحظة وجاوب', lounge_not_you: 'هذا التحدي لشخص ثاني',
  lounge_offline: 'طلع من الاستراحة، تحدّ غيره', lounge_playing: 'يلعب الحين، جرّب بعد شوي', lounge_enough: 'ما قبل تحديك 3 مرات، جرّب بعد 10 دقايق',
};
export const loungeError = (m?: string) => ERRORS[m ?? ''] ?? 'ما قدرنا نكمل، جرّب مرة ثانية';

/** دمج التغييرات: الجديد يحل محل القديم، والمحذوف يخرج، ونبقي آخر 150 */
export function mergeMsgs(old: Msg[], inc: Msg[]): Msg[] {
  if (!inc.length) return old;
  const m = new Map(old.map((x) => [x.id, x])); let changed = false;
  for (const x of inc) {
    if (x.del) { if (m.delete(x.id)) changed = true; }
    else if (JSON.stringify(m.get(x.id)) !== JSON.stringify(x)) { m.set(x.id, x); changed = true; }
  }
  return changed ? [...m.values()].sort((a, b) => a.id - b.id).slice(-150) : old;
}
export function untilText(sec: number) {
  const s = Math.max(0, Math.floor(sec)), d = Math.floor(s / 86400), p = (n: number) => String(n).padStart(2, '0');
  return `${d ? `${d} يوم ` : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}
export const onlineLabel = (n: number) => (n > 0 ? `${n} متصل في الاستراحة` : 'الاستراحة');
/** الخط i من 24: موقعه في شبكة النقاط 4×4 (مطابق لـ lounge_move) */
export const boxLine = (i: number) => (i < 12 ? { r: Math.floor(i / 3), c: i % 3, h: true } : { r: Math.floor((i - 12) / 4), c: (i - 12) % 4, h: false });
/** أحد الأسبوع بتوقيت الرياض، مطابق لـ lounge_week */
export function weekStart(now = Date.now(), back = 0) {
  const d = new Date(now + 3 * 3600_000); d.setUTCDate(d.getUTCDate() - d.getUTCDay() - 7 * back);
  return d.toISOString().slice(0, 10);
}
/** رمز الزائر السري: يبقى في جهازه ويُعرف به */
export function guestToken(store: Pick<Storage, 'getItem' | 'setItem'>) {
  let t: string | null = null;
  try { t = store.getItem('bakt_lounge'); } catch {}
  if (t && /^[a-f0-9]{48}$/.test(t)) return t;
  t = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try { store.setItem('bakt_lounge', t); } catch {}
  return t;
}
type Place = { id: string; week: string; rank: number };
/** دخل أول ثلاثة أو تقدّم داخلها، مقارنة بآخر مركز شافه في نفس الأسبوع */
export const risen = (old: Partial<Place> | null, now: Place) => now.rank <= 3 && (!old || old.id !== now.id || old.week !== now.week || now.rank < (old.rank ?? 99));
/** فاصل اليوم في الشات */
export function dayLabel(at: number, now = Date.now()) {
  const day = (t: number) => { const d = new Date(t); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400_000); }, n = day(now) - day(at);
  return n <= 0 ? 'اليوم' : n === 1 ? 'أمس' : new Date(at).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
}
export type ChatRow = { m: Msg; first: boolean; last: boolean; day: string | null };
/** ترتيب الشات: رسائل نفس الشخص خلال 5 دقائق مجموعة واحدة، والتحديات الملغاة لا تُعرض */
export function chatRows(msgs: Msg[], now = Date.now()): ChatRow[] {
  const v = msgs.filter((m) => m.match?.status !== 'cancelled'), chat = (m?: Msg) => !!m && !m.match && m.kind === 'chat';
  const days = v.map((m) => dayLabel(m.at, now)), joined = (i: number) => i > 0 && i < v.length && chat(v[i]) && chat(v[i - 1]) && v[i].by === v[i - 1].by && v[i].at - v[i - 1].at < 300_000 && days[i] === days[i - 1];
  return v.map((m, i) => ({ m, first: !joined(i), last: !joined(i + 1), day: i === 0 || days[i] !== days[i - 1] ? days[i] : null }));
}
