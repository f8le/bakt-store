import 'server-only';
import { admin } from './supabase/admin';
import { SITE } from './site';
import { newVapid, sendPush, type Sub, type Vapid } from './webpush';

let keys: Vapid | null = null;
/** مفتاحا التوقيع: يُنشآن مرة واحدة ويُحفظان في جدول لا يقرؤه إلا السيرفر */
export async function vapid(): Promise<Vapid> {
  if (keys) return keys;
  const db = admin(), read = async () => (await db.from('push_keys').select('public_key,private_jwk').maybeSingle()).data as Vapid | null;
  keys = await read();
  if (!keys) { await db.from('push_keys').upsert(await newVapid(), { onConflict: 'one', ignoreDuplicates: true }); keys = await read(); }   // سباق: الأول يفوز
  if (!keys) throw new Error('push_keys');
  return keys;
}

type Claimed = Sub & { id: number; kind: string; title: string; body: string; url: string };
/** يرسل ما لم يُرسل من الإشعارات للجوالات. لا يرمي أخطاء أبدًا */
export async function flushPush() {
  try {
    const db = admin();
    const { data } = await db.rpc('push_claim');
    const list = (data ?? []) as Claimed[];
    if (!list.length) return;
    const v = await vapid();
    const done = await Promise.all(list.map(async (n) => [n.endpoint, await sendPush(n, { id: n.id, title: n.title, body: n.body, url: n.url, tag: ['reply', 'challenge', 'match'].includes(n.kind) ? n.kind : `n${n.id}` }, v,
      { subject: SITE.url, ttl: n.kind === 'challenge' || n.kind === 'match' ? 120 : 86400 })] as const));
    const gone = [...new Set(done.filter(([, r]) => r === 'gone').map(([e]) => e))];
    if (gone.length) await db.from('push_subs').delete().in('endpoint', gone);
  } catch { /* الإشعارات اختيارية */ }
}
