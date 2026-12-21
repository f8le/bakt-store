/**
 * قوة كلمة المرور لمؤشر Strength Meter (منطق UI Moments — MIT).
 * 0 = قصيرة جدًا، 1..4 = ضعيفة/مقبولة/جيدة/قوية. للعرض فقط؛ السيرفر/Supabase يفرض الحد الأدنى.
 */
export function passwordScore(text: string): 0 | 1 | 2 | 3 | 4 {
  if (text.length < 4) return 0;
  let points = text.length >= 8 ? 2 : 1;
  points += [/[a-z]/, /[A-Z]/, /\d/, /[^\w]/].filter((p) => p.test(text)).length - 1;
  if (text.length >= 14) points += 1;
  return Math.min(4, Math.max(1, points)) as 1 | 2 | 3 | 4;
}

/** [الوصف، توكن اللون] لكل مستوى */
export const PASSWORD_LEVELS: ReadonlyArray<readonly [string, string]> = [
  ['قصيرة جدًا', '--pw-weak'], ['ضعيفة', '--pw-weak'], ['مقبولة', '--pw-warn'], ['جيدة', '--pw-good'], ['قوية', '--color-accent'],
];
