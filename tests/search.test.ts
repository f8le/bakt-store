import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRecent, normalize, searchProducts } from '../src/lib/search';

const items = [
  { name: 'Xbox Game Pass Ultimate', category: 'ألعاب', description: 'اشتراك شهر', duration: 'شهر' },
  { name: 'اشتراك OSN+ سنة', category: 'أفلام', description: null, duration: 'سنة' },
  { name: 'كرانشي رول ميجا فان', category: 'أنمي', description: 'بدون إعلانات', duration: '3 أشهر' },
];
const find = (q: string) => searchProducts(items, q).map((i) => items.indexOf(i));

test('normalize: همزات وتشكيل وتاء مربوطة وأرقام ورموز', () => {
  assert.equal(normalize('إشتراكٌ لِمُدّة ٣ أشهر!'), 'اشتراك لمده 3 اشهر');
  assert.equal(normalize('OSN+'), 'osn plus');
});
test('الأسماء البديلة بالاتجاهين', () => {
  for (const q of ['قيم باس', 'قيمباس', 'جيم باس', 'game pass', 'gamepass', 'اكس بوكس', 'باس']) assert.deepEqual(find(q), [0], q);
  for (const q of ['اوسن بلس', 'أوسن', 'osn', 'osn+', 'او اس ان']) assert.deepEqual(find(q), [1], q);
  for (const q of ['crunchyroll', 'crunchy', 'كرانشي', 'كرنشي رول', 'انمي']) assert.deepEqual(find(q), [2], q);
});
test('خطأ إملائي واحد، والقسم والوصف، وكل الكلمات مطلوبة', () => {
  assert.deepEqual(find('crunchyrol'), [2]);
  assert.deepEqual(find('crunchyrool'), [2]);
  assert.deepEqual(find('ultimte'), [0]);
  assert.deepEqual(find('العاب'), [0]);
  assert.deepEqual(find('اعلانات'), [2]);
  assert.deepEqual(find('قيم باس سنة'), []);
  assert.deepEqual(find('نتفلكس'), []);
});
test('الفارغ والرموز وحدها بلا نتائج، ولا انهيار مع رموز خاصة', () => {
  for (const q of ['', '   ', '%', '()[]*\\', '"<b>']) assert.deepEqual(find(q), [], q);
});
test('التطابق في الاسم يسبق الوصف', () => {
  const r = searchProducts([{ name: 'أ', description: 'بطاقة هدية' }, { name: 'بطاقة هدية' }], 'بطاقة');
  assert.equal(r[0].name, 'بطاقة هدية');
});
test('addRecent: الأحدث أولًا بلا تكرار وبحد أقصى', () => {
  assert.deepEqual(addRecent(['أنمي', 'osn'], 'انمي'), ['انمي', 'osn']);
  assert.deepEqual(addRecent(['a1'], ' x '), ['a1']);
  assert.equal(addRecent(['1a', '2a', '3a', '4a', '5a', '6a'], 'جديد').length, 6);
});
