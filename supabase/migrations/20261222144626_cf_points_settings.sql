-- Collection points and season settings.
--
-- * cf_points: the scales a business buys at. A weighing can carry the point it was bought at, so the owner can
--   compare points. Weighings without a point (one scale, or recorded before) stay valid.
-- * cf_record_purchase_at(..., p_point): the existing cf_record_purchase plus the point. The old function is
--   unchanged, so phones that still run the previous version (and their offline queue) keep working.
-- * cf_period_by_point(from, to): kilos and money per point.
-- * cf_settings: one row per business: the usual buying season (Ethiopian month and day, inside one Ethiopian
--   year) and after how many days without coffee a farmer with an open advance counts as quiet.
--   No row means the defaults: Meskerem 1 to Yekatit 30, 14 days.

create table public.cf_points (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default private.current_tenant() references public.tenants(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 2 and 60),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, id)
);
create unique index cf_points_name_idx on public.cf_points (tenant_id, lower(name));
alter table public.cf_points enable row level security;
create policy cf_points_sel on public.cf_points for select to authenticated
  using (tenant_id = (select private.current_tenant()));
create policy cf_points_ins on public.cf_points for insert to authenticated
  with check (tenant_id = (select private.current_tenant()) and (select private.current_app_role()) in ('owner','manager'));
create policy cf_points_upd on public.cf_points for update to authenticated
  using (tenant_id = (select private.current_tenant()) and (select private.current_app_role()) in ('owner','manager'))
  with check (tenant_id = (select private.current_tenant()) and (select private.current_app_role()) in ('owner','manager'));
revoke all on public.cf_points from anon, authenticated;
grant select on public.cf_points to authenticated;
grant insert (name), update (name, active) on public.cf_points to authenticated;

alter table public.cf_purchases
  add column point_id uuid,
  add constraint cf_purchases_point_fkey foreign key (tenant_id, point_id) references public.cf_points(tenant_id, id);
create index cf_purchases_point_idx on public.cf_purchases (tenant_id, point_id);

create function private.cf_record_purchase_at(p_farmer uuid, p_grade uuid, p_kg numeric, p_price numeric, p_moisture text, p_day date, p_client_ref uuid, p_point uuid)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  v_tenant uuid := private.cf_require_tenant();
  v_id uuid;
begin
  -- A resend of a weighing already recorded returns it as it is, also when the point was closed since.
  if p_client_ref is not null then
    select id into v_id from cf_purchases where tenant_id = v_tenant and client_ref = p_client_ref;
    if found then return v_id; end if;
  end if;
  if p_point is not null then
    perform 1 from cf_points where id = p_point and tenant_id = v_tenant and active for share;
    if not found then raise exception 'point_not_found'; end if;
  end if;
  v_id := private.cf_record_purchase(p_farmer, p_grade, p_kg, p_price, p_moisture, p_day, p_client_ref);
  if p_point is not null then
    update cf_purchases set point_id = p_point where id = v_id and tenant_id = v_tenant and point_id is null and created_by = auth.uid();
  end if;
  return v_id;
end $$;
revoke all on function private.cf_record_purchase_at(uuid, uuid, numeric, numeric, text, date, uuid, uuid) from public, anon;
grant execute on function private.cf_record_purchase_at(uuid, uuid, numeric, numeric, text, date, uuid, uuid) to authenticated;

create function public.cf_record_purchase_at(p_farmer uuid, p_grade uuid, p_kg numeric, p_price numeric, p_moisture text default null, p_day date default null, p_client_ref uuid default null, p_point uuid default null)
returns uuid language sql security invoker set search_path = public, private
as $$ select private.cf_record_purchase_at(p_farmer, p_grade, p_kg, p_price, p_moisture, p_day, p_client_ref, p_point) $$;
revoke all on function public.cf_record_purchase_at(uuid, uuid, numeric, numeric, text, date, uuid, uuid) from public, anon;
grant execute on function public.cf_record_purchase_at(uuid, uuid, numeric, numeric, text, date, uuid, uuid) to authenticated;

-- One row per point with weighings in the period; weighings without a point come last with a null id.
create function public.cf_period_by_point(p_from date, p_to date)
returns table (point_id uuid, name text, purchases bigint, farmers bigint, kg numeric, amount numeric, avg_price numeric)
language sql stable security invoker set search_path = public, private as $$
  select w.id, w.name, count(*), count(distinct p.farmer_id), sum(p.kg), sum(p.amount),
    round(sum(p.amount) / nullif(sum(p.kg), 0), 2)
  from cf_purchases p
  left join cf_points w on w.tenant_id = p.tenant_id and w.id = p.point_id
  where p.purchased_on between p_from and p_to and p.voided_at is null
  group by w.id, w.name
  order by sum(p.kg) filter (where w.id is not null) desc nulls last
$$;
revoke all on function public.cf_period_by_point(date, date) from public, anon;
grant execute on function public.cf_period_by_point(date, date) to authenticated;

create table public.cf_settings (
  tenant_id uuid primary key default private.current_tenant() references public.tenants(id) on delete cascade,
  season_from_month smallint not null default 1 check (season_from_month between 1 and 12),
  season_from_day smallint not null default 1 check (season_from_day between 1 and 30),
  season_to_month smallint not null default 6 check (season_to_month between 1 and 12),
  season_to_day smallint not null default 30 check (season_to_day between 1 and 30),
  quiet_days smallint not null default 14 check (quiet_days between 3 and 60),
  updated_at timestamptz not null default now(),
  check (season_to_month * 30 + season_to_day > season_from_month * 30 + season_from_day)
);
alter table public.cf_settings enable row level security;
create policy cf_settings_sel on public.cf_settings for select to authenticated
  using (tenant_id = (select private.current_tenant()));
create policy cf_settings_ins on public.cf_settings for insert to authenticated
  with check (tenant_id = (select private.current_tenant()) and (select private.current_app_role()) in ('owner','manager'));
create policy cf_settings_upd on public.cf_settings for update to authenticated
  using (tenant_id = (select private.current_tenant()) and (select private.current_app_role()) in ('owner','manager'))
  with check (tenant_id = (select private.current_tenant()) and (select private.current_app_role()) in ('owner','manager'));
revoke all on public.cf_settings from anon, authenticated;
grant select, insert, update on public.cf_settings to authenticated;

-- Hardening found on the way: cf_seasons still had the default DELETE and TRUNCATE rights for signed-in users.
-- The app never deletes a season, and TRUNCATE is not covered by row security.
revoke delete, truncate, references, trigger on public.cf_seasons from authenticated;
