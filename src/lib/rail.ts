export type RailPos = { x: number; max: number; dir: 1 | -1 };

/** الحركة التلقائية للصف: يتقدم حتى آخره ثم يعود للبداية وهكذا. null = لا يوجد ما يُمرَّر */
export function nextDir({ x, max, dir }: RailPos): 1 | -1 | null {
  if (max < 4) return null;
  if (x > max - 4) return -1;
  if (x < 4) return 1;
  return dir;
}
