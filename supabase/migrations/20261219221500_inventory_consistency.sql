-- Give inventory one consistent read snapshot and preserve when a movement became official.
-- Historical migrations stay immutable.

begin;

alter table public.stock_movements
  add column confirmed_at timestamptz;

-- Historical confirmed rows keep a null timestamp: the migration must not invent
-- when they became official. Inventory will ask for reconciliation before using them.
alter table public.stock_movements
  add constraint stock_movements_confirmation_time_check
  check (confirmed or confirmed_at is null);

create or replace function public.stamp_stock_movement_confirmation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    new.confirmed_at := case when new.confirmed then clock_timestamp() else null end;
  elsif new.confirmed and not old.confirmed then
    new.confirmed_at := clock_timestamp();
  elsif not new.confirmed then
    new.confirmed_at := null;
  else
    new.confirmed_at := old.confirmed_at;
  end if;
  return new;
end;
$$;

create trigger stock_movements_stamp_confirmation
before insert or update of confirmed, confirmed_at
on public.stock_movements
for each row
execute function public.stamp_stock_movement_confirmation();

create or replace function public.stamp_inventory_cutoff()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' or new.stock is distinct from old.stock or new.reserved is distinct from old.reserved then
    new.updated_at := clock_timestamp();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;

create trigger inventory_stamp_cutoff
before insert or update of stock, reserved, updated_at
on public.inventory
for each row
execute function public.stamp_inventory_cutoff();

-- One SQL statement gives all three collections the same MVCC snapshot.
create or replace function public.read_inventory_snapshot()
returns jsonb
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'snapshot_at', statement_timestamp(),
    'inventory', coalesce(
      (select jsonb_agg(to_jsonb(i) order by i.id) from public.inventory as i),
      '[]'::jsonb
    ),
    'requirements', coalesce(
      (select jsonb_agg(to_jsonb(r) order by r.date, r.id) from public.requirements as r),
      '[]'::jsonb
    ),
    'stock_movements', coalesce(
      (
        select jsonb_agg(to_jsonb(m) order by m.confirmed_at, m.id)
        from public.stock_movements as m
        where m.confirmed
          and (m.confirmed_at is null or m.confirmed_at <= statement_timestamp())
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.read_inventory_snapshot() from public, anon, authenticated;
grant execute on function public.read_inventory_snapshot() to service_role;

commit;
