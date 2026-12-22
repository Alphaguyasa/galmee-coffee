-- Test for 20261220110000_cf_farmer_cards.sql (run after it). Always rolls back; prints RESULTS: ...
do $test$
declare
  ta uuid := gen_random_uuid(); tb uuid := gen_random_uuid();
  uo uuid := gen_random_uuid(); us uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  f1 uuid; f2 uuid; f3 uuid; fb uuid; r jsonb; c1 text; c1b text; n int; v text; res text := '';
begin
  insert into public.tenants(id, name, vertical) values (ta, 'Coffee A', 'coffee'), (tb, 'Coffee B', 'coffee');
  if to_regclass('auth.users') is not null then  -- live: profiles point at real sign-in users
    insert into auth.users(id, aud, role, email) values (uo, 'authenticated', 'authenticated', 'cfc-o@test.invalid'),
      (us, 'authenticated', 'authenticated', 'cfc-s@test.invalid'), (ub, 'authenticated', 'authenticated', 'cfc-b@test.invalid');
  end if;
  insert into public.profiles(user_id, tenant_id, full_name, role) values (uo, ta, 'Owner', 'owner'), (us, ta, 'Clerk', 'staff'), (ub, tb, 'B owner', 'owner');
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 42, 'Abdi Kedir', 'Wonsho') returning id into f1;
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 43, 'Abdi Kadir', 'Wonsho') returning id into f2;
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (ta, 44, 'Chaltu Bekele', 'Dale') returning id into f3;
  insert into public.cf_farmers(tenant_id, farmer_no, name, kebele) values (tb, 1, 'B farmer', 'Aleta') returning id into fb;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  r := public.cf_issue_card(f1); c1 := r->>'code';
  res := res || format('clerk first issue no=%s code ok=%s (expect 42 code ok=t); ', r->>'farmer_no', c1 ~ '^[0-9a-f]{24}$');
  begin perform public.cf_issue_card(f1); v := 'reissued'; exception when others then v := sqlerrm; end;
  res := res || format('clerk reissue=%s (expect not_allowed); ', v);
  r := public.cf_issue_card(f2);
  r := public.cf_lookup_card(c1);
  res := res || format('lookup=%s/%s (expect Abdi Kedir/42); ', r->>'name', r->>'farmer_no');
  res := res || format('lookup due=%s (expect 0); ', r->>'due');
  res := res || format('unknown code=%s (expect false); ', public.cf_lookup_card(repeat('a', 24))->>'found');
  res := res || format('bad code=%s (expect false); ', public.cf_lookup_card('x'' or 1=1')->>'found');
  begin perform public.cf_prepare_cards(null); v := 'ran'; exception when others then v := sqlerrm; end;
  res := res || format('clerk batch=%s (expect not_allowed); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  c1b := public.cf_issue_card(f1)->>'code';
  res := res || format('owner reissue new code=%s (expect t); ', c1b <> c1);
  res := res || format('old card=%s (expect false); ', public.cf_lookup_card(c1)->>'found');
  res := res || format('new card=%s (expect Abdi Kedir); ', public.cf_lookup_card(c1b)->>'name');
  select count(*) into n from public.cf_prepare_cards('Dale');
  res := res || format('batch Dale rows=%s (expect 1); ', n);
  select count(*) into n from public.cf_farmers where card_code is not null;
  res := res || format('farmers with a card=%s (expect 3); ', n);
  begin perform public.cf_issue_card(fb); v := 'issued'; exception when others then v := sqlerrm; end;
  res := res || format('other business farmer=%s (expect farmer_not_found); ', v);

  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  res := res || format('other business scans A card=%s (expect false); ', public.cf_lookup_card(c1b)->>'found');

  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated')::text, true);
  begin
    for n in 1..130 loop perform public.cf_lookup_card(c1b); end loop;
    v := 'not limited';
  exception when others then v := sqlerrm; end;
  res := res || format('130 lookups a minute=%s (expect rate_limited); ', v);
  begin perform 1 from public.cf_card_lookups; v := 'read'; exception when others then v := 'denied'; end;
  res := res || format('lookup counts table=%s (expect denied); ', v);

  perform set_config('role', 'anon', true);
  begin perform public.cf_lookup_card(c1b); v := 'ran'; exception when others then v := 'denied'; end;
  res := res || format('anon=%s (expect denied)', v);
  raise exception 'RESULTS: %', res;
end $test$;
