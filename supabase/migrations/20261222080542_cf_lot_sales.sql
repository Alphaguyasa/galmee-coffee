-- What a dispatched lot sold for: the weight the buyer paid for and the money received,
-- so each lot shows the price realized and the margin over what the farmers were paid.
-- Recorded after dispatch (buyers often pay days later), by the owner or a manager,
-- and can be corrected; the last change is kept with who made it and when.

alter table public.cf_lots
  add column sold_kg numeric(12,2) check (sold_kg > 0 and sold_kg <= 1000000),
  add column sold_amount numeric(14,2) check (sold_amount > 0 and sold_amount <= 1000000000),
  add column sold_recorded_at timestamptz,
  add column sold_recorded_by uuid references public.profiles(user_id),
  add constraint cf_lots_sale_complete check ((sold_kg is null) = (sold_amount is null)),
  add constraint cf_lots_sale_after_dispatch check (sold_kg is null or status = 'dispatched');
create index cf_lots_sold_by_idx on public.cf_lots (sold_recorded_by);

create function private.cf_record_lot_sale(p_lot uuid, p_kg numeric, p_amount numeric)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_tenant uuid := private.cf_require_tenant();
  v_status text;
begin
  perform private.cf_require_manager();
  if p_kg is null or p_kg <= 0 or p_kg > 1000000 then raise exception 'bad_kg'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000000 then raise exception 'bad_amount'; end if;
  select status into v_status from cf_lots where id = p_lot and tenant_id = v_tenant for update;
  if not found then raise exception 'lot_not_found'; end if;
  if v_status <> 'dispatched' then raise exception 'bad_status'; end if;
  update cf_lots
     set sold_kg = round(p_kg, 2), sold_amount = round(p_amount, 2), sold_recorded_at = now(), sold_recorded_by = auth.uid()
   where id = p_lot and tenant_id = v_tenant;
end $$;
revoke all on function private.cf_record_lot_sale(uuid, numeric, numeric) from public, anon;
grant execute on function private.cf_record_lot_sale(uuid, numeric, numeric) to authenticated;

create function public.cf_record_lot_sale(p_lot uuid, p_kg numeric, p_amount numeric)
returns void language sql security invoker set search_path = public, private as $$ select private.cf_record_lot_sale(p_lot, p_kg, p_amount) $$;
revoke all on function public.cf_record_lot_sale(uuid, numeric, numeric) from public, anon;
grant execute on function public.cf_record_lot_sale(uuid, numeric, numeric) to authenticated;

-- Same columns as before, then the sale and the margin (null until the sale is recorded).
create or replace view public.cf_lot_totals with (security_invoker = true) as
select l.id as lot_id, l.tenant_id, l.grade_id, l.code, l.status, l.opened_on, l.closed_at, l.dispatched_at, l.dispatched_to,
  g.code as grade_code, g.name as grade_name,
  coalesce(p.kg, 0) as kg, coalesce(p.amount, 0) as amount, coalesce(p.purchases, 0) as purchases,
  l.sold_kg, l.sold_amount,
  case when l.sold_kg > 0 then round(l.sold_amount / l.sold_kg, 2) end as sold_price_per_kg,
  case when l.sold_amount is not null then l.sold_amount - coalesce(p.amount, 0) end as margin
from public.cf_lots l
join public.cf_grades g on g.tenant_id = l.tenant_id and g.id = l.grade_id
left join lateral (
  select sum(kg) as kg, sum(amount) as amount, count(*) as purchases from public.cf_purchases
  where tenant_id = l.tenant_id and lot_id = l.id and voided_at is null
) p on true;
