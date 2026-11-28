-- Sacred Source: first draft schema
-- Evidence (inspection, sample, test_result, evidence) is insert-only.
-- Judgements (verification) are versioned: a new row per change, never an update.
-- Every write is mirrored into a hash-chained audit_event log.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------- enums
create type business_type as enum ('farm','market_vendor','food_stall','restaurant','household','other_business');
create type source_kind   as enum ('farm_plot','stall','kitchen','well','spring','tap','water_filter','tank');
create type staff_role    as enum ('inspector','reviewer','admin');
create type verification_status as enum ('unverified','pending_review','verified','failed','expired','under_review','revoked');
create type evidence_class as enum ('field_screen','lab_confirmed');
create type location_precision as enum ('exact','grid_1km','tambon');
create type report_path as enum ('status_wrong','copied_code','illness_or_product');
create type request_origin as enum ('sign_up','routine','re_test_after_fail','changed_operation','case_follow_up');

-- ---------------------------------------------------------------- people and customers
create table app_user (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  inspector_code text unique,              -- shown on QR pages instead of a name
  role staff_role not null,
  active boolean not null default true,
  public_key text                          -- Ed25519 device key (signing: TODO in field app)
);

create table organization (
  id uuid primary key default gen_random_uuid(),
  name jsonb not null check (name ? 'th' or name ? 'en'),   -- {"th": "...", "en": "..."}
  business_type business_type not null,
  province text, amphoe text, tambon text,
  created_at timestamptz not null default now()
);

-- Personal data kept apart so it can be erased (PDPA) without touching evidence or audit chain.
create table personal_contact (
  org_id uuid primary key references organization(id) on delete cascade,
  contact_name text, phone text, line_id text, email text
);

create table plan (
  id uuid primary key default gen_random_uuid(),
  level int not null unique check (level between 1 and 9),
  name jsonb not null,
  price_thb jsonb not null,               -- {"market_vendor": 99, "farm": 299}
  kit_codes text[] not null,              -- first code runs every visit, the rest rotate
  active boolean not null default true
);

create table customer_account (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references organization(id),
  plan_id uuid not null references plan(id),
  validity_days int not null default 30 check (validity_days in (30,60)),
  billing_status text not null default 'active' check (billing_status in ('active','lapsed','cancelled')),
  wants_water_test boolean not null default false,
  wants_soil_test boolean not null default false,
  signed_up_at timestamptz not null default now()
);

-- 60 days only for operational reasons (confirmed 28 Nov)
create table window_change (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customer_account(id),
  old_days int not null, new_days int not null,
  reason text not null check (reason in ('remote_site','seasonal_harvest','lab_turnaround','back_to_standard')),
  changed_by uuid references app_user(id),
  changed_at timestamptz not null default now()
);

