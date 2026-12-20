-- Automatic inventory event triggers and idempotent shortage check.
-- Keeps Bodega reactive in Supabase Cloud without duplicating alerts.

begin;

create or replace function public.notify_inventory_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.events (type, data)
  values (
    'inventory_changed',
    jsonb_build_object(
      'table', tg_table_name,
      'op', tg_op,
      'material', new.material,
      'zone_id', new.zone_id
    )
  );
  return new;
end;
$$;

drop trigger if exists trg_inventory_notify_change on public.inventory;
create trigger trg_inventory_notify_change
after update of stock, reserved on public.inventory
for each row
when (new.stock is distinct from old.stock or new.reserved is distinct from old.reserved)
execute function public.notify_inventory_change();

drop trigger if exists trg_stock_movements_notify_change on public.stock_movements;
create trigger trg_stock_movements_notify_change
after insert or update of confirmed on public.stock_movements
for each row
execute function public.notify_inventory_change();

drop trigger if exists trg_requirements_notify_change on public.requirements;
create trigger trg_requirements_notify_change
after insert or update of quantity, date on public.requirements
for each row
execute function public.notify_inventory_change();

create or replace function public.check_inventory_shortages()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  created integer := 0;
begin
  for rec in
    with available as (
      select material, coalesce(sum(stock - reserved), 0) as net_available
      from public.inventory
      group by material
    ),
    needed as (
      select material, coalesce(sum(quantity), 0) as total_required
      from public.requirements
      group by material
    )
    select
      n.material,
      n.total_required,
      coalesce(a.net_available, 0) as net_available,
      (n.total_required - coalesce(a.net_available, 0)) as missing
    from needed n
    left join available a on a.material = n.material
    where n.total_required > coalesce(a.net_available, 0)
  loop
    if not exists (
      select 1
      from public.events e
      where e.type = 'shortage_detected'
        and e.data->>'material' = rec.material
        and (e.data->>'missing')::numeric = rec.missing
        and e.created_at > now() - interval '6 hours'
    ) then
      insert into public.events (type, data)
      values (
        'shortage_detected',
        jsonb_build_object(
          'material', rec.material,
          'required', rec.total_required,
          'available', rec.net_available,
          'missing', rec.missing
        )
      );
      created := created + 1;
    end if;
  end loop;

  return created;
end;
$$;

revoke all on function public.check_inventory_shortages() from public, anon, authenticated;
grant execute on function public.check_inventory_shortages() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'inventory-shortage-check';

    perform cron.schedule(
      'inventory-shortage-check',
      '*/15 * * * *',
      $cron$select public.check_inventory_shortages();$cron$
    );
  end if;
end $$;

commit;
