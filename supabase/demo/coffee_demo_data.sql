-- Sample coffee buyer for the demo tenant: 50 farmers in five kebeles, four grades with prices that move through the
-- season, two weighing places, last season complete and this season up to today, with lots sent out and sold (one at a
-- loss, the latest still without a sale), advances before the season, payments after the weighings, some farmers who still
-- have to be paid, some who took an advance and went quiet, two cancelled entries, and this morning's cash.
--
-- Runs only on the tenant named exactly "Galmee Coffee Demo", and only once (it stops when the tenant already has a
-- farmer). Run it as the database owner (SQL editor), one statement. It only adds rows. The dates follow the day it runs.
--
-- Every name is made up. No phone numbers and no messages: rows are written directly, not through the buying functions, so
-- nobody is contacted.
do $demo$
declare
  v_tenant uuid;
  v_owner uuid;
  v_today date := (now() at time zone 'Africa/Addis_Ababa')::date;
  v_first text[] := array['Abdisa', 'Almaz', 'Bontu', 'Chala', 'Dinkinesh', 'Ebisa', 'Fikadu', 'Gadise', 'Hailu', 'Ibsa',
                          'Jemila', 'Kebede', 'Lelise', 'Mohammed', 'Nuria', 'Obsa', 'Rahima', 'Sisay', 'Tigist', 'Wakjira',
                          'Yeshi', 'Zeyneba', 'Tamirat', 'Birhane', 'Gutama'];
  v_last text[] := array['Tolera', 'Abba Gojam', 'Negasa', 'Kedir', 'Worku', 'Regassa', 'Abba Bulgu', 'Teshome', 'Dereje', 'Hundessa'];
  v_kebele text[] := array['Wanja', 'Sadi', 'Gure', 'Kota', 'Bore'];
  v_code text[] := array['RED', 'DRY', 'WASH', 'UNDER'];
  v_name text[] := array['Red cherry', 'Dried cherry', 'Washed parchment', 'Underripe'];
  v_price numeric[] := array[92, 168, 310, 55];
  v_moist text[] := array['11.5%', '12%', '12.5%', 'dried on beds', 'a little wet'];
  v_buyer text[] := array['Limu Export PLC (sample)', 'Jimma Dry Mill (sample)', 'Kaffa Traders (sample)'];
  v_grades uuid[] := '{}'; v_points uuid[] := '{}'; v_farmers uuid[] := '{}';
  v_lot uuid[] := array[null, null, null, null]::uuid[];
  v_lot_no int[] := array[0, 0, 0, 0];
  v_lot_kg numeric[] := array[0, 0, 0, 0];
  v_lot_amount numeric[] := array[0, 0, 0, 0];
  v_full numeric[] := array[3000, 1500, 900, 600];
  v_due numeric[]; v_id uuid; v_at timestamptz; v_kg numeric; v_p numeric; v_pay numeric; v_sent int := 0;
  v_start date; v_end date; r record; i int; s int;
