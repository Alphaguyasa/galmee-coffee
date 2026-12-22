-- Test for 20261222130000_cf_points_settings.sql (run after it). Always rolls back; prints RESULTS: ...
do $test$
declare
  ta uuid := gen_random_uuid(); tb uuid := gen_random_uuid();
  uo uuid := gen_random_uuid(); us uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  d date := (now() at time zone 'Africa/Addis_Ababa')::date;
  f uuid; g uuid; p1 uuid; p2 uuid; pb uuid; c1 uuid := gen_random_uuid(); a uuid; b uuid; n int; v text; res text := '';
begin
  insert into public.tenants(id, name, vertical) values (ta, 'Coffee A', 'coffee'), (tb, 'Coffee B', 'coffee');
  if to_regclass('auth.users') is not null then
    insert into auth.users(id, aud, role, email) values (uo, 'authenticated', 'authenticated', 'cfp-o@test.invalid'),
      (us, 'authenticated', 'authenticated', 'cfp-s@test.invalid'), (ub, 'authenticated', 'authenticated', 'cfp-b@test.invalid');
  end if;
  insert into public.profiles(user_id, tenant_id, full_name, role) values (uo, ta, 'Owner', 'owner'), (us, ta, 'Clerk', 'staff'), (ub, tb, 'B owner', 'owner');
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 1, 'Abdi Kedir', 'Wonsho') returning id into f;
  insert into public.cf_grades(tenant_id, code, name, default_price) values (ta, 'G1', 'Red cherry', 100) returning id into g;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  insert into public.cf_points(name) values ('B point') returning id into pb;
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  insert into public.cf_points(name) values ('Upper scale') returning id into p1;
  insert into public.cf_points(name) values ('Lower scale') returning id into p2;
  begin insert into public.cf_points(name) values ('upper SCALE'); v := 'added'; exception when unique_violation then v := 'refused'; end;
  res := res || format('same name=%s (expect refused); ', v);
  begin insert into public.cf_points(name, tenant_id) values ('Sneaky', tb); v := 'added'; exception when others then v := 'denied'; end;
  res := res || format('point for B=%s (expect denied); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  begin insert into public.cf_points(name) values ('Clerk point'); v := 'added'; exception when others then v := 'denied'; end;
  res := res || format('clerk adds point=%s (expect denied); ', v);
  select count(*) into n from public.cf_points;
  res := res || format('clerk sees points=%s (expect 2); ', n);
  a := public.cf_record_purchase_at(f, g, 10, 100, null, d, c1, p1);
  b := public.cf_record_purchase_at(f, g, 10, 100, null, d, c1, p2);
  res := res || format('resend same id=%s point kept=%s (expect t t); ', a = b, (select point_id = p1 from public.cf_purchases where id = a));
  perform public.cf_record_purchase_at(f, g, 20, 90, null, d, gen_random_uuid(), p2);
  perform public.cf_record_purchase_at(f, g, 5, 100, null, d, gen_random_uuid(), null);
  perform public.cf_record_purchase(f, g, 7, 100, null, d, gen_random_uuid());
  begin perform public.cf_record_purchase_at(f, g, 1, 1, null, d, gen_random_uuid(), pb); v := 'recorded'; exception when others then v := sqlerrm; end;
  res := res || format('point of B=%s (expect point_not_found); ', v);
  begin update public.cf_purchases set point_id = p2 where id = a; get diagnostics n = row_count; v := n::text; exception when others then v := 'denied'; end;
  res := res || format('direct change of point=%s (expect denied); ', v);
  select string_agg(coalesce(name, '-') || ':' || kg || ':' || amount, ',') into v from public.cf_period_by_point(d, d);
  res := res || format('report=%s (expect Lower scale:20.00:1800.00,Upper scale:10.00:1000.00,-:12.00:1200.00); ', v);
  begin insert into public.cf_settings(quiet_days) values (10); v := 'saved'; exception when others then v := 'denied'; end;
  res := res || format('clerk settings=%s (expect denied); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  update public.cf_points set active = false where id = p1;
  begin perform public.cf_record_purchase_at(f, g, 1, 1, null, d, gen_random_uuid(), p1); v := 'recorded'; exception when others then v := sqlerrm; end;
  res := res || format('closed point=%s (expect point_not_found); ', v);
  res := res || format('resend to closed point=%s (expect t); ', public.cf_record_purchase_at(f, g, 10, 100, null, d, c1, p1) = a);
  insert into public.cf_settings(quiet_days) values (21) on conflict (tenant_id) do update set quiet_days = excluded.quiet_days;
  select season_from_month || '/' || season_from_day || '-' || season_to_month || '/' || season_to_day || ' ' || quiet_days into v from public.cf_settings;
  res := res || format('settings=%s (expect 1/1-6/30 21); ', v);
  begin update public.cf_settings set season_from_month = 8; v := 'saved'; exception when check_violation then v := 'refused'; end;
  res := res || format('season backwards=%s (expect refused); ', v);
  begin update public.cf_settings set tenant_id = tb; v := 'moved'; exception when others then v := 'denied'; end;
  res := res || format('settings to B=%s (expect denied); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cf_points; v := n::text;
  select count(*) into n from public.cf_settings; v := v || '/' || n;
  select count(*) into n from public.cf_period_by_point(d, d); v := v || '/' || n;
  res := res || format('B sees points/settings/report=%s (expect 1/0/0); ', v);
  res := res || format('season delete/truncate rights=%s%s (expect ff); ', has_table_privilege('authenticated', 'public.cf_seasons', 'delete'), has_table_privilege('authenticated', 'public.cf_seasons', 'truncate'));
  perform set_config('role', 'anon', true);
  begin perform 1 from public.cf_points; v := 'read'; exception when others then v := 'denied'; end;
  begin perform public.cf_period_by_point(d, d); v := v || ' ran'; exception when others then v := v || ' denied'; end;
  res := res || format('anon=%s (expect denied denied)', v);
  raise exception 'RESULTS: %', res;
end $test$;
