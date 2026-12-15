/** عنصر مخزون لكل سطر؛ تُزال المسافات الطرفية وعلامات الاقتباس المحيطة (من ملفات CSV) ويُتجاهل الفارغ */
export const parseLines = (text: string) => text.split(/\r?\n/).map((l) => l.trim().replace(/^"(.*)"$/, '$1').trim()).filter(Boolean);
