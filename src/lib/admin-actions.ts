import 'server-only';
import { admin } from './supabase/admin';
import { audit } from './audit';
import { HttpError } from './http-error';
import { paymentProvider } from './payments';
import { notifyCustomer } from './customer-notify';
import { flushPush } from './push';
import type { z } from 'zod';
import type { ProductInput, ProductPatch, CategoryInput, CategoryPatch, CouponInput, SlideInput, SlidePatch, SettingsInput, CustomerPatch, StaffAdd, StaffPatch, LoungeAction } from './schemas';

type Me = { id: string };
const conflict = (e: { code?: string } | null, msg: string) => { if (e?.code === '23505') throw new HttpError(409, msg); };

export async function createProduct(me: Me, input: z.infer<typeof ProductInput>) {
  const { data, error } = await admin().from('products').insert(input).select('id').single();
  conflict(error, 'المعرّف (slug) مستخدم لمنتج آخر');
  if (error) throw error;
  await audit(me.id, 'product.create', 'product', data.id, { name: input.name, price_halalas: input.price_halalas });
  return data.id as string;
}

export async function updateProduct(me: Me, id: string, patch: z.infer<typeof ProductPatch>) {
  if (Object.keys(patch).length === 0) throw new HttpError(400, 'لا توجد تعديلات');
  const db = admin();
  const { data: old } = await db.from('products').select('price_halalas,is_active,deleted_at').eq('id', id).maybeSingle();
  if (!old || old.deleted_at) throw new HttpError(404, 'المنتج غير موجود');
  const { error } = await db.from('products').update(patch).eq('id', id);
  conflict(error, 'المعرّف (slug) مستخدم لمنتج آخر');
  if (error) throw error;
  const logs: [string, Record<string, unknown>][] = [];
  if (patch.price_halalas !== undefined && patch.price_halalas !== old.price_halalas)
    logs.push(['product.price_change', { from: old.price_halalas, to: patch.price_halalas }]);
  if (patch.is_active !== undefined && patch.is_active !== old.is_active)
    logs.push(['product.status_change', { is_active: patch.is_active }]);
  const others = Object.keys(patch).filter((k) => !['price_halalas', 'is_active'].includes(k));
  if (others.length) logs.push(['product.update', { fields: others }]);   // أسماء الحقول فقط
  await Promise.all(logs.map(([action, meta]) => audit(me.id, action, 'product', id, meta)));
}

export async function deleteProduct(me: Me, id: string) {
  // Soft delete: يبقى السجل التاريخي للطلبات
  const { data, error } = await admin().from('products').update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq('id', id).is('deleted_at', null).select('id');
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, 'المنتج غير موجود');
  await audit(me.id, 'product.delete', 'product', id);
}

/** يضيف المخزون ويتخطى المكرر (داخل الدفعة أو الموجود مسبقًا). يعيد المُضاف والمتخطى */
export async function addInventory(me: Me, productId: string, rawItems: string[], batchNote?: string | null) {
  const items = [...new Set(rawItems)];
  const { data, error } = await admin().rpc('add_inventory_items', { p_product: productId, p_items: items, p_note: batchNote ?? null, p_actor: me.id });
  if (error) {
    if (error.message?.includes('product_not_found')) throw new HttpError(404, 'المنتج غير موجود');
    throw error;
  }
  const added = Number(data ?? 0);
  const logged = audit(me.id, 'inventory.add', 'product', productId, { count: added, skipped: rawItems.length - added });   // أعداد فقط، بلا أسرار
  // الطلبات المدفوعة المنتظرة لهذا المنتج تُسلَّم الآن بالأقدم أولًا، ويُبلَّغ أصحابها
  let delivered = 0;
  if (added > 0) {
    const { data: done } = await admin().rpc('fulfill_waiting_orders', { p_product: productId });
    const ids = (done ?? []) as string[];
    delivered = ids.length;
    await Promise.all([flushPush(), ...ids.map((id) => notifyCustomer(id, 'delivered'))]);
  }
  await logged;
  return { added, skipped: rawItems.length - added, delivered };
}

