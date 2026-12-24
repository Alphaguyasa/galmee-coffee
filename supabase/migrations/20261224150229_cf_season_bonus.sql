-- cf_bonuses: the season's bonus becomes money the farmer can be paid.
--
-- Until now the bonus per kilo stood only on letters and settlement sheets. Paying it out was refused ("more than is due") or
-- had to be written down as a loan, which made the farmer owe it back. Now the owner or a manager puts the bonus of a season that
-- is over on the farmers' accounts: once per farmer and season, at the rate of the season on that day. From there it is due like
-- coffee: pay day, receipts, statements and the balance all count it.
--
-- Changes two existing coffee objects, both only by adding: the view cf_farmer_balances gets a last column `bonus` and counts it
-- in `due`; cf_farmer_statement lists bonuses as entry 'bonus' (label: the season). Without a bonus both answer as before.

create table public.cf_bonuses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default private.current_tenant() references public.tenants(id) on delete cascade,
  season_id uuid not null,
  farmer_id uuid not null references public.cf_farmers(id),
  kg numeric(14,3) not null check (kg > 0),
  rate numeric(12,2) not null check (rate > 0),
  amount numeric(14,2) not null check (amount > 0),
  credited_on date not null,
  created_by uuid not null references public.profiles(user_id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles(user_id),
  void_reason text,
  foreign key (tenant_id, season_id) references public.cf_seasons(tenant_id, id),
  check ((voided_at is null) = (void_reason is null))
);
create unique index cf_bonuses_once_uq on public.cf_bonuses (season_id, farmer_id) where voided_at is null;
create index cf_bonuses_farmer_idx on public.cf_bonuses (tenant_id, farmer_id);
create index cf_bonuses_farmer_fk_idx on public.cf_bonuses (farmer_id);
create index cf_bonuses_season_idx on public.cf_bonuses (tenant_id, season_id);
create index cf_bonuses_by_idx on public.cf_bonuses (created_by);
create index cf_bonuses_voided_by_idx on public.cf_bonuses (voided_by) where voided_by is not null;

alter table public.cf_bonuses enable row level security;
revoke all on public.cf_bonuses from anon, authenticated;
grant select on public.cf_bonuses to authenticated;
create policy cf_bonuses_sel on public.cf_bonuses for select to authenticated using (tenant_id = (select private.current_tenant()));

create or replace view public.cf_farmer_balances with (security_invoker = true) as
select f.id as farmer_id, f.tenant_id,
  coalesce(p.kg, 0) as kg,
  coalesce(p.amount, 0) as bought,
  coalesce(a.advanced, 0) as advanced,
  coalesce(a.paid, 0) as paid,
  coalesce(p.amount, 0) + coalesce(b.amount, 0) - coalesce(a.advanced, 0) - coalesce(a.paid, 0) as due,
  coalesce(b.amount, 0) as bonus
from public.cf_farmers f
left join lateral (
  select sum(kg) as kg, sum(amount) as amount from public.cf_purchases
  where tenant_id = f.tenant_id and farmer_id = f.id and voided_at is null
) p on true
left join lateral (
  select sum(amount) filter (where kind = 'advance') as advanced, sum(amount) filter (where kind = 'payment') as paid
  from public.cf_advances where tenant_id = f.tenant_id and farmer_id = f.id and voided_at is null
) a on true
left join lateral (
  select sum(amount) as amount from public.cf_bonuses where tenant_id = f.tenant_id and farmer_id = f.id and voided_at is null
) b on true;

create or replace function public.cf_farmer_statement(p_farmer uuid)
returns table (id uuid, day date, entry text, label text, kg numeric, price numeric, moisture text, method pay_method, credit numeric, debit numeric, balance numeric, voided boolean, void_reason text)
language sql stable security invoker set search_path = public, private as $$
  with lines as (
    select p.id, p.purchased_on as day, p.created_at, 'purchase'::text as entry, g.name as label, p.kg, p.price_per_kg as price,
      p.moisture_note as moisture, null::pay_method as method,
      case when p.voided_at is null then p.amount else 0 end as credit, 0::numeric as debit,
      p.voided_at is not null as voided, p.void_reason, p.amount as raw
    from cf_purchases p join cf_grades g on g.tenant_id = p.tenant_id and g.id = p.grade_id
    where p.farmer_id = p_farmer
    union all
    select a.id, a.paid_on, a.created_at, a.kind, a.note, null, null, null, a.method,
      0, case when a.voided_at is null then a.amount else 0 end,
      a.voided_at is not null, a.void_reason, a.amount
    from cf_advances a where a.farmer_id = p_farmer
    union all
    select b.id, b.credited_on, b.created_at, 'bonus', s.name, b.kg, b.rate, null, null,
      case when b.voided_at is null then b.amount else 0 end, 0,
      b.voided_at is not null, b.void_reason, b.amount
    from cf_bonuses b join cf_seasons s on s.tenant_id = b.tenant_id and s.id = b.season_id
    where b.farmer_id = p_farmer
  )
  select id, day, entry, label, kg, price, moisture, method,
    case when voided and entry in ('purchase', 'bonus') then raw else credit end,
    case when voided and entry not in ('purchase', 'bonus') then raw else debit end,
    sum(credit - debit) over (order by day, created_at, id),
    voided, void_reason
  from lines
  order by day, created_at, id
