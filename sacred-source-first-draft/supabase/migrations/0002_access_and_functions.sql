-- Access rules and the functions the public site and console call.
-- The public (anon role) never reads tables directly: only through the security-definer
-- functions below, which return just the fields a QR page may show.

create or replace function staff_role_of(uid uuid) returns staff_role language sql stable security definer as $$
  select role from app_user where id = uid and active
$$;
create or replace function is_staff() returns boolean language sql stable as $$
  select staff_role_of(auth.uid()) is not null
$$;
create or replace function is_reviewer() returns boolean language sql stable as $$
  select staff_role_of(auth.uid()) in ('reviewer','admin')
$$;

do $$
declare t text;
begin
  foreach t in array array['app_user','organization','personal_contact','plan','customer_account','window_change','plan_change',
    'source','existing_certification','vendor_supply','test_kit','kit_lot','test_request','inspection','sample','test_result',
    'evidence','verification','consent','remediation_plan','report','scan_event','contamination_case','authority_referral','audit_event'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy staff_read on %I for select to authenticated using (is_staff())', t);
  end loop;
end $$;

-- Inspectors write their own evidence
create policy insp_insert on inspection for insert to authenticated with check (inspector_id = auth.uid() and is_staff());
create policy insp_insert on sample for insert to authenticated
  with check (exists (select 1 from inspection i where i.id = inspection_id and i.inspector_id = auth.uid()));
create policy insp_insert on test_result for insert to authenticated
  with check (exists (select 1 from sample s join inspection i on i.id = s.inspection_id where s.id = sample_id and i.inspector_id = auth.uid()));
create policy insp_insert on evidence for insert to authenticated
  with check (exists (select 1 from inspection i where i.id = inspection_id and i.inspector_id = auth.uid()));
create policy insp_update on evidence for update to authenticated
  using (exists (select 1 from inspection i where i.id = inspection_id and i.inspector_id = auth.uid()));
create policy insp_insert on consent for insert to authenticated with check (is_staff());
create policy insp_insert on source for insert to authenticated with check (is_staff());

-- Reviewers and admins manage customers, schedules, kits and follow-up
do $$
declare t text;
begin
  foreach t in array array['organization','personal_contact','customer_account','window_change','plan_change','source',
    'existing_certification','vendor_supply','test_kit','kit_lot','test_request','consent','remediation_plan','report',
    'contamination_case','authority_referral','plan'] loop
    execute format('create policy reviewer_write on %I for all to authenticated using (is_reviewer()) with check (is_reviewer())', t);
  end loop;
end $$;
-- lab results entered by reviewers
create policy reviewer_insert on test_result for insert to authenticated with check (is_reviewer());

revoke insert, update, delete on audit_event from anon, authenticated;

-- ---------------------------------------------------------------- review (the only way a verification is created)
create or replace function review_inspection(p_inspection uuid, p_approve boolean, p_reason text default null)
returns verification language plpgsql security definer as $$
declare
  insp inspection; acct customer_account; pl plan; ids uuid[]; all_pass boolean; v verification; next_ver int; tested date;
begin
  if not is_reviewer() then raise exception 'Only reviewers can review'; end if;
  select * into insp from inspection where id = p_inspection;
  if insp.id is null then raise exception 'Inspection not found'; end if;
  if insp.inspector_id = auth.uid() then raise exception 'A reviewer cannot approve their own inspection'; end if;
  if exists (select 1 from evidence e where e.inspection_id = insp.id and e.storage_path is null) then
    raise exception 'Evidence incomplete: photos still uploading';
  end if;

  select array_agg(r.id), bool_and(r.passed), max(r.measured_at)::date into ids, all_pass, tested
    from test_result r join sample s on s.id = r.sample_id where s.inspection_id = insp.id;
  if ids is null then raise exception 'Inspection has no results'; end if;

  select ca.* into acct from customer_account ca join source so on so.org_id = ca.org_id where so.id = insp.source_id;
  select * into pl from plan where id = acct.plan_id;
  select coalesce(max(version), 0) + 1 into next_ver from verification where source_id = insp.source_id;

  insert into verification(source_id, version, status, plan_level, validity_days, basis, valid_from, valid_until, reason, reviewed_by)
  values (insp.source_id, next_ver,
          case when p_approve and all_pass then 'verified' else 'failed' end::verification_status,
          pl.level, acct.validity_days, ids, tested, tested + acct.validity_days, p_reason, auth.uid())
  returning * into v;

  update test_request set status = 'done' where id = insp.test_request_id;
  return v;
end $$;

create or replace view review_queue with (security_invoker = true) as
  select i.id, i.source_id, so.name as source_name, so.kind, i.inspector_id, u.display_name as inspector, i.started_at, i.received_at,
         i.lat, i.lng, i.gps_accuracy_m,
         (select count(*) from evidence e where e.inspection_id = i.id and e.storage_path is null) as photos_pending,
         (select bool_and(r.passed) from test_result r join sample s on s.id = r.sample_id where s.inspection_id = i.id) as all_passed
  from inspection i
  join source so on so.id = i.source_id
  join app_user u on u.id = i.inspector_id
  where not exists (select 1 from verification v where i.id = any(
          select s.inspection_id from sample s join test_result r on r.sample_id = s.id where r.id = any(v.basis)));

-- ---------------------------------------------------------------- public page data
-- Returns raw facts; the web app turns them into the page with @sacred/core.
create or replace function get_public_page(p_slug text) returns jsonb language plpgsql stable security definer as $$
declare so source; org organization; acct customer_account; pl plan; out jsonb; con consent;
begin
  select * into so from source where public_slug = p_slug and active;
  if so.id is null then return null; end if;
  select * into org from organization where id = so.org_id;
  select * into acct from customer_account where org_id = org.id;
  select * into pl from plan where id = acct.plan_id;
  select * into con from consent where source_id = so.id and withdrawn_at is null order by given_at desc limit 1;

  out := jsonb_build_object(
    'slug', so.public_slug,
    'name', so.name, 'orgName', org.name, 'businessType', org.business_type, 'kind', so.kind,
    'marketName', so.market_name, 'stallNumber', so.stall_number, 'products', so.products,
    'area', jsonb_build_object('tambon', so.tambon, 'amphoe', so.amphoe, 'province', so.province),
    'photoPath', so.photo_path, 'listed', so.listed,
    'validityDays', acct.validity_days,
    'plan', jsonb_build_object('level', pl.level, 'name', pl.name, 'kitCodes', to_jsonb(pl.kit_codes)),
    -- the whole active catalog, flagged, so the page can say what this level does NOT test
    'kits', (select coalesce(jsonb_agg(jsonb_build_object('code', k.code, 'name', k.name, 'screensFor', k.screens_for, 'matrix', k.matrix,
                     'isFungicide', k.is_fungicide,
                     'inPlan', (k.code = any(pl.kit_codes) or (acct.wants_water_test and k.matrix = 'water') or (acct.wants_soil_test and k.matrix = 'soil')))), '[]')
             from test_kit k where k.active),
    'certification', (select jsonb_build_object('scheme', c.scheme, 'body', c.certifying_body, 'lastAuditOn', c.last_audit_on,
                       'validUntil', c.valid_until, 'checkedAt', c.checked_at)
                      from existing_certification c where c.org_id = org.id order by c.created_at desc limit 1),
    'latest', (select jsonb_build_object('status', v.status, 'validUntil', v.valid_until, 'validFrom', v.valid_from, 'tier', v.tier)
               from verification v where v.source_id = so.id order by v.version desc limit 1),
    -- every result that sits in a verified judgement, newest first; the app keeps the latest per kit
    'results', (select coalesce(jsonb_agg(x order by x->>'measuredAt' desc), '[]') from (
                  select jsonb_build_object('kitCode', k.code, 'reading', r.reading, 'unit', r.unit, 'passed', r.passed,
                    'limitApplied', r.limit_applied, 'measuredAt', r.measured_at, 'evidenceClass', r.evidence_class,
                    'sampleDescription', s.description, 'inspectorCode', u.inspector_code, 'matrix', s.matrix) as x
                  from verification v
                  join test_result r on r.id = any(v.basis)
                  join sample s on s.id = r.sample_id
                  join inspection i on i.id = s.inspection_id
                  join test_kit k on k.id = r.kit_id
                  left join app_user u on u.id = i.inspector_id
                  where v.source_id = so.id and v.status = 'verified') q),
    'waterConsent', case when con.id is null then null else jsonb_build_object('precision', con.precision, 'showOwnerName', con.show_owner_name) end,
    -- water results incl. failures, only for samples taken while consent was active
    'waterResults', (select coalesce(jsonb_agg(jsonb_build_object('kitCode', k.code, 'reading', r.reading, 'unit', r.unit, 'passed', r.passed,
                       'limitApplied', r.limit_applied, 'measuredAt', r.measured_at, 'evidenceClass', r.evidence_class) order by r.measured_at desc), '[]')
                     from test_result r join sample s on s.id = r.sample_id join inspection i on i.id = s.inspection_id
                     join test_kit k on k.id = r.kit_id
                     where i.source_id = so.id and s.matrix = 'water'
                       and exists (select 1 from consent c where c.source_id = so.id and c.given_at <= s.collected_at
                                   and (c.withdrawn_at is null or c.withdrawn_at > s.collected_at))
                       and exists (select 1 from verification v where v.source_id = so.id and r.id = any(v.basis)))
  );
  return out;
end $$;

create or replace function search_public_sites(p_query text) returns table(slug text, name jsonb, business_type business_type, market_name text, amphoe text)
language sql stable security definer as $$
  select so.public_slug, so.name, o.business_type, so.market_name, so.amphoe
  from source so join organization o on o.id = so.org_id
  where so.active and so.listed
    and (p_query is null or p_query = '' or so.name::text ilike '%' || p_query || '%' or o.name::text ilike '%' || p_query || '%'
         or so.market_name ilike '%' || p_query || '%' or so.amphoe ilike '%' || p_query || '%')
  order by so.created_at desc limit 50
$$;

create or replace function public_signup(p jsonb) returns text language plpgsql security definer as $$
declare o_id uuid; a_id uuid; s_id uuid; pl_id uuid; slug text; btype business_type;
begin
  btype := (p->>'businessType')::business_type;
  select id into pl_id from plan where level = coalesce((p->>'level')::int, 1) and active;
  if pl_id is null then raise exception 'Unknown testing level'; end if;
  insert into organization(name, business_type, province, amphoe, tambon)
    values (jsonb_build_object('th', p->>'name', 'en', p->>'name'), btype, p->>'province', p->>'amphoe', p->>'tambon')
    returning id into o_id;
  insert into personal_contact(org_id, contact_name, phone, line_id, email)
    values (o_id, p->>'contactName', p->>'phone', p->>'lineId', p->>'email');
  insert into customer_account(org_id, plan_id, wants_water_test, wants_soil_test)
    values (o_id, pl_id, coalesce((p->>'wantsWater')::boolean, false), coalesce((p->>'wantsSoil')::boolean, false))
    returning id into a_id;
  insert into source(org_id, kind, name, market_name, stall_number, province, amphoe, tambon, listed)
    values (o_id,
            case btype when 'farm' then 'farm_plot' when 'household' then 'well' when 'market_vendor' then 'stall'
                       when 'food_stall' then 'stall' when 'restaurant' then 'kitchen' else 'stall' end::source_kind,
            jsonb_build_object('th', p->>'name', 'en', p->>'name'), p->>'marketName', p->>'stallNumber',
            p->>'province', p->>'amphoe', p->>'tambon', btype <> 'household')
    returning id, public_slug into s_id, slug;
  insert into test_request(customer_id, source_id, origin) values (a_id, s_id, 'sign_up');
  return slug;
end $$;

create or replace function public_report(p_slug text, p_path report_path, p_description text, p_contact text)
returns void language plpgsql security definer as $$
begin
  if length(coalesce(p_description, '')) < 5 then raise exception 'Please describe the problem'; end if;
  insert into report(source_id, path, description, contact, priority)
  values ((select id from source where public_slug = p_slug), p_path, left(p_description, 4000), left(p_contact, 200),
          case when p_path = 'illness_or_product' then 2 else 0 end);
end $$;

create or replace function log_scan(p_slug text, p_area text, p_ua text) returns void language sql security definer as $$
  insert into scan_event(source_id, approx_area, user_agent)
  select id, left(p_area, 100), left(p_ua, 300) from source where public_slug = p_slug;
$$;

grant execute on function get_public_page(text), search_public_sites(text), public_signup(jsonb),
  public_report(text, report_path, text, text), log_scan(text, text, text) to anon, authenticated;
grant execute on function review_inspection(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('evidence', 'evidence', false), ('site-photos', 'site-photos', true)
  on conflict (id) do nothing;
create policy evidence_upload on storage.objects for insert to authenticated with check (bucket_id = 'evidence' and is_staff());
create policy evidence_read on storage.objects for select to authenticated using (bucket_id = 'evidence' and is_staff());
create policy photos_upload on storage.objects for insert to authenticated with check (bucket_id = 'site-photos' and is_staff());
