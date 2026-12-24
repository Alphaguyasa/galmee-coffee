-- Test for 20261224180000_cf_lot_counts.sql (run after it). Always rolls back; prints RESULTS: ...
do $test$
declare
  ta uuid := gen_random_uuid(); tb uuid := gen_random_uuid(); uo uuid := gen_random_uuid(); us uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  f uuid; g uuid; p uuid; l uuid; c uuid := gen_random_uuid(); a uuid; b uuid; n int; v text; res text := '';
begin
  insert into public.tenants(id, name, vertical) values (ta, 'Coffee A', 'coffee'), (tb, 'Coffee B', 'coffee');
  insert into auth.users(id, aud, role, email) values (uo, 'authenticated', 'authenticated', 'lc-o@test.invalid'), (us, 'authenticated', 'authenticated', 'lc-s@test.invalid'), (ub, 'authenticated', 'authenticated', 'lc-b@test.invalid');
  insert into public.profiles(user_id, tenant_id, full_name, role) values (uo, ta, 'Owner', 'owner'), (us, ta, 'Clerk', 'staff'), (ub, tb, 'B owner', 'owner');
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 1, 'Abdi Kedir', 'Wonsho') returning id into f;
  insert into public.cf_grades(tenant_id, code, name, default_price) values (ta, 'RED', 'Red', 100) returning id into g;
  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  p := public.cf_record_purchase(f, g, 60, 100, null, null, gen_random_uuid());
  perform public.cf_record_purchase(f, g, 40.5, 100, null, null, gen_random_uuid());
  select lot_id into l from public.cf_purchases where id = p;

  a := public.cf_count_lot(l, 98.25, '  dried  ', c);
  b := public.cf_count_lot(l, 1, null, c);
  select format('%s/%s/%s/%s', trim_scale(kg), trim_scale(book_kg), note, counted_by_name) into v from public.cf_lot_counts where id = a;
  res := res || format('sent twice=%s (expect t); clerk weighs=%s (expect 98.25/100.5/dried/Clerk); ', a = b, v);
  perform public.cf_record_purchase(f, g, 10, 100, null, null, gen_random_uuid());
  select trim_scale(book_kg)::text into v from public.cf_lot_counts where id = a;
  res := res || format('the book then stays=%s (expect 100.5); ', v);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  perform public.cf_void_purchase(p, 'wrong farmer');
  b := public.cf_count_lot(l, 0, null, gen_random_uuid());
  select trim_scale(book_kg)::text into v from public.cf_lot_counts where id = b;
  res := res || format('without the cancelled one=%s (expect 50.5); ', v);
  begin perform public.cf_count_lot(l, -1, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('below zero=%s (expect bad_kg); ', v);
  begin perform public.cf_count_lot(l, 5, null, null); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('no reference=%s (expect bad_ref); ', v);
  begin insert into public.cf_lot_counts(lot_id, kg, book_kg, client_ref, counted_by) values (l, 1, 1, gen_random_uuid(), uo); v := 'saved'; exception when others then v := sqlstate; end; res := res || format('past the function=%s (expect 42501); ', v);
  begin update public.cf_lot_counts set kg = 1; v := 'saved'; exception when others then v := sqlstate; end; res := res || format('edit=%s (expect 42501); ', v);
  begin delete from public.cf_lot_counts; v := 'saved'; exception when others then v := sqlstate; end; res := res || format('delete=%s (expect 42501); ', v);
  perform public.cf_close_lot(l); perform public.cf_dispatch_lot(l, 'Exporter');
  begin perform public.cf_count_lot(l, 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('after it left=%s (expect lot_dispatched); ', v);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cf_lot_counts; res := res || format('B reads=%s (expect 0); ', n);
  begin perform public.cf_count_lot(l, 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlerrm; end; res := res || format('B weighs=%s (expect lot_not_found); ', v);
  perform set_config('role', 'anon', true); perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform 1 from public.cf_lot_counts; v := 'read'; exception when others then v := sqlstate; end; res := res || format('the public reads=%s (expect 42501); ', v);
  begin perform public.cf_count_lot(l, 5, null, gen_random_uuid()); v := 'saved'; exception when others then v := sqlstate; end; res := res || format('the public weighs=%s (expect 42501); ', v);
  perform set_config('role', 'postgres', true);
  raise exception 'RESULTS: %', res;
end $test$;
