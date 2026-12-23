-- cf_clerk_cash: cash handed to the people who buy at the scales, and counted back.
-- In the season a clerk leaves in the morning with cash, pays farmers from it, and brings the rest back. Until now
-- nothing said how much should be left.
--
-- * cf_cash_moves: cash given to a person ('given') or brought back by them ('returned'). Written only by the owner or
--   a manager, never edited; a wrong entry is voided with a reason.
-- * cf_cash_held(): for each person with at least one move: given, returned, cash paid to farmers since their first
--   move, and what they should still hold (given - returned - paid). A voided payment counts as not paid. Negative
--   means they paid out more than they were given (own money, or a handover not written down).
--   Owner and managers see everyone; a clerk sees only the own line and own moves.

create table public.cf_cash_moves (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default private.current_tenant() references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id),
  kind text not null check (kind in ('given', 'returned')),
  amount numeric(14,2) not null check (amount > 0 and amount <= 100000000),
  note text check (char_length(note) <= 300),
  client_ref uuid not null,
  created_by uuid not null references public.profiles(user_id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles(user_id),
  void_reason text,
  unique (tenant_id, client_ref),
  check ((voided_at is null) = (void_reason is null))
);
create index cf_cash_moves_person_idx on public.cf_cash_moves (tenant_id, user_id, created_at);
create index cf_cash_moves_user_idx on public.cf_cash_moves (user_id);
create index cf_cash_moves_by_idx on public.cf_cash_moves (created_by);
create index cf_cash_moves_voided_by_idx on public.cf_cash_moves (voided_by) where voided_by is not null;
create index if not exists cf_advances_cash_by_idx on public.cf_advances (tenant_id, created_by, created_at) where method = 'cash' and voided_at is null;

alter table public.cf_cash_moves enable row level security;
revoke all on public.cf_cash_moves from anon, authenticated;
grant select on public.cf_cash_moves to authenticated;
create policy cf_cash_moves_sel on public.cf_cash_moves for select to authenticated
  using (tenant_id = (select private.current_tenant())
    and (user_id = (select auth.uid()) or (select private.current_app_role()) in ('owner', 'manager')));

create function private.cf_record_cash(p_user uuid, p_kind text, p_amount numeric, p_note text, p_client_ref uuid)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  v_tenant uuid := private.cf_require_tenant();
  v_id uuid;
begin
  perform private.cf_require_manager();
  if p_client_ref is null then raise exception 'bad_ref'; end if;
  select id into v_id from cf_cash_moves where tenant_id = v_tenant and client_ref = p_client_ref;
  if found then return v_id; end if;
  if p_kind is null or p_kind not in ('given', 'returned') then raise exception 'bad_kind'; end if;
  if p_amount is null or round(p_amount, 2) <= 0 or p_amount > 100000000 then raise exception 'bad_amount'; end if;
  -- Someone switched off can still bring cash back, but is given none.
  perform 1 from profiles where user_id = p_user and tenant_id = v_tenant and (active or p_kind = 'returned');
  if not found then raise exception 'person_not_found'; end if;
  insert into cf_cash_moves (tenant_id, user_id, kind, amount, note, client_ref, created_by)
  values (v_tenant, p_user, p_kind, round(p_amount, 2), nullif(btrim(coalesce(p_note, '')), ''), p_client_ref, auth.uid())
  on conflict (tenant_id, client_ref) do nothing
  returning id into v_id;
  if v_id is null then select id into v_id from cf_cash_moves where tenant_id = v_tenant and client_ref = p_client_ref; end if;
  return v_id;
end $$;

create function private.cf_void_cash(p_move uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_tenant uuid := private.cf_require_tenant();
  v_voided timestamptz;
begin
  perform private.cf_require_manager();
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then raise exception 'reason_required'; end if;
  select voided_at into v_voided from cf_cash_moves where id = p_move and tenant_id = v_tenant for update;
  if not found then raise exception 'cash_not_found'; end if;
  if v_voided is not null then raise exception 'already_voided'; end if;
  update cf_cash_moves set voided_at = now(), voided_by = auth.uid(), void_reason = left(btrim(p_reason), 300) where id = p_move;
end $$;

create function private.cf_cash_held()
returns table (user_id uuid, full_name text, active boolean, given numeric, returned numeric, paid numeric, held numeric, since timestamptz)
language plpgsql stable security definer set search_path = public, private as $$
#variable_conflict use_column
declare
  v_tenant uuid := private.cf_require_tenant();
  v_all boolean := private.current_app_role() in ('owner', 'manager');
begin
  return query
  with m as (
    select c.user_id, min(c.created_at) as since,
      coalesce(sum(c.amount) filter (where c.kind = 'given' and c.voided_at is null), 0) as given,
      coalesce(sum(c.amount) filter (where c.kind = 'returned' and c.voided_at is null), 0) as returned
    from cf_cash_moves c
    where c.tenant_id = v_tenant and (v_all or c.user_id = auth.uid())
    group by c.user_id
    -- A voided first handover still marks the start: it is usually typed again later, after payments were made.
    having bool_or(c.voided_at is null)
  )
  select m.user_id, p.full_name, p.active, m.given, m.returned, a.paid, m.given - m.returned - a.paid, m.since
  from m
  join profiles p on p.user_id = m.user_id and p.tenant_id = v_tenant
  cross join lateral (
    -- Counted from the first handover: earlier payments came out of money this list knows nothing about. Also by the
    -- day it was paid, so one made offline before the first handover and sent after it does not count.
    select coalesce(sum(x.amount), 0) as paid from cf_advances x
    where x.tenant_id = v_tenant and x.created_by = m.user_id and x.method = 'cash' and x.voided_at is null
      and x.created_at >= m.since and x.paid_on >= (m.since at time zone 'Africa/Addis_Ababa')::date
  ) a
  order by p.full_name, m.user_id;
end $$;

create function public.cf_record_cash(p_user uuid, p_kind text, p_amount numeric, p_note text, p_client_ref uuid)
returns uuid language sql security invoker set search_path = public, private as $$ select private.cf_record_cash(p_user, p_kind, p_amount, p_note, p_client_ref) $$;
create function public.cf_void_cash(p_move uuid, p_reason text)
returns void language sql security invoker set search_path = public, private as $$ select private.cf_void_cash(p_move, p_reason) $$;
create function public.cf_cash_held()
returns table (user_id uuid, full_name text, active boolean, given numeric, returned numeric, paid numeric, held numeric, since timestamptz)
language sql stable security invoker set search_path = public, private as $$ select * from private.cf_cash_held() $$;

do $$
declare f text;
begin
  foreach f in array array['cf_record_cash(uuid,text,numeric,text,uuid)', 'cf_void_cash(uuid,text)', 'cf_cash_held()'] loop
    execute format('revoke all on function private.%s from public, anon', f);
    execute format('grant execute on function private.%s to authenticated', f);
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- An unpaid or held business cannot record cash either (core_bill_03), nor write around it (hold policies).
  if to_regprocedure('private.apply_write_locks()') is not null then perform private.apply_write_locks(); end if;
  if to_regprocedure('private.apply_hold_policies()') is not null then perform private.apply_hold_policies(); end if;
end $$;
