-- CF2 steps 1-2: farmer card with a QR (shared/galmee/specs/stars/CF2_FARMER_CARD_QR.md).
--
-- Deviation from the spec, on purpose: the human number on the card is the existing per-business farmer_no
-- (stable, unique, already printed in lists as the farmer's number), shown as F-0042. So no new card_no
-- column or sequence; only the opaque QR code and its issue time are added.
--
-- * card_code: 24 random hex characters (92 random bits), one active code per farmer; reissue rotates it and
--   the old card stops working at once. Unique per business.
-- * cf_issue_card(farmer): first card any member of the business (the clerk registers farmers at the scale);
--   a REISSUE (farmer already has a code) is owner/manager only.
-- * cf_lookup_card(code): any member; scoped to the caller's business; returns the farmer and the one figure
--   the clerk needs (what the farmer is owed, negative = advance outstanding), or {"found": false}.
--   Rate limited to 120 lookups a minute per user (queue pace).
-- * cf_prepare_cards(kebele): owner/manager season-start batch: gives a code to every active farmer in the
--   kebele (or all) that has none, and returns the print rows for all of them.

alter table public.cf_farmers
  add column card_code text check (card_code ~ '^[0-9a-f]{24}$'),
  add column card_issued_at timestamptz;
create unique index cf_farmers_card_code_idx on public.cf_farmers (tenant_id, card_code) where card_code is not null;

create table public.cf_card_lookups (
  tenant_id uuid not null default private.current_tenant() references public.tenants(id) on delete cascade,
  user_id uuid not null,
  minute timestamptz not null,
  n int not null default 0,
  primary key (user_id, minute)
);
create index cf_card_lookups_tenant_idx on public.cf_card_lookups (tenant_id);
alter table public.cf_card_lookups enable row level security;
-- No policies: only the lookup function touches it.
revoke all on public.cf_card_lookups from anon, authenticated;

create or replace function private.cf_new_card_code() returns text
language sql volatile set search_path = '' as $$
  select substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) || substr(replace(gen_random_uuid()::text, '-', ''), 17, 12)
$$;
revoke all on function private.cf_new_card_code() from public, anon, authenticated;

create or replace function private.cf_issue_card_impl(p_farmer uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := private.core_require_tenant();
  f public.cf_farmers;
  v_code text;
begin
  select * into f from public.cf_farmers x where x.id = p_farmer and x.tenant_id = v_tenant for update;
  if not found then raise exception 'farmer_not_found' using errcode = 'P0002'; end if;
  if not f.active then raise exception 'farmer_inactive' using errcode = '22023'; end if;
  if f.card_code is not null and private.current_app_role()::text not in ('owner', 'manager') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  loop
    v_code := private.cf_new_card_code();
    exit when not exists (select 1 from public.cf_farmers x where x.tenant_id = v_tenant and x.card_code = v_code);
  end loop;
  update public.cf_farmers set card_code = v_code, card_issued_at = now() where id = p_farmer;
  return jsonb_build_object('farmer_no', f.farmer_no, 'code', v_code, 'name', f.name, 'kebele', f.kebele, 'reissue', f.card_code is not null);
end $$;
revoke all on function private.cf_issue_card_impl(uuid) from public, anon, authenticated;
grant execute on function private.cf_issue_card_impl(uuid) to authenticated;

create or replace function public.cf_issue_card(p_farmer uuid)
returns jsonb language sql security invoker set search_path = public, private
as $$ select private.cf_issue_card_impl(p_farmer) $$;
revoke all on function public.cf_issue_card(uuid) from public, anon;
grant execute on function public.cf_issue_card(uuid) to authenticated;

create or replace function private.cf_lookup_card_impl(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := private.core_require_tenant();
  v_n int;
  f public.cf_farmers;
  v_due numeric;
begin
  insert into public.cf_card_lookups (tenant_id, user_id, minute, n)
    values (v_tenant, auth.uid(), date_trunc('minute', now()), 1)
    on conflict (user_id, minute) do update set n = public.cf_card_lookups.n + 1
    returning n into v_n;
  if v_n > 120 then raise exception 'rate_limited' using errcode = '54000'; end if;
  delete from public.cf_card_lookups where user_id = auth.uid() and minute < date_trunc('minute', now()) - interval '10 minutes';

  if p_code is null or p_code !~ '^[0-9a-f]{24}$' then return jsonb_build_object('found', false); end if;
  select * into f from public.cf_farmers x where x.tenant_id = v_tenant and x.card_code = p_code and x.active;
  if not found then return jsonb_build_object('found', false); end if;
  select b.due into v_due from public.cf_farmer_balances b where b.farmer_id = f.id and b.tenant_id = v_tenant;
  return jsonb_build_object('found', true, 'farmer_id', f.id, 'farmer_no', f.farmer_no, 'name', f.name, 'kebele', f.kebele, 'due', coalesce(v_due, 0));
end $$;
revoke all on function private.cf_lookup_card_impl(text) from public, anon, authenticated;
grant execute on function private.cf_lookup_card_impl(text) to authenticated;

create or replace function public.cf_lookup_card(p_code text)
returns jsonb language sql security invoker set search_path = public, private
as $$ select private.cf_lookup_card_impl(p_code) $$;
revoke all on function public.cf_lookup_card(text) from public, anon;
grant execute on function public.cf_lookup_card(text) to authenticated;

create or replace function private.cf_prepare_cards_impl(p_kebele text)
returns table (farmer_id uuid, farmer_no int, name text, kebele text, card_code text, card_issued_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := private.core_require_tenant();
  r record;
  v_code text;
begin
  perform private.cf_require_manager();
  for r in
    select x.id from public.cf_farmers x
     where x.tenant_id = v_tenant and x.active and x.card_code is null
       and (p_kebele is null or x.kebele = p_kebele)
     for update
  loop
    loop
      v_code := private.cf_new_card_code();
      exit when not exists (select 1 from public.cf_farmers y where y.tenant_id = v_tenant and y.card_code = v_code);
    end loop;
    update public.cf_farmers set card_code = v_code, card_issued_at = now() where id = r.id;
  end loop;
  return query
    select x.id, x.farmer_no, x.name, x.kebele, x.card_code, x.card_issued_at
      from public.cf_farmers x
     where x.tenant_id = v_tenant and x.active and (p_kebele is null or x.kebele = p_kebele)
     order by x.kebele, x.farmer_no
     limit 2000;
end $$;
revoke all on function private.cf_prepare_cards_impl(text) from public, anon, authenticated;
grant execute on function private.cf_prepare_cards_impl(text) to authenticated;

create or replace function public.cf_prepare_cards(p_kebele text default null)
returns table (farmer_id uuid, farmer_no int, name text, kebele text, card_code text, card_issued_at timestamptz)
language sql security invoker set search_path = public, private
as $$ select * from private.cf_prepare_cards_impl(p_kebele) $$;
revoke all on function public.cf_prepare_cards(text) from public, anon;
grant execute on function public.cf_prepare_cards(text) to authenticated;
