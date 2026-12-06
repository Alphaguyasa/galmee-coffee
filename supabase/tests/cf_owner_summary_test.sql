-- cf_owner_summary test. Run with Supabase `execute_sql` after the migration (or wrapped with it in one block);
-- it RAISES so everything rolls back. Uses the existing demo owners (no auth.users writes), adds a test grade,
-- and compares before/after.
do $$
declare
  tc uuid := '6f905a74-74ac-46f7-9989-81e76f53c04b';  -- Galmee Coffee Demo
  us uuid := '26de792f-b79e-4354-8c0e-199c6a97660d';  -- its owner
  up uuid := 'b2a3e6ed-0def-44d1-89da-37d08f451de2';  -- Galmee Pharmacy Demo owner
  g uuid; f1 uuid; f2 uuid; b record; x record; r text := '';
  today date := (now() at time zone 'Africa/Addis_Ababa')::date;
begin
  insert into public.cf_grades(tenant_id, code, name, default_price) values (tc, 'TZ', 'Test cherry', 50) returning id into g;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  select * into b from public.cf_owner_summary;
  r := r || 'rows=' || (select count(*) from public.cf_owner_summary) || ' (expect 1); ';
  r := r || 'day=' || (b.day = today) || ' (expect true); ';

  f1 := public.cf_add_farmer('Summary Farmer One', 'Test kebele', '0911000931');
  f2 := public.cf_add_farmer('Summary Farmer Two', 'Test kebele', '0911000932');
  perform public.cf_record_purchase(f1, g, 100, 50, null, today, null);
  perform public.cf_record_advance(f1, 'payment', 3000, 'cash', null, today, null);
  perform public.cf_record_advance(f2, 'advance', 1000, 'telebirr', null, today, null);

  select * into x from public.cf_owner_summary;
  r := r || 'tx+' || (x.tx_count - b.tx_count) || ' bought+' || (x.sales_total - b.sales_total) || ' cash+' || (x.cash_total - b.cash_total)
       || ' credit=' || x.credit_total || ' (expect tx+1 bought+5000.00 cash+3000.00 credit=0.00); ';
  r := r || 'owed+' || (x.owed_total - b.owed_total) || ' attention+' || (x.attention_count - b.attention_count)
       || ' (expect owed+1000.00 attention+1); ';
  r := r || 'kg+' || ((x.extra->>'kg_today')::numeric - (b.extra->>'kg_today')::numeric)
       || ' farmers+' || ((x.extra->>'farmers_today')::int - (b.extra->>'farmers_today')::int)
       || ' paid_out+' || ((x.extra->>'paid_out_total')::numeric - (b.extra->>'paid_out_total')::numeric)
       || ' telebirr+' || ((x.extra->>'telebirr_paid')::numeric - (b.extra->>'telebirr_paid')::numeric)
       || ' due+' || ((x.extra->>'due_to_farmers')::numeric - (b.extra->>'due_to_farmers')::numeric)
       || ' (expect kg+100.00 farmers+1 paid_out+4000.00 telebirr+1000.00 due+2000.00); ';
  r := r || 'no names=' || (x.extra::text not like '%Summary%' and x.extra::text not like '%Test kebele%') || ' (expect true); ';

  perform set_config('request.jwt.claims', json_build_object('sub', up, 'role', 'authenticated')::text, true);
  r := r || 'pharmacy owner sees coffee=' || (select count(*) from public.cf_owner_summary) || ' (expect 0); ';

  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    perform 1 from public.cf_owner_summary;
    r := r || 'anon=allowed (expect permission denied); ';
  exception when insufficient_privilege then r := r || 'anon=permission denied (expect permission denied); ';
  end;
  perform set_config('role', 'postgres', true);
  r := r || 'authenticated may write=' || (has_table_privilege('authenticated', 'public.cf_owner_summary', 'UPDATE')
       or has_table_privilege('authenticated', 'public.cf_owner_summary', 'INSERT')) || ' (expect false); ';
  raise exception 'CF_SUMMARY_TEST_RESULTS: %', r;
end $$;