export async function deleteInventoryItem(me: Me, id: string) {
  // لا يُحذف إلا المتاح. المُباع مرتبط بتسليم ولا يُمس
  const { data, error } = await admin().from('inventory_items').delete().eq('id', id).eq('status', 'available').select('product_id');
  if (error) throw error;
  if (!data?.length) throw new HttpError(409, 'لا يمكن حذف هذا العنصر (مُباع أو غير موجود)');
  await audit(me.id, 'inventory.delete', 'product', data[0].product_id, { count: 1 });
}

/** حذف عدة عناصر متاحة دفعة واحدة (المُباع لا يُمس) */
export async function deleteInventoryItems(me: Me, ids: string[]) {
  const { data, error } = await admin().from('inventory_items').delete().in('id', ids).eq('status', 'available').select('product_id');
  if (error) throw error;
  if (!data?.length) throw new HttpError(409, 'لا عناصر متاحة للحذف');
  for (const pid of new Set(data.map((r) => r.product_id))) await audit(me.id, 'inventory.delete', 'product', pid, { count: data.filter((r) => r.product_id === pid).length });
  return data.length;
}

export async function createCategory(me: Me, input: z.infer<typeof CategoryInput>) {
  const db = admin();
  const { data: last } = await db.from('categories').select('sort_order').is('deleted_at', null).order('sort_order', { ascending: false }).limit(1);
  const { data, error } = await db.from('categories').insert({ ...input, sort_order: (last?.[0]?.sort_order ?? 0) + 1 }).select('id').single();
  conflict(error, 'المعرّف (slug) مستخدم لقسم آخر');
  if (error) throw error;
  await audit(me.id, 'category.create', 'category', data.id, { name: input.name });
  return data.id as string;
}

export async function updateCategory(me: Me, id: string, patch: z.infer<typeof CategoryPatch>) {
  const db = admin();
  const { move, ...fields } = patch;
  if (!move && !Object.keys(fields).length) throw new HttpError(400, 'لا توجد تعديلات');
  const { data: cur } = await db.from('categories').select('id').eq('id', id).is('deleted_at', null).maybeSingle();
  if (!cur) throw new HttpError(404, 'القسم غير موجود');
  if (move) {
    const { data: all } = await db.from('categories').select('id').is('deleted_at', null).order('sort_order').order('created_at');
    const order = (all ?? []).map((x) => x.id); const i = order.indexOf(id), j = move === 'up' ? i - 1 : i + 1;
    if (j >= 0 && j < order.length) {
      [order[i], order[j]] = [order[j], order[i]];
      for (const [k, cid] of order.entries()) await db.from('categories').update({ sort_order: k + 1 }).eq('id', cid);
    }
  }
  if (Object.keys(fields).length) {
    const { error } = await db.from('categories').update(fields).eq('id', id);
    conflict(error, 'المعرّف (slug) مستخدم لقسم آخر');
    if (error) throw error;
  }
  await audit(me.id, 'category.update', 'category', id, { fields: Object.keys(fields), ...(move ? { move } : {}) });
}

export async function deleteCategory(me: Me, id: string) {
  const db = admin();
  const { data: cat } = await db.from('categories').select('slug').eq('id', id).is('deleted_at', null).maybeSingle();
  if (!cat) throw new HttpError(404, 'القسم غير موجود');
  // حذف ناعم مع تحرير المعرّف لإعادة استخدامه، وفك ارتباط منتجاته (تبقى في المتجر بلا قسم)
  const { error } = await db.from('categories').update({ deleted_at: new Date().toISOString(), is_active: false, slug: `${cat.slug}-deleted-${id.slice(0, 8)}` }).eq('id', id);
  if (error) throw error;
  const { error: e2 } = await db.from('products').update({ category_id: null }).eq('category_id', id);
  if (e2) throw e2;
  await audit(me.id, 'category.delete', 'category', id, { slug: cat.slug });
}

export async function deleteReview(me: Me, id: string) {
  const { data, error } = await admin().from('product_reviews').delete().eq('id', id).select('product_id,rating');
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, 'التقييم غير موجود');
  // نسجّل المنتج والنجوم فقط (لا نص التعليق)
  await audit(me.id, 'review.delete', 'review', id, { product_id: data[0].product_id, rating: data[0].rating });
}

