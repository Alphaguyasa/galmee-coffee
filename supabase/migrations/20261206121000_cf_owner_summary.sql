-- cf_owner_summary: the coffee collector's row of the owner-summary contract (E3 step 12), read by the Telegram
-- bot's /today and /owed. One row per coffee tenant the caller can see (security_invoker), for today in
-- Africa/Addis_Ababa.
--   tx_count / sales_total = cherry purchases recorded today and what they cost
--   cash_total             = paid out to farmers in cash today (payments and advances)
--   credit_total           = 0 (no credit sales)
--   owed_total             = advances not yet covered: what farmers owe back (advanced + paid above what was bought)
--   attention_count        = farmers still waiting to be paid (bought more than advanced + paid)
--   extra                  = kg_today, farmers_today, paid_out_total, telebirr_paid, due_to_farmers, open_lots, kg_on_hand
-- Figures only: no farmer names, kebeles or phones cross this view.
create or replace view public.cf_owner_summary with (security_invoker = true) as
with bounds as (
  select (now() at time zone 'Africa/Addis_Ababa')::date as day
)
select t.id as tenant_id,
       b.day,
       coalesce(pu.n, 0)::integer as tx_count,
       coalesce(pu.amount, 0)::numeric(14,2) as sales_total,
       coalesce(ad.cash, 0)::numeric(14,2) as cash_total,
       0::numeric(14,2) as credit_total,
       coalesce(fb.owed_back, 0)::numeric(14,2) as owed_total,
       coalesce(fb.waiting, 0)::integer as attention_count,
       jsonb_build_object(
         'kg_today', coalesce(pu.kg, 0)::numeric(14,2),
         'farmers_today', coalesce(pu.farmers, 0),
         'paid_out_total', coalesce(ad.total, 0)::numeric(14,2),
         'telebirr_paid', coalesce(ad.telebirr, 0)::numeric(14,2),
         'due_to_farmers', coalesce(fb.due, 0)::numeric(14,2),
         'open_lots', coalesce(lo.n, 0),
         'kg_on_hand', coalesce(st.kg, 0)::numeric(14,2)
       ) as extra
  from public.tenants t
 cross join bounds b
  left join lateral (
    select count(*) as n, sum(p.amount) as amount, sum(p.kg) as kg, count(distinct p.farmer_id) as farmers
      from public.cf_purchases p
     where p.tenant_id = t.id and p.purchased_on = b.day and p.voided_at is null
  ) pu on true
  left join lateral (
    select sum(a.amount) as total,
           sum(a.amount) filter (where a.method = 'cash') as cash,
           sum(a.amount) filter (where a.method = 'telebirr') as telebirr
      from public.cf_advances a
     where a.tenant_id = t.id and a.paid_on = b.day and a.voided_at is null
  ) ad on true
  left join lateral (
    select sum(-fb.due) filter (where fb.due < 0) as owed_back,
           sum(fb.due) filter (where fb.due > 0) as due,
           count(*) filter (where fb.due > 0) as waiting
      from public.cf_farmer_balances fb
     where fb.tenant_id = t.id
  ) fb on true
  left join lateral (
    select count(*) as n from public.cf_lots l where l.tenant_id = t.id and l.status = 'open'
  ) lo on true
  left join lateral (
    select sum(s.kg_on_hand) as kg from public.cf_stock_by_grade s where s.tenant_id = t.id
  ) st on true
 where t.vertical = 'coffee';

revoke all on public.cf_owner_summary from public, anon, authenticated;
grant select on public.cf_owner_summary to authenticated, service_role;