$$;

-- For one farmer or for all; who has it already is left as he is, so sending twice adds nothing. A farmer who is switched off
-- cannot be paid either: he gets it when he is switched on and this is sent again.
create function private.cf_credit_bonus(p_season uuid, p_farmer uuid)
returns table (farmers int, amount numeric) language plpgsql security definer set search_path = public, private as $$
declare
  v_tenant uuid := private.cf_require_tenant();
  v_today date := (now() at time zone 'Africa/Addis_Ababa')::date;
  s cf_seasons%rowtype;
begin
  perform private.cf_require_manager();
  select * into s from cf_seasons where id = p_season and tenant_id = v_tenant for update;
  if not found then raise exception 'season_not_found'; end if;
  if s.bonus_per_kg <= 0 then raise exception 'no_bonus'; end if;
  if s.ends_on >= v_today then raise exception 'season_running'; end if;
  return query
  with brought as (
    select x.farmer_id, sum(x.kg) as kg from cf_purchases x join cf_farmers f on f.id = x.farmer_id and f.active
    where x.tenant_id = v_tenant and x.voided_at is null and x.purchased_on between s.starts_on and s.ends_on and (p_farmer is null or x.farmer_id = p_farmer)
    group by x.farmer_id
  ), added as (
    insert into cf_bonuses(tenant_id, season_id, farmer_id, kg, rate, amount, credited_on, created_by)
    select v_tenant, s.id, b.farmer_id, b.kg, s.bonus_per_kg, round(b.kg * s.bonus_per_kg, 2), v_today, auth.uid()
    from brought b where round(b.kg * s.bonus_per_kg, 2) > 0
    on conflict (season_id, farmer_id) where voided_at is null do nothing
    returning cf_bonuses.amount
  )
  select count(*)::int, coalesce(sum(added.amount), 0) from added;
end $$;
revoke all on function private.cf_credit_bonus(uuid, uuid) from public, anon;
grant execute on function private.cf_credit_bonus(uuid, uuid) to authenticated;
create function public.cf_credit_bonus(p_season uuid, p_farmer uuid default null)
returns table (farmers int, amount numeric) language sql security invoker set search_path = public, private as $$ select * from private.cf_credit_bonus(p_season, p_farmer) $$;
revoke all on function public.cf_credit_bonus(uuid, uuid) from public, anon;
grant execute on function public.cf_credit_bonus(uuid, uuid) to authenticated;

create function private.cf_void_bonus(p_bonus uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, private as $$
declare v_tenant uuid := private.cf_require_tenant(); v_voided timestamptz;
begin
  perform private.cf_require_manager();
  if coalesce(char_length(btrim(p_reason)), 0) < 2 then raise exception 'reason_required'; end if;
  select voided_at into v_voided from cf_bonuses where id = p_bonus and tenant_id = v_tenant for update;
  if not found then raise exception 'bonus_not_found'; end if;
  if v_voided is not null then raise exception 'already_voided'; end if;
  update cf_bonuses set voided_at = now(), voided_by = auth.uid(), void_reason = left(btrim(p_reason), 300) where id = p_bonus;
end $$;
revoke all on function private.cf_void_bonus(uuid, text) from public, anon;
grant execute on function private.cf_void_bonus(uuid, text) to authenticated;
create function public.cf_void_bonus(p_bonus uuid, p_reason text)
returns void language sql security invoker set search_path = public, private as $$ select private.cf_void_bonus(p_bonus, p_reason) $$;
revoke all on function public.cf_void_bonus(uuid, text) from public, anon;
grant execute on function public.cf_void_bonus(uuid, text) to authenticated;

-- The read-only rules of an unpaid business cover the new table too.
do $$ begin
  if to_regprocedure('private.apply_write_locks()') is not null then perform private.apply_write_locks(); end if;
  if to_regprocedure('private.apply_hold_policies()') is not null then perform private.apply_hold_policies(); end if;
end $$;