// ================= الكوبونات =================
export async function createCoupon(me: Me, input: z.infer<typeof CouponInput>) {
  const db = admin();
  const ids = [...new Set(input.product_ids)];
  if (ids.length) {
    const { data } = await db.from('products').select('id').in('id', ids).is('deleted_at', null);
    if ((data ?? []).length !== ids.length) throw new HttpError(400, 'أحد المنتجات المختارة غير موجود');
  }
  const { data, error } = await db.from('coupons').insert({
    code: input.code, amount_halalas: input.amount_halalas, percent: input.percent, expires_at: input.expires_at ?? null, max_uses: input.max_uses ?? null,
    once_per_customer: input.once_per_customer, applies_to_all: ids.length === 0, created_by: me.id,
  }).select('id').single();
  conflict(error, 'هذا الكود مستخدم لكوبون آخر');
  if (error) throw error;
  if (ids.length) {
    const { error: e2 } = await db.from('coupon_products').insert(ids.map((product_id) => ({ coupon_id: data.id, product_id })));
    if (e2) { await db.from('coupons').delete().eq('id', data.id); throw e2; }   // لا نترك كوبونًا عامًا بالخطأ
  }
  await audit(me.id, 'coupon.create', 'coupon', data.id, { code: input.code, amount_halalas: input.amount_halalas, percent: input.percent, products: ids.length });
  return data.id as string;
}

export async function setCouponActive(me: Me, id: string, isActive: boolean) {
  const { data, error } = await admin().from('coupons').update({ is_active: isActive }).eq('id', id).select('code');
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, 'الكوبون غير موجود');
  await audit(me.id, 'coupon.status_change', 'coupon', id, { code: data[0].code, is_active: isActive });
}

/** حذف كوبون لم يُستخدم في أي طلب. المستخدم يُوقف فقط (يبقى مرتبطًا بالطلبات) */
export async function deleteCoupon(me: Me, id: string) {
  const db = admin();
  const { count } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('coupon_id', id);
  if (count) throw new HttpError(409, 'الكوبون مستخدم في طلبات، أوقفه بدل حذفه');
  const { data, error } = await db.from('coupons').delete().eq('id', id).select('code');
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, 'الكوبون غير موجود');
  await audit(me.id, 'coupon.delete', 'coupon', id, { code: data[0].code });
}

// ================= شرائح البانر =================
export async function createSlide(me: Me, input: z.infer<typeof SlideInput>) {
  const db = admin();
  const { data: last } = await db.from('banner_slides').select('sort_order').eq('placement', input.placement).order('sort_order', { ascending: false }).limit(1);
  const { data, error } = await db.from('banner_slides').insert({ ...input, sort_order: (last?.[0]?.sort_order ?? 0) + 1 }).select('id').single();
  if (error) throw error;
  await audit(me.id, 'banner.create', 'banner', data.id, { title: input.title });
  return data.id as string;
}

export async function updateSlide(me: Me, id: string, patch: z.infer<typeof SlidePatch>) {
  const db = admin();
  const { move, ...fields } = patch;
  if (move) {
    // تبديل الترتيب مع الشريحة المجاورة
    // الترتيب داخل نفس الموضع فقط (العلوي أو بين الأقسام)
    const { data: me_ } = await db.from('banner_slides').select('placement').eq('id', id).maybeSingle();
    const { data: all } = await db.from('banner_slides').select('id,sort_order').eq('placement', me_?.placement ?? 'hero').order('sort_order').order('created_at');
    const list = all ?? []; const i = list.findIndex((x) => x.id === id); const j = move === 'up' ? i - 1 : i + 1;
    if (i < 0) throw new HttpError(404, 'الشريحة غير موجودة');
    if (j >= 0 && j < list.length) {
      // إعادة ترقيم كاملة لتفادي القيم المتساوية
      const order = list.map((x) => x.id); [order[i], order[j]] = [order[j], order[i]];
      for (const [k, sid] of order.entries()) await db.from('banner_slides').update({ sort_order: k + 1 }).eq('id', sid);
    }
  }
  if (Object.keys(fields).length) {
    const { data, error } = await db.from('banner_slides').update(fields).eq('id', id).select('id');
    if (error) throw error;
    if (!data?.length) throw new HttpError(404, 'الشريحة غير موجودة');
  }
  if (!move && !Object.keys(fields).length) throw new HttpError(400, 'لا توجد تعديلات');
  await audit(me.id, 'banner.update', 'banner', id, { fields: Object.keys(fields), ...(move ? { move } : {}) });
}

