/** بحث المتجر: يعمل في المتصفح (النتائج الفورية) وعلى الخادم (صفحة المنتجات) بالمنطق نفسه */
export type Searchable = { name: string; category?: string | null; description?: string | null; duration?: string | null };

/** أسماء بديلة لنفس الشيء. أي منتج يحوي أحدها في اسمه أو قسمه يُعثر عليه بالبقية */
const ALIASES = [
  ['game pass', 'gamepass', 'xbox', 'قيم باس', 'قيمباس', 'جيم باس', 'جيمباس', 'اكس بوكس', 'اكسبوكس'],
  ['osn', 'osn plus', 'او اس ان', 'اوسن', 'اوسن بلس'],
  ['crunchyroll', 'crunchy roll', 'كرانشي رول', 'كرانشيرول', 'كرنشي رول', 'انمي', 'anime'],
  ['netflix', 'نتفلكس', 'نتفليكس', 'نتفلیکس'],
  ['shahid', 'شاهد'],
  ['spotify', 'سبوتيفاي', 'سبوتفاي'],
  ['youtube', 'يوتيوب'],
  ['playstation', 'psn', 'بلايستيشن', 'بلاي ستيشن', 'سوني'],
  ['discord', 'nitro', 'ديسكورد', 'نيترو'],
];

/** يوحّد الهمزات والتاء المربوطة والألف المقصورة والأرقام، ويحذف التشكيل والرموز */
export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/[ىئی]/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ک/g, 'ك')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/\+/g, ' plus ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const GROUPS = ALIASES.map((g) => g.map(normalize));
const hasPhrase = (text: string, phrase: string) => ` ${text} `.includes(` ${phrase} `);

/** خطأ إملائي واحد (حرف زائد أو ناقص أو مبدّل) */
function oneTypo(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, n: number) => x.slice(i + n);
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1);
}

/** قوة تطابق كلمة مع نص: بداية كلمة، ثم داخل كلمة، ثم خطأ إملائي واحد */
function match(token: string, text: string): number {
  const words = text.split(' ');
  if (words.some((w) => w.startsWith(token))) return 3;
  if (token.length >= 3 && words.some((w) => w.includes(token))) return 2;
  if (token.length >= 4 && words.some((w) => oneTypo(token, w))) return 1;
  return 0;
}

/** كل كلمات البحث يجب أن توجد في المنتج. الأقوى تطابقًا أولًا، والاسم أهم من الوصف */
export function searchProducts<T extends Searchable>(items: T[], query: string): T[] {
  const tokens = normalize(query.slice(0, 50)).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  return items.map((item) => {
    const main = normalize(`${item.name} ${item.category ?? ''}`);
    const alias = GROUPS.filter((g) => g.some((p) => hasPhrase(main, p))).flat().join(' ');
    const extra = normalize(`${item.duration ?? ''} ${item.description ?? ''}`);
    let score = 0;
    for (const t of tokens) {
      const s = Math.max(match(t, main) * 10, match(t, alias) * 8, match(t, extra) > 1 ? match(t, extra) : 0);
      if (!s) return { item, score: 0 };
      score += s;
    }
    return { item, score };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).map((r) => r.item);
}

/** آخر عمليات البحث: الأحدث أولًا بلا تكرار */
export const addRecent = (list: string[], q: string, max = 6): string[] => {
  const v = q.trim().slice(0, 50);
  return v.length < 2 ? list : [v, ...list.filter((x) => normalize(x) !== normalize(v))].slice(0, max);
};
