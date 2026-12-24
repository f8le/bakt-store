-- ============ حذف الطلبات غير المدفوعة من «طلباتي» ============
-- الطلب يختفي من قائمة العميل فقط ويبقى في قاعدة البيانات ولوحة الإدارة. آمن لإعادة التشغيل.
alter table orders add column if not exists hidden_by_customer_at timestamptz;

-- p_order = null يخفي كل طلبات العميل غير المدفوعة. لا يمس المدفوع والمسترد ولا طلبات غيره
create or replace function hide_my_orders(p_order uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  update orders set hidden_by_customer_at = now()
  where user_id = auth.uid() and payment_status in ('pending', 'failed')
    and hidden_by_customer_at is null and (p_order is null or id = p_order);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function hide_my_orders(uuid) from public, anon;
grant execute on function hide_my_orders(uuid) to authenticated;