export async function deleteSlide(me: Me, id: string) {
  const { data, error } = await admin().from('banner_slides').delete().eq('id', id).select('title');
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, 'الشريحة غير موجودة');
  await audit(me.id, 'banner.delete', 'banner', id, { title: data[0].title });
}

// ================= إعدادات المتجر =================
export async function updateSettings(me: Me, input: z.infer<typeof SettingsInput>) {
  const fields = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v === '' ? null : v]));
  if (!Object.keys(fields).length) throw new HttpError(400, 'لا توجد تعديلات');
  const { error } = await admin().from('store_settings').upsert({ id: 1, ...fields });
  if (error) throw error;
  await audit(me.id, 'settings.update', 'settings', '1', { fields: Object.keys(fields) });
}

// ================= العملاء والمشرفون =================
export async function updateCustomer(me: Me, id: string, patch: z.infer<typeof CustomerPatch>) {
  if (id === me.id) throw new HttpError(400, 'لا يمكنك حظر حسابك أو تغيير صلاحيته بنفسك');
  const db = admin();
  const { data: cur } = await db.from('profiles').select('role,is_banned').eq('id', id).maybeSingle();
  if (!cur) throw new HttpError(404, 'العميل غير موجود');
  if (patch.role !== undefined && patch.role !== cur.role) {
    if (patch.role === 'admin' && cur.is_banned) throw new HttpError(400, 'ارفع الحظر أولًا قبل الترقية لمشرف');
    const { error } = await db.rpc('set_user_role', { p_user: id, p_role: patch.role });
    if (error) {
      if (error.message?.includes('last_admin')) throw new HttpError(409, 'لا يمكن إزالة آخر مشرف');
      throw error;
    }
    await audit(me.id, 'user.role_change', 'user', id, { from: cur.role, to: patch.role });
  }
  if (patch.is_banned !== undefined && patch.is_banned !== cur.is_banned) {
    if (patch.is_banned && (patch.role ?? cur.role) === 'admin') throw new HttpError(400, 'لا يمكن حظر مشرف. أزل صلاحيته أولًا');
    const { error } = await db.from('profiles').update(patch.is_banned
      ? { is_banned: true, banned_at: new Date().toISOString(), ban_reason: patch.ban_reason ?? null }
      : { is_banned: false, banned_at: null, ban_reason: null }).eq('id', id);
    if (error) throw error;
    await audit(me.id, patch.is_banned ? 'user.ban' : 'user.unban', 'user', id, {});   // السبب لا يُسجَّل (قد يحوي بيانات شخصية)
  }
}

// ================= الموظفون (للمالك فقط) =================
export async function isStaffMember(id: string) {
  const { data, error } = await admin().from('staff').select('user_id').eq('user_id', id).maybeSingle();
  if (error) throw error;
  return !!data;
}

const STAFF_ERRORS: Record<string, string> = {
  user_not_found: 'ما فيه حساب بهذا البريد. خلّ الموظف يسجّل في المتجر أولًا', is_admin: 'هذا الحساب مالك وله كل الصلاحيات',
  is_banned: 'هذا الحساب محظور. ارفع الحظر أولًا', already_staff: 'هذا الحساب موظف عندك من قبل',
};
export async function addStaff(me: Me, input: z.infer<typeof StaffAdd>) {
  const { data, error } = await admin().rpc('staff_add', { p_email: input.email, p_permissions: input.permissions, p_actor: me.id });
  if (error) {
    const known = Object.keys(STAFF_ERRORS).find((k) => error.message?.includes(k));
    if (known) throw new HttpError(known === 'user_not_found' ? 404 : 409, STAFF_ERRORS[known]);
    throw error;
  }
  await audit(me.id, 'staff.add', 'user', data as string, { permissions: input.permissions });
  return data as string;
}

export async function updateStaff(me: Me, id: string, patch: z.infer<typeof StaffPatch>) {
  if (patch.coupon_id) {
    const { data } = await admin().from('coupons').select('id').eq('id', patch.coupon_id).maybeSingle();
    if (!data) throw new HttpError(404, 'الكوبون غير موجود');
  }
  const { data, error } = await admin().from('staff').update(patch).eq('user_id', id).select('user_id');
  conflict(error, patch.ref_code ? 'هذا الرابط مستخدم لموظف آخر' : 'هذا الكوبون مربوط بموظف آخر');
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, 'الموظف غير موجود');
  await audit(me.id, 'staff.update', 'user', id, patch);
}

