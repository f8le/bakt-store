-- ============ قائمة المفضلة ============
-- كل مستخدم يرى ويعدّل مفضلته فقط (RLS). لا تحتوي أي بيانات حساسة.
create table wishlist_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlist_product_idx on wishlist_items (product_id);

-- حد أقصى 100 منتج لكل مستخدم (يمنع الإغراق)
create function wishlist_limit() returns trigger language plpgsql as $$
begin
  -- إعادة إضافة منتج موجود لا تُحسب (يتجاهلها ON CONFLICT)
  if exists (select 1 from wishlist_items where user_id = new.user_id and product_id = new.product_id) then return new; end if;
  if (select count(*) from wishlist_items where user_id = new.user_id) >= 100 then
    raise exception 'wishlist_full' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger wishlist_limit before insert on wishlist_items for each row execute function wishlist_limit();

alter table wishlist_items enable row level security;
revoke all on wishlist_items from anon, authenticated;

create policy wishlist_select on wishlist_items for select to authenticated using (user_id = auth.uid());
-- الإضافة لنفسه فقط، ولمنتج معروض حاليًا في المتجر
create policy wishlist_insert on wishlist_items for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from storefront_products s where s.id = product_id));
create policy wishlist_delete on wishlist_items for delete to authenticated using (user_id = auth.uid());

grant select, delete on wishlist_items to authenticated;
grant insert (product_id) on wishlist_items to authenticated;   -- user_id يأتي من auth.uid() فقط
revoke all on function wishlist_limit() from public, anon, authenticated;