begin
  select id into v_tenant from public.tenants where name = 'Galmee Coffee Demo';
  if v_tenant is null then raise exception 'The tenant "Galmee Coffee Demo" does not exist'; end if;
  select user_id into v_owner from public.profiles where tenant_id = v_tenant and role = 'owner' order by created_at limit 1;
  if v_owner is null then raise exception 'The demo tenant has no owner'; end if;
  if exists (select 1 from public.cf_farmers where tenant_id = v_tenant) then raise exception 'The sample coffee buyer is already loaded'; end if;
  perform setseed(0.27);

  -- This season began on the latest Meskerem 1 (11 September; the 12th now and then is close enough here).
  v_start := make_date(extract(year from v_today)::int, 9, 11);
  if v_start > v_today then v_start := (v_start - interval '1 year')::date; end if;

  for i in 1..4 loop
    insert into public.cf_grades (tenant_id, code, name, default_price) values (v_tenant, v_code[i], v_name[i], v_price[i]) returning id into v_id;
    v_grades := v_grades || v_id;
  end loop;
  for i in 1..2 loop
    insert into public.cf_points (tenant_id, name) values (v_tenant, (array['Warehouse', 'Market scale'])[i]) returning id into v_id;
    v_points := v_points || v_id;
  end loop;
  insert into public.cf_seasons (tenant_id, name, starts_on, ends_on, bonus_per_kg, ceiling_per_kg, opens_on)
    values (v_tenant, 'Last season', (v_start - interval '1 year')::date, (v_start - interval '1 year')::date + 178, 2, 25, v_start);
  for i in 1..50 loop
    insert into public.cf_farmers (tenant_id, farmer_no, name, kebele, created_by, created_at)
      values (v_tenant, i, v_first[1 + (i - 1) % 25] || ' ' || v_last[1 + (i + 3 * ((i - 1) / 25)) % 10], v_kebele[1 + (i - 1) / 10], v_owner, (v_start - interval '1 year')::date)
      returning id into v_id;
    v_farmers := v_farmers || v_id;
  end loop;
  v_due := array_fill(0::numeric, array[50]);

  for s in 1..2 loop
    v_start := (v_start - case when s = 1 then interval '1 year' else interval '0' end)::date;
    if s = 2 then v_start := (v_start + interval '1 year')::date; end if;
    v_end := least(v_start + 170, v_today);

    -- Advances in the first weeks. This season farmers 46 to 50 take one and then bring little or nothing.
    for i in 1..50 loop
      continue when i % 5 in (1, 3) and i <= 45;
      v_pay := (15 + floor(random() * 40)) * 100;
      insert into public.cf_advances (tenant_id, farmer_id, kind, amount, method, paid_on, created_by, created_at)
        select v_tenant, v_farmers[i], 'advance', v_pay, 'cash', d, v_owner, (d + time '10:00') at time zone 'Africa/Addis_Ababa'
          from (select v_start + (i % 14) as d) x where d <= v_today;
      if found then v_due[i] := v_due[i] - v_pay; end if;
    end loop;

    -- The weighings in the order of their days: most between the sixth and the fifteenth week.
    for r in
      select * from (
        select f, v_start + 20 + floor((random() + random()) / 2 * 140)::int as day, random() as g, random() as w, random() as pay, random() as m, random() as clock
          from generate_series(1, 50) f, generate_series(1, 11) n
         where not (s = 2 and f in (46, 47)) and not (s = 2 and f between 48 and 50 and n > 2)
      ) x
      where day <= v_end and extract(isodow from day) <> 7 and (s = 1 or f <= 47 or day < v_start + 60)
      order by day, clock
    loop
      i := case when r.g < 0.58 then 1 when r.g < 0.80 then 2 when r.g < 0.93 then 3 else 4 end;
      v_at := (r.day + time '07:30' + r.clock * interval '9 hours') at time zone 'Africa/Addis_Ababa';
      if v_at > now() then v_at := now() - interval '1 minute'; end if;
      if v_lot[i] is null then
        v_lot_no[i] := v_lot_no[i] + 1; v_lot_kg[i] := 0; v_lot_amount[i] := 0;
        insert into public.cf_lots (tenant_id, grade_id, lot_no, code, opened_on, created_by, created_at)
          values (v_tenant, v_grades[i], v_lot_no[i], v_code[i] || '-' || lpad(v_lot_no[i]::text, 3, '0'), r.day, v_owner, v_at) returning id into v_id;
        v_lot[i] := v_id;
      end if;
      v_kg := round(((case i when 1 then 45 when 2 then 25 when 3 then 18 else 12 end) * (0.4 + r.w * 1.6))::numeric, 1);
      -- Prices climb slowly through the season and were lower last year.
      v_p := round(v_price[i] * (case when s = 1 then 0.84 else 0.96 end + 0.09 * (r.day - v_start) / 170));
      insert into public.cf_purchases (tenant_id, farmer_id, grade_id, lot_id, kg, price_per_kg, moisture_note, point_id, purchased_on, created_by, created_at)
        values (v_tenant, v_farmers[r.f], v_grades[i], v_lot[i], v_kg, v_p, case when i in (2, 3) and r.m < 0.6 then v_moist[1 + floor(r.m / 0.6 * 5)::int] end,
                case when s = 2 then v_points[case when r.f <= 20 then 2 else 1 end] end, r.day, v_owner, v_at);
      v_lot_kg[i] := v_lot_kg[i] + v_kg;
      v_lot_amount[i] := v_lot_amount[i] + round(v_kg * v_p, 2);
      v_due[r.f] := v_due[r.f] + round(v_kg * v_p, 2);

      if v_due[r.f] >= 100 and (r.pay < 0.82 or s = 1) then
        v_pay := v_due[r.f];
        insert into public.cf_advances (tenant_id, farmer_id, kind, amount, method, paid_on, created_by, created_at)
          values (v_tenant, v_farmers[r.f], 'payment', v_pay, (case when r.pay < 0.25 then 'telebirr' else 'cash' end)::public.pay_method, r.day, v_owner, v_at + interval '30 seconds');
        v_due[r.f] := v_due[r.f] - v_pay;
      end if;

      -- A full lot goes to a buyer the next day; the one sent out in the last days has no sale yet.
      if v_lot_kg[i] >= v_full[i] and r.day < v_today - 1 then
        v_sent := v_sent + 1;
        update public.cf_lots
           set status = 'dispatched', closed_at = v_at + interval '1 hour', dispatched_at = v_at + interval '1 day', dispatched_to = v_buyer[1 + v_sent % 3],
               sold_kg = case when r.day < v_today - 12 then round(v_lot_kg[i] * (0.97 + 0.02 * r.m)::numeric, 1) end,
               sold_amount = case when r.day < v_today - 12 then round(v_lot_amount[i] * (case when v_sent % 7 = 4 then 0.97 else 1.07 + 0.08 * r.m end)::numeric, -1) end,
               sold_recorded_at = case when r.day < v_today - 12 then v_at + interval '4 days' end,
               sold_recorded_by = case when r.day < v_today - 12 then v_owner end
         where id = v_lot[i];
        v_lot[i] := null;
      end if;
    end loop;

    -- What was left at the end of last season went out in the days after it.
    if s = 1 then
      for i in 1..4 loop
        continue when v_lot[i] is null;
        update public.cf_lots
           set status = 'dispatched', closed_at = (v_end + 2)::timestamptz, dispatched_at = (v_end + 3)::timestamptz, dispatched_to = v_buyer[1 + i % 3],
               sold_kg = round(v_lot_kg[i] * 0.98, 1), sold_amount = round(v_lot_amount[i] * 1.09, -1), sold_recorded_at = (v_end + 9)::timestamptz, sold_recorded_by = v_owner
         where id = v_lot[i];
        v_lot[i] := null;
      end loop;
    end if;
  end loop;

  -- Two cancelled entries, so the statement shows how a mistake looks.
  insert into public.cf_advances (tenant_id, farmer_id, kind, amount, method, paid_on, created_by, created_at, voided_at, voided_by, void_reason)
    values (v_tenant, v_farmers[2], 'advance', 5000, 'cash', v_today - 9, v_owner, now() - interval '9 days', now() - interval '9 days' + interval '10 minutes', v_owner, 'Typed 5000, was 500');
  insert into public.cf_purchases (tenant_id, farmer_id, grade_id, lot_id, kg, price_per_kg, purchased_on, created_by, created_at, voided_at, voided_by, void_reason)
    select v_tenant, v_farmers[3], l.grade_id, l.id, 610, 95, greatest(l.opened_on, v_today - 5), v_owner, now() - interval '5 days', now() - interval '5 days' + interval '5 minutes', v_owner, 'Weighed 61.0 kg, not 610'
      from public.cf_lots l where l.tenant_id = v_tenant and l.status = 'open' order by l.code limit 1;

  -- Cash for the scale this morning.
  insert into public.cf_cash_moves (tenant_id, user_id, kind, amount, note, client_ref, created_by, created_at)
    values (v_tenant, v_owner, 'given', 60000, 'For the market scale', gen_random_uuid(), v_owner, least((v_today + time '07:00') at time zone 'Africa/Addis_Ababa', now()));
end
$demo$;