// ================= الطلبات: إعادة التسليم والاسترداد =================
async function orderForAction(id: string) {
  const { data: o } = await admin().from('orders').select('id,payment_status,fulfillment_status,payment_reference,total_halalas').eq('id', id).maybeSingle();
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  return o as { id: string; payment_status: string; fulfillment_status: string; payment_reference: string | null; total_halalas: number };
}

/** إعادة محاولة تسليم طلب مدفوع فشل تسليمه (بعد إضافة مخزون). يعيد الحالة الجديدة */
export async function retryFulfillment(me: Me, id: string) {
  const o = await orderForAction(id);
  if (o.payment_status !== 'paid') throw new HttpError(400, 'الطلب غير مدفوع');
  if (o.fulfillment_status === 'fulfilled') throw new HttpError(409, 'الطلب مُسلَّم مسبقًا');
  const { error } = await admin().rpc('fulfill_order', { p_order_id: id });
  if (error) throw error;
  const after = await orderForAction(id);
  await audit(me.id, 'fulfillment.retry', 'order', id, { result: after.fulfillment_status });
  await Promise.all([flushPush(), after.fulfillment_status === 'fulfilled' && notifyCustomer(id, 'delivered')]);
  return after.fulfillment_status;
}

/** استرداد كامل المبلغ لدى بوابة الدفع ثم تحديث الطلب. آمن للتكرار */
export async function refundOrder(me: Me, id: string) {
  const o = await orderForAction(id);
  if (o.payment_status === 'refunded') throw new HttpError(409, 'الطلب مسترد مسبقًا');
  if (o.payment_status !== 'paid' || !o.payment_reference) throw new HttpError(400, 'لا يمكن استرداد طلب غير مدفوع');
  let refunded = false;
  try {
    const r = await paymentProvider.refund(o.payment_reference, o.total_halalas);
    refunded = r.status === 'refunded';
  } catch (e) {
    // ربما استُرد سابقًا (مثلًا نجح عند البوابة وفشل تحديث الطلب): نتحقق من حالتها الفعلية
    const p = await paymentProvider.fetchPayment(o.payment_reference).catch(() => null);
    if (p?.status !== 'refunded') {
      const detail = (e as { detail?: string }).detail;
      throw new HttpError(502, `رفضت بوابة الدفع الاسترداد${detail ? `: ${detail}` : ''}. يمكنك الاسترداد من لوحة Moyasar مباشرة`);
    }
    refunded = true;
  }
  if (!refunded) throw new HttpError(502, 'لم تؤكد بوابة الدفع الاسترداد الكامل. راجع لوحة Moyasar');
  const { data, error } = await admin().rpc('mark_order_refunded', { p_order: id, p_actor: me.id, p_payment_id: o.payment_reference, p_amount: o.total_halalas });
  if (error) throw new HttpError(500, 'تم الاسترداد لدى بوابة الدفع لكن تعذّر تحديث الطلب. اضغط «استرداد» مرة أخرى لإكمال التحديث');
  if (data === 'ok') await Promise.all([flushPush(), notifyCustomer(id, 'refunded')]);
}

// ================= الاستراحة =================
/** صرف جوائز أسبوع منتهٍ (كوبون باسم كل فائز)، أو فك حظر */
export async function loungeAction(me: Me, input: z.infer<typeof LoungeAction>) {
  if (input.action === 'unban') {
    const { data, error } = await admin().from('lounge_players').update({ is_banned: false }).eq('id', input.player).select('name');
    if (error) throw error;
    if (!data?.length) throw new HttpError(404, 'الحساب غير موجود');
    await audit(me.id, 'lounge.unban', 'lounge', input.player, { name: data[0].name });
    return { ok: true };
  }
  const { data, error } = await admin().rpc('lounge_award', { p_week: input.week, p_actor: me.id });
  if (error?.message === 'already_awarded') throw new HttpError(409, 'جوائز هذا الأسبوع انصرفت من قبل');
  if (error?.message === 'week_open') throw new HttpError(409, 'الأسبوع ما انتهى بعد');
  if (error) throw error;
  await audit(me.id, 'lounge.award', 'lounge', input.week, { winners: data });
  await flushPush();
  return { winners: data as number };
}
