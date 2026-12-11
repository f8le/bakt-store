-- ============ الاسترداد من لوحة الإدارة ============
-- يُستدعى من السيرفر بعد نجاح الاسترداد لدى بوابة الدفع. ذرّي ويمنع التكرار. آمن لإعادة التشغيل.
alter table orders add column if not exists refunded_at timestamptz,
  add column if not exists refunded_by uuid references auth.users(id);

create or replace function mark_order_refunded(p_order uuid, p_actor uuid, p_payment_id text, p_amount int)
returns text language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.payment_status = 'refunded' then return 'already_refunded'; end if;
  if o.payment_status <> 'paid' then raise exception 'not_paid'; end if;
  if o.payment_reference is distinct from p_payment_id then raise exception 'payment_mismatch'; end if;
  if p_amount <> o.total_halalas then raise exception 'amount_mismatch'; end if;
  update orders set payment_status = 'refunded', refunded_at = now(), refunded_by = p_actor where id = o.id;
  update payments set status = 'refunded' where order_id = o.id and provider_payment_id = p_payment_id;
  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (p_actor, 'payment.refunded', 'order', o.id::text,
          jsonb_build_object('amount', p_amount, 'fulfillment', o.fulfillment_status));
  return 'ok';
end $$;
revoke all on function mark_order_refunded(uuid, uuid, text, int) from public, anon, authenticated;
