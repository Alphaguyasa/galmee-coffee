-- cf_lot_counts: a lot weighed again in the warehouse. Coffee dries, sacks tear, and sacks walk away: only a second weighing
-- shows it before the buyer's scale does. Each count keeps what the book said at that moment, so the difference stays
-- true when more coffee comes into the lot afterwards.
--
-- Everybody at the business may weigh and sees the counts. A count is never edited or deleted; a wrong one is followed by a
-- new one, and the latest counts. A lot that was sent out cannot be weighed any more. No existing object is changed.

create table public.cf_lot_counts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default private.current_tenant() references public.tenants(id) on delete cascade,
  lot_id uuid not null references public.cf_lots(id),
  kg numeric(12,3) not null check (kg >= 0 and kg <= 10000000),
  book_kg numeric(12,3) not null check (book_kg >= 0),
  note text check (char_length(note) between 1 and 200),
  client_ref uuid not null,
  counted_by uuid not null references public.profiles(user_id),
  counted_by_name text,
  created_at timestamptz not null default now(),
  unique (tenant_id, client_ref)
);
create index cf_lot_counts_lot_idx on public.cf_lot_counts (lot_id, created_at desc);
create index cf_lot_counts_by_idx on public.cf_lot_counts (counted_by);

alter table public.cf_lot_counts enable row level security;
revoke all on public.cf_lot_counts from anon, authenticated;
grant select on public.cf_lot_counts to authenticated;
create policy cf_lot_counts_sel on public.cf_lot_counts for select to authenticated using (tenant_id = (select private.current_tenant()));

create function private.cf_count_lot(p_lot uuid, p_kg numeric, p_note text, p_client_ref uuid)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  v_tenant uuid := private.cf_require_tenant();
  v_id uuid;
  v_status text;
  v_book numeric;
begin
  if p_client_ref is null then raise exception 'bad_ref'; end if;
  select id into v_id from cf_lot_counts where tenant_id = v_tenant and client_ref = p_client_ref;
  if found then return v_id; end if;
  if p_kg is null or p_kg < 0 or p_kg > 10000000 then raise exception 'bad_kg'; end if;
  -- The lock keeps a weighing from coming into the lot between the sum and the count.
  select status into v_status from cf_lots where id = p_lot and tenant_id = v_tenant for update;
  if not found then raise exception 'lot_not_found'; end if;
  if v_status = 'dispatched' then raise exception 'lot_dispatched'; end if;
  select coalesce(sum(kg), 0) into v_book from cf_purchases where lot_id = p_lot and tenant_id = v_tenant and voided_at is null;
  insert into cf_lot_counts(tenant_id, lot_id, kg, book_kg, note, client_ref, counted_by, counted_by_name)
  values (v_tenant, p_lot, round(p_kg, 3), v_book, nullif(left(btrim(coalesce(p_note, '')), 200), ''), p_client_ref, auth.uid(), (select full_name from profiles where user_id = auth.uid()))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function private.cf_count_lot(uuid, numeric, text, uuid) from public, anon;
grant execute on function private.cf_count_lot(uuid, numeric, text, uuid) to authenticated;
create function public.cf_count_lot(p_lot uuid, p_kg numeric, p_note text default null, p_client_ref uuid default null)
returns uuid language sql security invoker set search_path = public, private as $$ select private.cf_count_lot(p_lot, p_kg, p_note, p_client_ref) $$;
revoke all on function public.cf_count_lot(uuid, numeric, text, uuid) from public, anon;
grant execute on function public.cf_count_lot(uuid, numeric, text, uuid) to authenticated;

-- The read-only rules of an unpaid business cover the new table too.
do $$ begin
  if to_regprocedure('private.apply_write_locks()') is not null then perform private.apply_write_locks(); end if;
  if to_regprocedure('private.apply_hold_policies()') is not null then perform private.apply_hold_policies(); end if;
end $$;
