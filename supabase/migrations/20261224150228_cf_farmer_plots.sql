-- cf_farmer_plots: where a farmer's coffee grows. Exporters who sell to the European Union have to name the field of every
-- kilo; a buyer who can give them the places sells to them, one who cannot does not.
--
-- A plot is one point (latitude, longitude, from the phone at the field or typed) with its size. Everybody at the business sees
-- the plots and adds them; only the owner and managers take one out. A plot is never changed: a wrong one is taken out and
-- added again, and it stays in the table with the day it was taken out. Points outside Ethiopia are refused, which also
-- catches latitude and longitude typed the wrong way round. No existing object is changed.

create table public.cf_farmer_plots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default private.current_tenant() references public.tenants(id) on delete cascade,
  farmer_id uuid not null references public.cf_farmers(id),
  name text check (char_length(name) between 1 and 60),
  lat numeric(8,6) not null check (lat between 3 and 15),
  lng numeric(9,6) not null check (lng between 32.9 and 48.1),
  hectares numeric(8,3) check (hectares > 0 and hectares <= 1000),
  accuracy_m int check (accuracy_m between 0 and 100000),
  client_ref uuid not null,
  created_by uuid not null references public.profiles(user_id),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by uuid references public.profiles(user_id),
  unique (tenant_id, client_ref),
  check ((removed_at is null) = (removed_by is null))
);
create index cf_farmer_plots_farmer_idx on public.cf_farmer_plots (farmer_id) where removed_at is null;
create index cf_farmer_plots_by_idx on public.cf_farmer_plots (created_by);
create index cf_farmer_plots_removed_by_idx on public.cf_farmer_plots (removed_by) where removed_by is not null;

alter table public.cf_farmer_plots enable row level security;
revoke all on public.cf_farmer_plots from anon, authenticated;
grant select on public.cf_farmer_plots to authenticated;
create policy cf_farmer_plots_sel on public.cf_farmer_plots for select to authenticated using (tenant_id = (select private.current_tenant()));

create function private.cf_add_plot(p_farmer uuid, p_lat numeric, p_lng numeric, p_hectares numeric, p_name text, p_accuracy int, p_client_ref uuid)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare v_tenant uuid := private.cf_require_tenant(); v_id uuid; v_lat numeric := round(p_lat, 6); v_lng numeric := round(p_lng, 6);
begin
  if p_client_ref is null then raise exception 'bad_ref'; end if;
  select id into v_id from cf_farmer_plots where tenant_id = v_tenant and client_ref = p_client_ref;
  if found then return v_id; end if;
  if v_lat is null or v_lng is null or v_lat not between 3 and 15 or v_lng not between 32.9 and 48.1 then raise exception 'bad_place'; end if;
  if p_hectares is not null and (round(p_hectares, 3) <= 0 or p_hectares > 1000) then raise exception 'bad_size'; end if;
  -- The lock keeps two phones from going past the limit together.
  perform 1 from cf_farmers where id = p_farmer and tenant_id = v_tenant for update;
  if not found then raise exception 'farmer_not_found'; end if;
  if (select count(*) from cf_farmer_plots where farmer_id = p_farmer and removed_at is null) >= 20 then raise exception 'too_many_plots'; end if;
  insert into cf_farmer_plots(tenant_id, farmer_id, name, lat, lng, hectares, accuracy_m, client_ref, created_by)
  values (v_tenant, p_farmer, nullif(left(btrim(coalesce(p_name, '')), 60), ''), v_lat, v_lng, round(p_hectares, 3), least(greatest(p_accuracy, 0), 100000), p_client_ref, auth.uid())
  returning id into v_id;
  return v_id;
end $$;
revoke all on function private.cf_add_plot(uuid, numeric, numeric, numeric, text, int, uuid) from public, anon;
grant execute on function private.cf_add_plot(uuid, numeric, numeric, numeric, text, int, uuid) to authenticated;
create function public.cf_add_plot(p_farmer uuid, p_lat numeric, p_lng numeric, p_hectares numeric default null, p_name text default null, p_accuracy int default null, p_client_ref uuid default null)
returns uuid language sql security invoker set search_path = public, private as $$ select private.cf_add_plot(p_farmer, p_lat, p_lng, p_hectares, p_name, p_accuracy, p_client_ref) $$;
revoke all on function public.cf_add_plot(uuid, numeric, numeric, numeric, text, int, uuid) from public, anon;
grant execute on function public.cf_add_plot(uuid, numeric, numeric, numeric, text, int, uuid) to authenticated;

create function private.cf_remove_plot(p_plot uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare v_tenant uuid := private.cf_require_tenant();
begin
  perform private.cf_require_manager();
  update cf_farmer_plots set removed_at = now(), removed_by = auth.uid() where id = p_plot and tenant_id = v_tenant and removed_at is null;
  if not found and not exists (select 1 from cf_farmer_plots where id = p_plot and tenant_id = v_tenant) then raise exception 'plot_not_found'; end if;
end $$;
revoke all on function private.cf_remove_plot(uuid) from public, anon;
grant execute on function private.cf_remove_plot(uuid) to authenticated;
create function public.cf_remove_plot(p_plot uuid)
returns void language sql security invoker set search_path = public, private as $$ select private.cf_remove_plot(p_plot) $$;
revoke all on function public.cf_remove_plot(uuid) from public, anon;
grant execute on function public.cf_remove_plot(uuid) to authenticated;

-- The read-only rules of an unpaid business cover the new table too.
do $$ begin
  if to_regprocedure('private.apply_write_locks()') is not null then perform private.apply_write_locks(); end if;
  if to_regprocedure('private.apply_hold_policies()') is not null then perform private.apply_hold_policies(); end if;
end $$;
