-- Test for 20261224190000_cf_season_bonus.sql (run after it). Always rolls back; prints RESULTS: ...
do $test$
declare
  ta uuid := gen_random_uuid(); tb uuid := gen_random_uuid(); uo uuid := gen_random_uuid(); us uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  f1 uuid; f2 uuid; f3 uuid; g uuid; l uuid; s1 uuid; s2 uuid; s3 uuid; b uuid; d date := (now() at time zone 'Africa/Addis_Ababa')::date; x record; n int; v text; res text := '';
begin
  insert into public.tenants(id, name, vertical) values (ta, 'Coffee A', 'coffee'), (tb, 'Coffee B', 'coffee');
  insert into auth.users(id, aud, role, email) values (uo, 'authenticated', 'authenticated', 'bo-o@test.invalid'), (us, 'authenticated', 'authenticated', 'bo-s@test.invalid'), (ub, 'authenticated', 'authenticated', 'bo-b@test.invalid');
  insert into public.profiles(user_id, tenant_id, full_name, role) values (uo, ta, 'Owner', 'owner'), (us, ta, 'Clerk', 'staff'), (ub, tb, 'B owner', 'owner');
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 1, 'Abdi', 'Wonsho') returning id into f1;
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 2, 'Biftu', 'Wonsho') returning id into f2;
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 3, 'Caalaa', 'Wonsho') returning id into f3;
  insert into public.cf_grades(tenant_id, code, name, default_price) values (ta, 'RED', 'Red', 100) returning id into g;
  insert into public.cf_lots(tenant_id, grade_id, lot_no, code, opened_on) values (ta, g, 1, 'L-01', d - 100) returning id into l;
  insert into public.cf_purchases(tenant_id, farmer_id, grade_id, lot_id, kg, price_per_kg, purchased_on, created_by) values
    (ta, f1, g, l, 100.5, 10, d - 90, uo), (ta, f1, g, l, 50, 10, d - 10, uo), (ta, f2, g, l, 40, 10, d - 80, uo), (ta, f3, g, l, 70, 10, d - 80, uo);
  update public.cf_farmers set active = false where id = f3;
  insert into public.cf_seasons(tenant_id, name, starts_on, ends_on, bonus_per_kg, opens_on) values (ta, 'Last', d - 100, d - 30, 2.5, d - 20) returning id into s1;
  insert into public.cf_seasons(tenant_id, name, starts_on, ends_on, bonus_per_kg, opens_on) values (ta, 'Now', d - 20, d, 1, d + 30) returning id into s2;
  insert into public.cf_seasons(tenant_id, name, starts_on, ends_on, bonus_per_kg, opens_on) values (ta, 'None', d - 300, d - 200, 0, d - 150) returning id into s3;

  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select trim_scale(due)::text || '/' || trim_scale(bonus) into v from public.cf_farmer_balances where farmer_id = f1; res := res || format('before=%s (expect 1505/0); ', v);
  begin perform public.cf_credit_bonus(s1); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('clerk=%s (expect not_allowed); ', v);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  begin perform public.cf_record_advance(f2, 'payment', 500, 'cash', null, null, gen_random_uuid()); v := 'paid'; exception when others then v := sqlerrm; end; res := res || format('bonus paid before=%s (expect overpayment); ', v);
  begin perform public.cf_credit_bonus(s2); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('a season that runs=%s (expect season_running); ', v);
  begin perform public.cf_credit_bonus(s3); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('no rate=%s (expect no_bonus); ', v);
  select farmers || '/' || trim_scale(amount) into v from public.cf_credit_bonus(s1, f2); res := res || format('one farmer=%s (expect 1/100); ', v);
  select farmers || '/' || trim_scale(amount) into v from public.cf_credit_bonus(s1); res := res || format('the rest=%s (expect 1/251.25); ', v);
  select farmers || '/' || trim_scale(amount) into v from public.cf_credit_bonus(s1); res := res || format('again=%s (expect 0/0); ', v);
  select trim_scale(due)::text || '/' || trim_scale(bonus) || '/' || trim_scale(bought) into v from public.cf_farmer_balances where farmer_id = f1; res := res || format('due now=%s (expect 1756.25/251.25/1505); ', v);
  select string_agg(entry || ':' || trim_scale(credit) || ':' || trim_scale(balance), ' ' order by day, balance) into v from public.cf_farmer_statement(f2); res := res || format('statement=%s (expect purchase:400:400 bonus:100:500); ', v);
  select label || '/' || trim_scale(kg) || '/' || trim_scale(price) into v from public.cf_farmer_statement(f2) where entry = 'bonus'; res := res || format('line=%s (expect Last/40/2.5); ', v);
  perform public.cf_record_advance(f2, 'payment', 500, 'cash', null, null, gen_random_uuid());
  select trim_scale(due)::text into v from public.cf_farmer_balances where farmer_id = f2; res := res || format('paid out=%s (expect 0); ', v);
  select id into b from public.cf_bonuses where farmer_id = f1;
  begin perform public.cf_void_bonus(b, ' '); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('no reason=%s (expect reason_required); ', v);
  perform public.cf_void_bonus(b, 'wrong rate');
  begin perform public.cf_void_bonus(b, 'wrong rate'); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('twice=%s (expect already_voided); ', v);
  select trim_scale(due)::text into v from public.cf_farmer_balances where farmer_id = f1; res := res || format('taken back=%s (expect 1505); ', v);
  select format('%s/%s/%s', voided, trim_scale(credit), trim_scale(balance)) into v from public.cf_farmer_statement(f1) where entry = 'bonus'; res := res || format('its line=%s (expect t/251.25/1505); ', v);
  select farmers || '/' || trim_scale(amount) into v from public.cf_credit_bonus(s1); res := res || format('once more after that=%s (expect 1/251.25); ', v);
  begin insert into public.cf_bonuses(season_id, farmer_id, kg, rate, amount, credited_on, created_by) values (s1, f3, 1, 1, 1, d, uo); v := 'saved'; exception when others then v := sqlstate; end; res := res || format('past the function=%s (expect 42501); ', v);
  begin update public.cf_bonuses set amount = 9; v := 'saved'; exception when others then v := sqlstate; end; res := res || format('edit=%s (expect 42501); ', v);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cf_bonuses; res := res || format('B reads=%s (expect 0); ', n);
  begin perform public.cf_credit_bonus(s1); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('B credits=%s (expect season_not_found); ', v);
  begin perform public.cf_void_bonus(b, 'mine'); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('B voids=%s (expect bonus_not_found); ', v);
  perform set_config('role', 'anon', true); perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform 1 from public.cf_bonuses; v := 'read'; exception when others then v := sqlstate; end; res := res || format('the public reads=%s (expect 42501); ', v);
  begin perform 1 from public.cf_farmer_balances; v := 'read'; exception when others then v := sqlstate; end; res := res || format('the public reads balances=%s (expect 42501); ', v);
  begin perform public.cf_credit_bonus(s1); v := 'saved'; exception when others then v := sqlstate; end; res := res || format('the public credits=%s (expect 42501)', v);
  perform set_config('role', 'postgres', true);
  raise exception 'RESULTS: %', res;
end $test$;
