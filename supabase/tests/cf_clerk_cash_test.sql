-- Test for 20261222230000_cf_clerk_cash.sql (run after it). Always rolls back; prints RESULTS: ...
do $test$
declare
  ta uuid := gen_random_uuid(); tb uuid := gen_random_uuid();
  uo uuid := gen_random_uuid(); us uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  f uuid; c1 uuid := gen_random_uuid(); a uuid; b uuid; m uuid; n int; v text; res text := '';
begin
  insert into public.tenants(id, name, vertical) values (ta, 'Coffee A', 'coffee'), (tb, 'Coffee B', 'coffee');
  if to_regclass('auth.users') is not null then
    insert into auth.users(id, aud, role, email) values (uo, 'authenticated', 'authenticated', 'cfc-o@test.invalid'),
      (us, 'authenticated', 'authenticated', 'cfc-s@test.invalid'), (u2, 'authenticated', 'authenticated', 'cfc-2@test.invalid'), (ub, 'authenticated', 'authenticated', 'cfc-b@test.invalid');
  end if;
  insert into public.profiles(user_id, tenant_id, full_name, role) values (uo, ta, 'Owner', 'owner'), (us, ta, 'Clerk', 'staff'), (u2, ta, 'Other clerk', 'staff'), (ub, tb, 'B owner', 'owner');
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 1, 'Abdi Kedir', 'Wonsho') returning id into f;
  -- Paid long before any cash was handed over: not counted.
  insert into public.cf_advances(tenant_id, farmer_id, kind, amount, method, paid_on, created_by, created_at)
  values (ta, f, 'advance', 9999, 'cash', current_date - 5, us, now() - interval '5 days');

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  a := public.cf_record_cash(us, 'given', 50000, ' morning ', c1);
  b := public.cf_record_cash(us, 'given', 50000, null, c1);
  res := res || format('resend same=%s (expect t); ', a = b);
  perform public.cf_record_cash(u2, 'given', 1000, null, gen_random_uuid());
  begin perform public.cf_record_cash(us, 'given', 0, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end;
  res := res || format('zero=%s (expect bad_amount); ', v);
  begin perform public.cf_record_cash(us, 'lost', 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end;
  res := res || format('kind=%s (expect bad_kind); ', v);
  begin perform public.cf_record_cash(ub, 'given', 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end;
  res := res || format('person of B=%s (expect person_not_found); ', v);
  begin insert into public.cf_cash_moves(user_id, kind, amount, client_ref, created_by) values (us, 'given', 5, gen_random_uuid(), uo); v := 'saved'; exception when others then v := 'denied'; end;
  res := res || format('direct insert=%s (expect denied); ', v);
  begin update public.cf_cash_moves set amount = 1; v := 'saved'; exception when others then v := 'denied'; end;
  res := res || format('direct update=%s (expect denied); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  perform public.cf_record_advance(f, 'advance', 12000, 'cash', null, null, gen_random_uuid());
  perform public.cf_record_advance(f, 'advance', 700, 'telebirr', null, null, gen_random_uuid());
  m := public.cf_record_advance(f, 'advance', 3000, 'cash', null, null, gen_random_uuid());
  begin perform public.cf_record_cash(us, 'given', 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end;
  res := res || format('clerk records=%s (expect not_allowed); ', v);
  begin perform public.cf_void_cash(a, 'mine'); v := 'voided'; exception when others then v := sqlerrm; end;
  res := res || format('clerk voids=%s (expect not_allowed); ', v);
  select count(*) into n from public.cf_cash_moves;
  select string_agg(full_name || ' ' || given || ' ' || paid || ' ' || held, ',') into v from public.cf_cash_held();
  res := res || format('clerk sees moves=%s held=%s (expect 1, Clerk 50000.00 15000.00 35000.00); ', n, v);

  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  perform public.cf_void_advance(m, 'wrong farmer');
  perform public.cf_record_cash(us, 'returned', 38000, null, gen_random_uuid());
  select string_agg(full_name || ' ' || held, ',') into v from public.cf_cash_held();
  res := res || format('held after void and return=%s (expect Clerk 0.00,Other clerk 1000.00); ', v);
  perform public.cf_void_cash(a, 'typed twice');
  begin perform public.cf_void_cash(a, 'again'); v := 'voided'; exception when others then v := sqlerrm; end;
  res := res || format('void twice=%s (expect already_voided); ', v);
  begin perform public.cf_void_cash(a, ' '); v := 'voided'; exception when others then v := sqlerrm; end;
  res := res || format('no reason=%s (expect reason_required); ', v);
  select held::text into v from public.cf_cash_held() where user_id = us;
  res := res || format('held after voiding the handover=%s (expect -50000.00: payments still count from the voided first handover); ', v);
  perform set_config('role', current_user, true); reset role;
  update public.profiles set active = false where user_id = u2;
  perform set_config('role', 'authenticated', true);
  begin perform public.cf_record_cash(u2, 'given', 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end;
  res := res || format('given to someone switched off=%s (expect person_not_found); ', v);
  perform public.cf_record_cash(u2, 'returned', 1000, null, gen_random_uuid());
  select held::text into v from public.cf_cash_held() where user_id = u2;
  res := res || format('switched off brings back, held=%s (expect 0.00); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cf_cash_moves;
  begin perform public.cf_void_cash(a, 'steal'); v := 'voided'; exception when others then v := sqlerrm; end;
  res := res || format('B sees=%s void=%s held rows=%s (expect 0 cash_not_found 0); ', n, v, (select count(*) from public.cf_cash_held()));
  res := res || format('anon=%s/%s (expect f/f)', has_function_privilege('anon', 'public.cf_cash_held()', 'execute'), has_table_privilege('anon', 'public.cf_cash_moves', 'select'));
  raise exception 'RESULTS: %', res;
end $test$;
