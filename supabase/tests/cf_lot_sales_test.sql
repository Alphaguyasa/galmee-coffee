-- Run after pending/20261209160000_cf_lot_sales.sql (same rolled-back block). Uses the coffee demo owner; makes its own grade, farmer and purchase.
-- Expected: RESULTS: open=bad_status zero=bad_kg sold=true price_ok=true margin_ok=true again=true direct=denied other=lot_not_found clerk=not_allowed anon=false
do $t$
declare
  ta uuid; uo uuid; lot uuid; g uuid; f uuid; r text := ''; v record; cost numeric;
begin
  select id into ta from public.tenants where name = 'Galmee Coffee Demo';
  select user_id into uo from public.profiles where tenant_id = ta and role = 'owner' limit 1;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  insert into public.cf_grades(code, name, default_price) values ('TZ', 'Test cherry', 50) returning id into g;
  f := public.cf_add_farmer('Test Farmer', 'Test Kebele', null);
  perform public.cf_record_purchase(f, g, 300, 50);
  select lot_id, amount into lot, cost from public.cf_lot_totals where grade_id = g;
  begin perform public.cf_record_lot_sale(lot, 100, 1000); r := r || 'open=allowed '; exception when others then r := r || 'open=' || sqlerrm || ' '; end;
  perform public.cf_dispatch_lot(lot, 'Test Exporter PLC');
  begin perform public.cf_record_lot_sale(lot, 0, 1000); r := r || 'zero=allowed '; exception when others then r := r || 'zero=' || sqlerrm || ' '; end;
  perform public.cf_record_lot_sale(lot, 400, cost + 5000);
  select * into v from public.cf_lot_totals where lot_id = lot;
  r := r || 'sold=' || (v.sold_kg = 400) || ' price_ok=' || (v.sold_price_per_kg = round((cost + 5000) / 400, 2)) || ' margin_ok=' || (v.margin = 5000) || ' ';
  perform public.cf_record_lot_sale(lot, 410, cost + 5100);
  select * into v from public.cf_lot_totals where lot_id = lot;
  r := r || 'again=' || (v.sold_kg = 410 and v.margin = 5100) || ' ';
  begin
    update public.cf_lots set sold_kg = 1, sold_amount = 1 where id = lot;
    r := r || 'direct=allowed ';
  exception when insufficient_privilege then r := r || 'direct=denied ';
  end;
  begin perform public.cf_record_lot_sale(gen_random_uuid(), 1, 1); r := r || 'other=allowed '; exception when others then r := r || 'other=' || sqlerrm || ' '; end;
  reset role;
  update public.profiles set role = 'staff' where user_id = uo;
  set local role authenticated;
  begin perform public.cf_record_lot_sale(lot, 1, 1); r := r || 'clerk=allowed '; exception when others then r := r || 'clerk=' || sqlerrm || ' '; end;
  reset role;
  r := r || 'anon=' || has_function_privilege('anon', 'public.cf_record_lot_sale(uuid,numeric,numeric)', 'execute');
  raise exception 'RESULTS: %', r;
end $t$;
