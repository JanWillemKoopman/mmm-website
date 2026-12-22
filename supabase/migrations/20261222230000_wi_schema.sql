-- Website Intelligence: datamodel.
-- Alle objecten hebben het voorvoegsel wi_ omdat het Supabase-project wordt gedeeld met een andere applicatie.
-- Dit bestand raakt geen bestaande objecten zonder dat voorvoegsel.

-- ---------------------------------------------------------------- identiteit
create table public.wi_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'viewer' check (role in ('admin','viewer')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.wi_access_tokens (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  role text not null check (role in ('collector','analyst')),
  token_hash text not null unique,
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
comment on table public.wi_access_tokens is 'Beperkte sleutels voor de collector (GitHub Actions) en de analyseomgeving (Claude Code). Alleen de sha256-hash wordt bewaard.';

-- ---------------------------------------------------------------- configuratie
create table public.wi_competitors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  logo_url text,
  website text not null check (website ~ '^https://'),
  primary_domain text not null,
  country text not null default 'NL',
  language text not null default 'nl',
  is_own boolean not null default false,
  priority int not null default 2 check (priority between 1 and 3),
  active boolean not null default true,
  baseline_status text not null default 'pending' check (baseline_status in ('pending','running','complete')),
  baseline_completed_at timestamptz,
  last_success_at timestamptz,
  source_status text not null default 'unknown' check (source_status in ('unknown','ok','degraded','blocked','error')),
  source_status_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wi_competitor_domains (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  domain text not null check (domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  unique (competitor_id, domain)
);

create table public.wi_competitor_settings (
  competitor_id uuid primary key references public.wi_competitors(id) on delete cascade,
  homepage_url text not null,
  sitemap_urls text[] not null default '{}',
  include_path_prefixes text[] not null default '{}',
  exclude_patterns text[] not null default '{}',
  frequency text not null default 'twice_daily' check (frequency in ('twice_daily','daily','weekly')),
  screenshots jsonb not null default '{"desktop":true,"mobile":true,"full_page":true}',
  extraction_rules jsonb not null default '{}',
  crawl jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.wi_monitored_urls (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  url text not null check (url ~ '^https://'),
  priority int not null default 1 check (priority between 1 and 4),
  note text,
  unique (competitor_id, url)
);

create table public.wi_application_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- dataverzameling
create table public.wi_crawl_requests (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid references public.wi_competitors(id) on delete cascade,
  page_id uuid,
  run_type text not null check (run_type in ('full','morning','evening','discovery','homepage_only','campaigns_only','retry_failed')),
  status text not null default 'pending' check (status in ('pending','dispatched','running','completed','failed','cancelled')),
  requested_by uuid default auth.uid(),
  message text,
  run_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index wi_crawl_requests_open on public.wi_crawl_requests
  (coalesce(competitor_id,'00000000-0000-0000-0000-000000000000'::uuid), coalesce(page_id,'00000000-0000-0000-0000-000000000000'::uuid), run_type)
  where status in ('pending','dispatched','running');

create table public.wi_crawl_runs (
  id uuid primary key default gen_random_uuid(),
  run_key text not null unique,
  run_type text not null,
  trigger text not null default 'manual' check (trigger in ('schedule','manual','dashboard','local')),
  scheduled_for timestamptz,
  status text not null default 'running' check (status in ('running','completed','partial','failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  github_run_url text,
  pages_checked int not null default 0,
  pages_new int not null default 0,
  changes_count int not null default 0,
  screenshots_count int not null default 0,
  errors_count int not null default 0,
  pages_skipped int not null default 0,
  bytes_stored bigint not null default 0,
  collector_version text,
  notes text
);
create index on public.wi_crawl_runs (started_at desc);

create table public.wi_crawl_jobs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.wi_crawl_runs(id) on delete cascade,
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','running','completed','partial','blocked','failed')),
  planned_pages int not null default 0,
  checked_pages int not null default 0,
  succeeded_pages int not null default 0,
  failed_pages int not null default 0,
  checkpoint jsonb not null default '{}',
  message text,
  started_at timestamptz,
  finished_at timestamptz,
  unique (run_id, competitor_id)
);
create index on public.wi_crawl_jobs (competitor_id, started_at desc);

create table public.wi_pages (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  original_url text not null,
  normalized_url text not null,
  canonical_url text,
  domain text not null,
  path text not null,
  query text,
  discovery_source text not null,
  in_baseline boolean not null default false,
  is_homepage boolean not null default false,
  title text,
  page_group text not null default 'OTHER',
  page_type text not null default 'unknown',
  classification_confidence numeric(3,2) not null default 0,
  classification_source text not null default 'rules' check (classification_source in ('rules','ai','manual')),
  product_category text,
  commercial_intent text check (commercial_intent in ('none','low','medium','high')),
  primary_message text,
  secondary_message text,
  priority int not null default 4 check (priority between 1 and 4),
  monitoring_status text not null default 'active' check (monitoring_status in ('active','paused','excluded')),
  status text not null default 'discovered' check (status in ('discovered','ok','redirected','error','blocked','possibly_removed','removed')),
  http_status int,
  redirect_target text,
  gone_count int not null default 0,
  gone_since timestamptz,
  error_count int not null default 0,
  in_sitemap boolean not null default false,
  sitemap_missing_since timestamptz,
  sitemap_lastmod timestamptz,
  recheck boolean not null default false,
  etag text,
  last_modified text,
  published_at timestamptz,
  modified_at timestamptz,
  current_snapshot_id uuid,
  snapshot_count int not null default 0,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_changed_at timestamptz,
  unique (competitor_id, normalized_url)
);
create index on public.wi_pages (competitor_id, priority, last_checked_at nulls first);
create index on public.wi_pages (first_seen_at desc);
create index on public.wi_pages (page_type);
create unique index wi_pages_one_home on public.wi_pages (competitor_id) where is_homepage;
alter table public.wi_crawl_requests add foreign key (page_id) references public.wi_pages(id) on delete cascade;

create table public.wi_page_snapshots (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  previous_snapshot_id uuid references public.wi_page_snapshots(id) on delete set null,
  captured_at timestamptz not null default now(),
  url text not null,
  canonical_url text,
  http_status int,
  title text,
  meta_description text,
  h1 text,
  h2 text[] not null default '{}',
  h3 text[] not null default '{}',
  content_lines text[] not null default '{}',
  structured_data jsonb not null default '[]',
  navigation jsonb not null default '[]',
  links jsonb not null default '[]',
  ctas jsonb not null default '[]',
  images jsonb not null default '[]',
  claims jsonb not null default '[]',
  messages jsonb not null default '{}',
  product_category text,
  has_promotion boolean not null default false,
  max_discount_percentage numeric check (max_discount_percentage between 0 and 100),
  max_discount_amount numeric check (max_discount_amount >= 0),
  content_hash text not null,
  extraction_version int not null,
  extraction_quality numeric(3,2) not null,
  rendered boolean not null default false,
  unique (page_id, content_hash)
);
create index on public.wi_page_snapshots (competitor_id, captured_at desc);
alter table public.wi_pages add foreign key (current_snapshot_id) references public.wi_page_snapshots(id) on delete set null;

create table public.wi_screenshots (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  device text not null check (device in ('desktop','mobile')),
  kind text not null check (kind in ('fold','full')),
  purpose text not null default 'history' check (purpose in ('technical','history','campaign_evidence','comparison','error')),
  storage_path text not null,
  sha256 text not null,
  width int not null,
  height int not null,
  bytes int not null,
  captured_at timestamptz not null default now(),
  last_confirmed_at timestamptz not null default now(),
  unique (page_id, device, kind, sha256)
);
create index on public.wi_screenshots (page_id, device, kind, captured_at desc);

create table public.wi_page_checks (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.wi_crawl_runs(id) on delete set null,
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  checked_at timestamptz not null default now(),
  outcome text not null check (outcome in ('changed','unchanged','not_modified','known_variant','first_capture','redirect','timeout','http_403','http_404','http_410','http_429','server_error','blocked','robots_disallowed','invalid_content','error')),
  valid boolean not null,
  http_status int,
  method text not null default 'http' check (method in ('http','browser')),
  duration_ms int,
  snapshot_id uuid references public.wi_page_snapshots(id) on delete set null,
  screenshot_ids uuid[] not null default '{}',
  overlay text,
  message text
);
create index on public.wi_page_checks (page_id, checked_at desc);
create index on public.wi_page_checks (competitor_id, checked_at desc);

create table public.wi_page_sections (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references public.wi_page_snapshots(id) on delete cascade,
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  section_key text not null,
  section_type text not null,
  section_order int not null,
  top_px int, height_px int,
  heading text, subheading text, body_text text,
  cta_text text, cta_url text,
  image_urls text[] not null default '{}',
  image_alts text[] not null default '{}',
  product_category text,
  commercial_message text,
  claims jsonb not null default '[]',
  campaign_name text,
  content_hash text not null,
  unique (snapshot_id, section_order)
);
create index on public.wi_page_sections (page_id);

create table public.wi_page_links (
  source_page_id uuid not null references public.wi_pages(id) on delete cascade,
  target_url text not null,
  link_text text,
  context text not null default 'content' check (context in ('navigation','footer','content','cta')),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (source_page_id, target_url)
);

create table public.wi_page_topics (
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  topic text not null,
  source text not null default 'rules' check (source in ('rules','ai','manual')),
  confidence numeric(3,2) not null default 0.6,
  first_seen_at timestamptz not null default now(),
  primary key (page_id, topic)
);
create index on public.wi_page_topics (topic);

create table public.wi_visual_comparisons (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  before_id uuid not null references public.wi_screenshots(id) on delete cascade,
  after_id uuid not null references public.wi_screenshots(id) on delete cascade,
  score numeric not null check (score between 0 and 1),
  regions jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (before_id, after_id)
);

create table public.wi_sitemap_snapshots (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.wi_crawl_runs(id) on delete set null,
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  sitemap_url text not null,
  captured_at timestamptz not null default now(),
  ok boolean not null,
  http_status int,
  url_count int,
  new_count int not null default 0,
  missing_count int not null default 0,
  changed_count int not null default 0,
  message text
);
create index on public.wi_sitemap_snapshots (competitor_id, captured_at desc);

create table public.wi_crawl_errors (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.wi_crawl_runs(id) on delete cascade,
  competitor_id uuid references public.wi_competitors(id) on delete cascade,
  page_id uuid references public.wi_pages(id) on delete cascade,
  url text,
  kind text not null,
  message text not null,
  occurred_at timestamptz not null default now()
);
create index on public.wi_crawl_errors (occurred_at desc);

create table public.wi_source_health (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  run_id uuid references public.wi_crawl_runs(id) on delete set null,
  signal text not null,
  severity text not null check (severity in ('info','warning','critical')),
  message text not null,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index wi_source_health_open on public.wi_source_health (competitor_id, signal) where resolved_at is null;

-- ---------------------------------------------------------------- campagnes
create table public.wi_campaign_concepts (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  concept_key text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (competitor_id, concept_key)
);

create table public.wi_campaigns (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  concept_id uuid references public.wi_campaign_concepts(id) on delete set null,
  name text not null,
  campaign_type text not null default 'seasonal_promotion',
  status text not null default 'active' check (status in ('active','possibly_ended','ended','merged','rejected')),
  in_baseline boolean not null default false,
  primary_category text,
  categories text[] not null default '{}',
  primary_message text, secondary_message text,
  selling_points text[] not null default '{}',
  audience text,
  offer_type text,
  original_claim text,
  max_discount_percentage numeric check (max_discount_percentage between 0 and 100),
  min_discount_percentage numeric check (min_discount_percentage between 0 and 100),
  discount_amount numeric check (discount_amount >= 0),
  min_spend numeric,
  conditions text, exclusions text, urgency text,
  homepage_prominence text check (homepage_prominence in ('hero','banner','announcement','section','navigation','none')),
  landing_url text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  missed_checks int not null default 0,
  communicated_start date, communicated_end date, confirmed_end date,
  extension_count int not null default 0,
  confidence text not null default 'medium' check (confidence in ('low','medium','high')),
  ai_summary text,
  locked_fields text[] not null default '{}',
  merged_into uuid references public.wi_campaigns(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.wi_campaigns (competitor_id, status);
comment on column public.wi_campaigns.locked_fields is 'Velden die handmatig zijn gecorrigeerd. Automatische verwerking laat deze met rust.';

create table public.wi_campaign_versions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.wi_campaigns(id) on delete cascade,
  changed_at timestamptz not null default now(),
  source text not null check (source in ('collector','ai','manual')),
  changed_by uuid,
  action text not null,
  before jsonb, after jsonb,
  note text
);
create index on public.wi_campaign_versions (campaign_id, changed_at desc);

create table public.wi_campaign_pages (
  campaign_id uuid not null references public.wi_campaigns(id) on delete cascade,
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  source text not null default 'collector' check (source in ('collector','ai','manual')),
  created_at timestamptz not null default now(),
  primary key (campaign_id, page_id)
);

create table public.wi_campaign_observations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.wi_campaigns(id) on delete cascade,
  page_id uuid not null references public.wi_pages(id) on delete cascade,
  snapshot_id uuid not null references public.wi_page_snapshots(id) on delete cascade,
  section_type text,
  claim text,
  match_score numeric,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (campaign_id, snapshot_id, section_type)
);

create table public.wi_campaign_benefits (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.wi_campaigns(id) on delete cascade,
  kind text not null,
  raw_claim text not null,
  percentage numeric check (percentage between 0 and 100),
  amount numeric check (amount >= 0),
  qualifier text check (qualifier in ('up_to','from','exact','second_item')),
  scope text check (scope in ('all','selected','unknown')),
  first_seen_at timestamptz not null default now(),
  unique (campaign_id, raw_claim)
);

-- ---------------------------------------------------------------- wijzigingen
create table public.wi_change_groups (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  page_id uuid references public.wi_pages(id) on delete cascade,
  run_id uuid references public.wi_crawl_runs(id) on delete set null,
  campaign_id uuid references public.wi_campaigns(id) on delete set null,
  dedupe_key text not null unique,
  occurred_at timestamptz not null default now(),
  main_event text not null,
  event_types text[] not null default '{}',
  summary text not null,
  relevance text not null check (relevance in ('low','medium','high')),
  relevance_source text not null default 'rules' check (relevance_source in ('rules','ai','manual')),
  confidence text not null check (confidence in ('low','medium','high')),
  topic text,
  is_variant boolean not null default false,
  previous_snapshot_id uuid references public.wi_page_snapshots(id) on delete set null,
  new_snapshot_id uuid references public.wi_page_snapshots(id) on delete set null,
  before_screenshot_id uuid references public.wi_screenshots(id) on delete set null,
  after_screenshot_id uuid references public.wi_screenshots(id) on delete set null,
  analysis_status text not null default 'none' check (analysis_status in ('none','pending','completed','skipped')),
  ai_interpretation text,
  user_mark text check (user_mark in ('relevant','not_relevant','investigated','false_detection','keep')),
  marked_by uuid, marked_at timestamptz
);
create index on public.wi_change_groups (occurred_at desc);
create index on public.wi_change_groups (competitor_id, occurred_at desc);
create index on public.wi_change_groups (page_id, occurred_at desc);
create index on public.wi_change_groups (campaign_id);

create table public.wi_changes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.wi_change_groups(id) on delete cascade,
  event_type text not null,
  previous_value text,
  new_value text,
  summary text not null,
  relevance text not null check (relevance in ('low','medium','high')),
  evidence jsonb not null default '{}'
);
create index on public.wi_changes (group_id);
create index on public.wi_changes (event_type);

-- ---------------------------------------------------------------- AI
create table public.wi_analysis_queue (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('page','change_group','campaign')),
  entity_id uuid not null,
  competitor_id uuid references public.wi_competitors(id) on delete cascade,
  content_version text not null,
  analysis_type text not null check (analysis_type in ('classify_page','detect_campaign','assess_change')),
  analysis_version int not null default 1,
  priority int not null default 3 check (priority between 1 and 5),
  status text not null default 'pending' check (status in ('pending','processing','completed','failed','skipped','needs_review')),
  reason text,
  attempts int not null default 0,
  error_message text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (entity_type, entity_id, analysis_type, content_version, analysis_version)
);
create index on public.wi_analysis_queue (status, priority, created_at);

create table public.wi_analysis_runs (
  id uuid primary key default gen_random_uuid(),
  skill text not null,
  status text not null default 'running' check (status in ('running','completed','failed')),
  period_start timestamptz, period_end timestamptz,
  items_processed int not null default 0,
  message text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.wi_analysis_runs (skill, started_at desc);

create table public.wi_reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('daily','weekly','monthly')),
  period_start date not null, period_end date not null,
  title text not null,
  summary text not null,
  sections jsonb not null default '[]',
  coverage_note text,
  analysis_run_id uuid references public.wi_analysis_runs(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (kind, period_start, period_end)
);

create table public.wi_insights (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.wi_reports(id) on delete set null,
  dedupe_key text not null unique,
  title text not null, summary text not null, category text not null,
  competitor_ids uuid[] not null default '{}',
  priority text not null check (priority in ('low','medium','high','critical')),
  confidence text not null check (confidence in ('low','medium','high')),
  facts text[] not null default '{}',
  interpretation text not null default '',
  hypotheses text[] not null default '{}',
  relevance_for_swiss_sense text not null default '',
  recommended_research text[] not null default '{}',
  limitations text[] not null default '{}',
  observed_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.wi_insights (created_at desc);

create table public.wi_insight_evidence (
  insight_id uuid not null references public.wi_insights(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('change_group','campaign','page','snapshot')),
  evidence_id uuid not null,
  primary key (insight_id, evidence_id)
);

create table public.wi_insight_states (
  insight_id uuid not null references public.wi_insights(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  is_read boolean not null default false,
  is_saved boolean not null default false,
  is_investigated boolean not null default false,
  note text check (length(note) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (insight_id, user_id)
);

-- ---------------------------------------------------------------- analytics
create table public.wi_competitor_daily_metrics (
  observation_date date not null,
  competitor_id uuid not null references public.wi_competitors(id) on delete cascade,
  country text not null,
  valid_observation boolean not null,
  measurement_coverage numeric,
  homepage_promotion_active boolean,
  website_promotion_active boolean,
  active_campaign_count int,
  new_campaign_count int,
  ended_campaign_count int,
  maximum_discount_percentage numeric,
  maximum_discount_amount numeric,
  new_pages_count int,
  updated_pages_count int,
  removed_pages_count int,
  new_content_pages_count int,
  new_campaign_pages_count int,
  homepage_change_count int,
  hero_changed boolean,
  navigation_changed boolean,
  primary_product_category text,
  primary_commercial_message text,
  price_message_present boolean,
  comfort_message_present boolean,
  sustainability_message_present boolean,
  advice_message_present boolean,
  luxury_message_present boolean,
  innovation_message_present boolean,
  financing_message_present boolean,
  appointment_cta_present boolean,
  configurator_cta_present boolean,
  refreshed_at timestamptz not null default now(),
  primary key (observation_date, competitor_id, country)
);
