-- Test for 20261224183000_cf_farmer_plots.sql (run after it). Always rolls back; prints RESULTS: ...
do $test$
declare
  ta uuid := gen_random_uuid(); tb uuid := gen_random_uuid(); uo uuid := gen_random_uuid(); us uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  f uuid; c uuid := gen_random_uuid(); a uuid; b uuid; n int; v text; res text := '';
begin
  insert into public.tenants(id, name, vertical) values (ta, 'Coffee A', 'coffee'), (tb, 'Coffee B', 'coffee');
  insert into auth.users(id, aud, role, email) values (uo, 'authenticated', 'authenticated', 'pl-o@test.invalid'), (us, 'authenticated', 'authenticated', 'pl-s@test.invalid'), (ub, 'authenticated', 'authenticated', 'pl-b@test.invalid');
  insert into public.profiles(user_id, tenant_id, full_name, role) values (uo, ta, 'Owner', 'owner'), (us, ta, 'Clerk', 'staff'), (ub, tb, 'B owner', 'owner');
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 1, 'Abdi Kedir', 'Wonsho') returning id into f;
  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  a := public.cf_add_plot(f, 7.1234567, 38.7654321, 0.75, ' by the river ', 12, c);
  b := public.cf_add_plot(f, 8, 39, 1, null, null, c);
  select format('%s/%s/%s/%s/%s', lat, lng, trim_scale(hectares), name, accuracy_m) into v from public.cf_farmer_plots where id = a;
  res := res || format('sent twice=%s (expect t); clerk adds=%s (expect 7.123457/38.765432/0.75/by the river/12); ', a = b, v);
  begin perform public.cf_add_plot(f, 38.7, 7.1, null, null, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('the wrong way round=%s (expect bad_place); ', v);
  begin perform public.cf_add_plot(f, null, 38, null, null, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('no place=%s (expect bad_place); ', v);
  begin perform public.cf_add_plot(f, 7, 38, 0, null, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('no size=%s (expect bad_size); ', v);
  begin perform public.cf_remove_plot(a); v := 'removed'; exception when others then v := sqlerrm; end; res := res || format('clerk takes out=%s (expect not_allowed); ', v);
  for n in 2..20 loop perform public.cf_add_plot(f, 7 + n / 100.0, 38, null, null, null, gen_random_uuid()); end loop;
  begin perform public.cf_add_plot(f, 7, 38, null, null, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('number 21=%s (expect too_many_plots); ', v);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  perform public.cf_remove_plot(a); perform public.cf_remove_plot(a);
  select count(*) || '/' || count(*) filter (where removed_at is null) into v from public.cf_farmer_plots; res := res || format('kept and out=%s (expect 20/19); ', v);
  begin update public.cf_farmer_plots set lat = 5; v := 'saved'; exception when others then v := sqlstate; end; res := res || format('edit=%s (expect 42501); ', v);
  begin delete from public.cf_farmer_plots; v := 'saved'; exception when others then v := sqlstate; end; res := res || format('delete=%s (expect 42501); ', v);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cf_farmer_plots; res := res || format('B reads=%s (expect 0); ', n);
  begin perform public.cf_add_plot(f, 7, 38, null, null, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('B adds=%s (expect farmer_not_found); ', v);
  begin perform public.cf_remove_plot(b); v := 'removed'; exception when others then v := sqlerrm; end; res := res || format('B takes out=%s (expect plot_not_found); ', v);
  perform set_config('role', 'anon', true); perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform 1 from public.cf_farmer_plots; v := 'read'; exception when others then v := sqlstate; end; res := res || format('the public reads=%s (expect 42501); ', v);
  begin perform public.cf_add_plot(f, 7, 38, null, null, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlstate; end; res := res || format('the public adds=%s (expect 42501)', v);
  perform set_config('role', 'postgres', true);
  raise exception 'RESULTS: %', res;
end $test$;