create table plan_change (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customer_account(id),
  old_plan uuid references plan(id), new_plan uuid not null references plan(id),
  changed_by uuid references app_user(id),
  changed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- sources
create table source (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organization(id),
  kind source_kind not null,
  name jsonb not null,
  market_name text, stall_number text,
  products jsonb,                          -- {"th": [...], "en": [...]}
  lat double precision, lng double precision, gps_accuracy_m real,
  province text, amphoe text, tambon text,
  treats_source_id uuid references source(id),   -- for water filters
  public_slug text not null unique default encode(gen_random_bytes(9), 'base64'),
  listed boolean not null default true,    -- households default to false at sign-up
  photo_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
-- url-safe slugs
create or replace function make_slug() returns trigger language plpgsql as $$
begin
  new.public_slug := translate(new.public_slug, '+/=', '-_');
  return new;
end $$;
create trigger source_slug before insert on source for each row execute function make_slug();
create index source_name_trgm on source using gin ((name::text) gin_trgm_ops);

create table existing_certification (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organization(id),
  scheme text not null, certifying_body text not null, certificate_number text,
  last_audit_on date, valid_until date,
  checked_by uuid references app_user(id), checked_at timestamptz,   -- null = "declared by the farm"
  created_at timestamptz not null default now()
);

create table vendor_supply (
  vendor_org uuid not null references organization(id),
  farm_org uuid not null references organization(id),
  from_date date, to_date date,
  primary key (vendor_org, farm_org)
);

-- ---------------------------------------------------------------- kits
create table test_kit (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,               -- GT, MKIT2, DTC, CARBENDAZIM, HERBICIDE, WATER_CHEM, SOIL
  name jsonb not null,
  screens_for jsonb not null,              -- {"th": "...", "en": "..."}
  result_type text not null check (result_type in ('pass_unsafe','colour_scale','numeric')),
  matrix text not null check (matrix in ('produce','water','soil')),
  threshold_text text,                     -- copied into limit_applied at test time
  is_fungicide boolean not null default false,
  confirmed_for_matrix boolean not null default true,   -- false = e.g. glyphosate strip not yet confirmed for produce
  active boolean not null default true
);

create table kit_lot (
  id uuid primary key default gen_random_uuid(),
  kit_id uuid not null references test_kit(id),
  lot_number text not null,
  expires_on date not null,
  cost_per_test_thb numeric(10,2),
  received_on date not null default current_date,
  unique (kit_id, lot_number)
);

-- ---------------------------------------------------------------- work
create table test_request (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customer_account(id),
  source_id uuid references source(id),
  origin request_origin not null,
  kit_codes text[],                        -- set when scheduled: base kit + rotation pick
  scheduled_for date,
  inspector_id uuid references app_user(id),
  status text not null default 'requested' check (status in ('requested','scheduled','done','cancelled')),
  advice_notes text,
  requested_at timestamptz not null default now()
);

create table inspection (
  id uuid primary key,                     -- generated on the device so offline retries are idempotent
  source_id uuid not null references source(id),
  test_request_id uuid references test_request(id),
  inspector_id uuid not null references app_user(id),
  started_at timestamptz not null,         -- device time
  received_at timestamptz not null default now(),
  lat double precision, lng double precision, gps_accuracy_m real,
  test_location text not null default 'customer_site' check (test_location in ('customer_site','sacred_source_facility')),
  notes text,
  device_signature text,
  revision_of uuid references inspection(id)
);

create table sample (
  id uuid primary key,
  inspection_id uuid not null references inspection(id),
  code text not null unique,               -- printed label, e.g. CM-7K4Q
  matrix text not null check (matrix in ('produce','water','soil')),
  description text,                        -- e.g. "kale, bed 3"
  position text not null default 'site' check (position in ('site','upstream','downstream','before_filter','after_filter')),
  collected_at timestamptz not null,
  lat double precision, lng double precision,
  seal_method text not null default 'tested_on_site_not_sealed',
  reserve_kept boolean not null default false
);

create table test_result (
  id uuid primary key,
  sample_id uuid not null references sample(id),
  kit_id uuid not null references test_kit(id),
  kit_lot_id uuid references kit_lot(id),
  reading text not null,                   -- kit reading, e.g. "safe", "unsafe", or a number
  unit text,
  passed boolean not null,
  limit_applied text,                      -- copied at test time, never looked up later
  standard_version text,
  measured_at timestamptz not null,
  evidence_class evidence_class not null default 'field_screen',
  lab_id uuid,
  entered_by uuid references app_user(id)
);

create table evidence (
  id uuid primary key,
  inspection_id uuid not null references inspection(id),
  test_result_id uuid references test_result(id),
  sha256 text not null,
  storage_path text,                       -- null until the photo upload finishes
  captured_at timestamptz not null,
  lat double precision, lng double precision
);

-- Kit lots must be in date when used; the limit is copied in at test time
create or replace function check_lot_expiry() returns trigger language plpgsql as $$
declare exp date;
begin
  if new.kit_lot_id is not null then
    select expires_on into exp from kit_lot where id = new.kit_lot_id;
    if exp < new.measured_at::date then raise exception 'Kit lot expired on %', exp; end if;
  end if;
  -- copy the kit's limit at test time so later catalog edits never change an old result
  if new.limit_applied is null then
    select threshold_text into new.limit_applied from test_kit where id = new.kit_id;
  end if;
  return new;
end $$;
create trigger test_result_lot before insert on test_result for each row execute function check_lot_expiry();

-- ---------------------------------------------------------------- judgement
create table verification (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references source(id),
  version int not null,
  status verification_status not null,
  tier text not null default 'field' check (tier in ('field','lab')),
  plan_level int,
  validity_days int,
  basis uuid[] not null default '{}',      -- test_result ids this judgement rests on
  valid_from date, valid_until date,
  reason text,
  reviewed_by uuid references app_user(id),
  created_at timestamptz not null default now(),
  unique (source_id, version)
);

create table consent (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references source(id),
  precision location_precision not null default 'grid_1km',
  show_owner_name boolean not null default false,
  show_photo boolean not null default false,
  given_at timestamptz not null,
  collected_by uuid references app_user(id),
  method text not null check (method in ('paper_photo','in_app_signature')),
  form_version text not null default 'WC-1.0',
  evidence_id uuid,
  withdrawn_at timestamptz
);

create table remediation_plan (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customer_account(id),
  failed_result_ids uuid[] not null,
  likely_causes text, agreed_actions text, retest_on date,
  closed_at timestamptz,
  created_by uuid references app_user(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- public input
create table report (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references source(id),
  path report_path not null,
  description text not null,
  contact text,                            -- optional; never shown publicly
  triage_state text not null default 'received' check (triage_state in ('received','needs_info','duplicate','rejected','accepted_to_case','closed')),
  priority int not null default 0,
  created_at timestamptz not null default now()
);

create table scan_event (
  id bigserial primary key,
  source_id uuid not null references source(id),
  scanned_at timestamptz not null default now(),
  approx_area text,                        -- from IP; district level at best
  user_agent text
);
-- PDPA: delete scan logs after 12 months (schedule with pg_cron or a nightly job)
create or replace function purge_old_scans() returns void language sql as $$
  delete from scan_event where scanned_at < now() - interval '12 months';
$$;

-- ---------------------------------------------------------------- investigations (P1)
create table contamination_case (
  id uuid primary key default gen_random_uuid(),
  trigger_result_ids uuid[] not null,
  area_lat double precision, area_lng double precision,
  status text not null default 'opened' check (status in ('opened','sampling','sent_to_lab','lab_confirmed','not_confirmed','referred','closed')),
  internal_notes text,                     -- no field exists for a suspected party, by design
  created_at timestamptz not null default now()
);
create table authority_referral (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references contamination_case(id),
  agency text not null,
  sent_at timestamptz not null,
  agency_reference text, agency_response text, agency_link text
);

-- ---------------------------------------------------------------- hash-chained audit log
create table audit_event (
  seq bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text not null,
  payload jsonb not null,
  prev_hash text not null,
  hash text not null
);

create or replace function audit_append() returns trigger language plpgsql security definer as $$
declare prev text; body jsonb; h text;
begin
  perform pg_advisory_xact_lock(7171);
  select hash into prev from audit_event order by seq desc limit 1;
  prev := coalesce(prev, repeat('0', 64));
  body := to_jsonb(new);
  h := encode(digest(prev || body::text, 'sha256'), 'hex');
  insert into audit_event(actor, action, entity, entity_id, payload, prev_hash, hash)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(body->>'id', body->>'org_id', ''), body, prev, h);
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['organization','customer_account','window_change','plan_change','source','existing_certification',
    'test_request','inspection','sample','test_result','evidence','verification','consent','remediation_plan','report',
    'contamination_case','authority_referral'] loop
    execute format('create trigger %I_audit after insert or update on %I for each row execute function audit_append()', t, t);
  end loop;
end $$;

-- Evidence and audit rows can never be changed or deleted
create or replace function forbid_change() returns trigger language plpgsql as $$
begin raise exception '% rows are append-only', tg_table_name; end $$;
do $$
declare t text;
begin
  foreach t in array array['inspection','sample','test_result','verification','audit_event'] loop
    execute format('create trigger %I_immutable before update or delete on %I for each row execute function forbid_change()', t, t);
  end loop;
end $$;
-- evidence: only storage_path may be filled in once the upload completes
create or replace function evidence_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'evidence rows are append-only'; end if;
  if old.storage_path is not null or new.sha256 <> old.sha256 or new.inspection_id <> old.inspection_id then
    raise exception 'evidence rows are append-only';
  end if;
  return new;
end $$;
create trigger evidence_immutable before update or delete on evidence for each row execute function evidence_guard();
