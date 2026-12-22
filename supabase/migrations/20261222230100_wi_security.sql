-- Website Intelligence: rollen, functies en Row Level Security.

-- Bepaalt de rol van de aanroeper: admin | viewer (ingelogde gebruiker) of collector | analyst (sleutel in header x-wi-token).
create or replace function public.wi_role() returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_role text; v_token text;
begin
  if auth.uid() is not null then
    select p.role into v_role from public.wi_profiles p where p.user_id = auth.uid() and p.active;
    return v_role;
  end if;
  v_token := nullif(current_setting('request.headers', true), '')::json ->> 'x-wi-token';
  if v_token is null or length(v_token) < 40 then return null; end if;
  select t.role into v_role from public.wi_access_tokens t
   where t.token_hash = encode(sha256(convert_to(v_token, 'UTF8')), 'hex')
     and t.revoked_at is null and (t.expires_at is null or t.expires_at > now());
  return v_role;
end $$;
revoke all on function public.wi_role() from public;
grant execute on function public.wi_role() to anon, authenticated, service_role;

create or replace function public.wi_require(p_roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.wi_role(), '') <> all (p_roles) then
    raise exception 'Geen toegang' using errcode = '42501';
  end if;
end $$;
revoke all on function public.wi_require(text[]) from public;
grant execute on function public.wi_require(text[]) to anon, authenticated, service_role;

-- RLS op alle wi_-tabellen: lezen voor elke bekende rol, schrijven per groep.
do $$
declare t text;
  data_tables text[] := array['wi_crawl_runs','wi_crawl_jobs','wi_pages','wi_page_snapshots','wi_screenshots','wi_page_checks',
    'wi_page_sections','wi_page_links','wi_page_topics','wi_visual_comparisons','wi_sitemap_snapshots','wi_crawl_errors','wi_source_health',
    'wi_campaign_concepts','wi_campaigns','wi_campaign_pages','wi_campaign_observations','wi_campaign_benefits',
    'wi_change_groups','wi_changes','wi_analysis_queue','wi_competitors','wi_crawl_requests'];
  admin_tables text[] := array['wi_competitors','wi_competitor_domains','wi_competitor_settings','wi_monitored_urls','wi_application_settings',
    'wi_crawl_requests','wi_pages','wi_page_topics','wi_campaigns','wi_campaign_pages','wi_campaign_concepts','wi_change_groups','wi_source_health','wi_analysis_queue'];
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'wi\_%' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t in ('wi_access_tokens','wi_profiles','wi_insight_states') then continue; end if;
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('create policy wi_read on public.%I for select to anon, authenticated using ((select public.wi_role()) is not null)', t);
    if t = any (data_tables) then
      -- De collector mag toevoegen en bijwerken, niet verwijderen.
      execute format('create policy wi_collector_insert on public.%I for insert to anon with check ((select public.wi_role()) = ''collector'')', t);
      execute format('create policy wi_collector_update on public.%I for update to anon using ((select public.wi_role()) = ''collector'') with check ((select public.wi_role()) = ''collector'')', t);
    end if;
    if t = any (admin_tables) then
      execute format('create policy wi_admin_write on public.%I for all to authenticated using ((select public.wi_role()) = ''admin'') with check ((select public.wi_role()) = ''admin'')', t);
    end if;
  end loop;
end $$;
-- Concurrenten worden alleen door een beheerder aangemaakt. De collector werkt uitsluitend de status bij.
drop policy wi_collector_insert on public.wi_competitors;
drop policy wi_collector_insert on public.wi_crawl_requests;

grant select on public.wi_profiles to authenticated;
create policy wi_own_profile on public.wi_profiles for select to authenticated using (user_id = (select auth.uid()) or (select public.wi_role()) = 'admin');
grant select, insert, update, delete on public.wi_insight_states to authenticated;
create policy wi_own_state on public.wi_insight_states for all to authenticated
  using (user_id = (select auth.uid()) and (select public.wi_role()) is not null)
  with check (user_id = (select auth.uid()) and (select public.wi_role()) is not null);
-- wi_access_tokens heeft bewust geen policies: alleen bereikbaar via de functies hieronder.

-- ---------------------------------------------------------------- bescherming van handmatige correcties
create or replace function public.wi_protect_page() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.classification_source = 'manual' and coalesce(public.wi_role(), 'system') not in ('admin') then
    new.page_group := old.page_group; new.page_type := old.page_type; new.classification_source := old.classification_source;
    new.classification_confidence := old.classification_confidence; new.product_category := old.product_category;
  end if;
  return new;
end $$;
create trigger wi_protect_page before update on public.wi_pages for each row execute function public.wi_protect_page();

create or replace function public.wi_protect_campaign() returns trigger language plpgsql set search_path = '' as $$
declare v_role text := coalesce(public.wi_role(), 'system'); k text; keep jsonb := '{}';
begin
  if v_role <> 'admin' then
    foreach k in array old.locked_fields loop keep := keep || jsonb_build_object(k, to_jsonb(old) -> k); end loop;
    if keep <> '{}' then new := jsonb_populate_record(new, keep); end if;
    new.locked_fields := old.locked_fields;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger wi_protect_campaign before update on public.wi_campaigns for each row execute function public.wi_protect_campaign();

-- Houdt iedere inhoudelijke wijziging aan een campagne bij.
create or replace function public.wi_log_campaign() returns trigger language plpgsql security definer set search_path = '' as $$
declare b jsonb := '{}'; a jsonb := '{}'; k text; v_role text := coalesce(public.wi_role(), 'collector');
  o jsonb; n jsonb := to_jsonb(new);
begin
  if tg_op = 'INSERT' then
    insert into public.wi_campaign_versions (campaign_id, source, changed_by, action, after)
    values (new.id, case v_role when 'admin' then 'manual' when 'analyst' then 'ai' else 'collector' end, auth.uid(), 'created',
      jsonb_strip_nulls(jsonb_build_object('name', new.name, 'original_claim', new.original_claim, 'max_discount_percentage', new.max_discount_percentage)));
    return new;
  end if;
  o := to_jsonb(old);
  for k in select jsonb_object_keys(n) loop
    if k in ('updated_at','last_seen_at','missed_checks','locked_fields') then continue; end if;
    if o -> k is distinct from n -> k then b := b || jsonb_build_object(k, o -> k); a := a || jsonb_build_object(k, n -> k); end if;
  end loop;
  if a <> '{}' then
    insert into public.wi_campaign_versions (campaign_id, source, changed_by, action, before, after)
    values (new.id, case v_role when 'admin' then 'manual' when 'analyst' then 'ai' else 'collector' end, auth.uid(), 'updated', b, a);
  end if;
  return new;
end $$;
create trigger wi_log_campaign after insert or update on public.wi_campaigns for each row execute function public.wi_log_campaign();
revoke all on function public.wi_log_campaign() from public, anon, authenticated;

-- ---------------------------------------------------------------- beheer
create or replace function public.wi_create_access_token(p_name text, p_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform public.wi_require(array['admin']);
  v := 'wi_' || p_role || '_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.wi_access_tokens (name, role, token_hash, created_by)
  values (p_name, p_role, encode(sha256(convert_to(v, 'UTF8')), 'hex'), auth.uid());
  return v;
end $$;

create or replace function public.wi_list_access_tokens()
returns table (id uuid, name text, role text, created_at timestamptz, revoked_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.wi_require(array['admin']);
  return query select t.id, t.name, t.role, t.created_at, t.revoked_at from public.wi_access_tokens t order by t.created_at desc;
end $$;

create or replace function public.wi_revoke_access_token(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.wi_require(array['admin']);
  update public.wi_access_tokens set revoked_at = now() where id = p_id and revoked_at is null;
end $$;

create or replace function public.wi_list_users()
returns table (user_id uuid, email text, full_name text, role text, active boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.wi_require(array['admin']);
  return query select p.user_id, u.email::text, p.full_name, p.role, p.active from public.wi_profiles p join auth.users u on u.id = p.user_id order by u.email;
end $$;

-- Geeft een bestaand inlogaccount toegang. Er is geen registratie in de applicatie.
create or replace function public.wi_grant_access(p_email text, p_role text, p_active boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.wi_require(array['admin']);
  select id into v from auth.users where lower(email) = lower(trim(p_email));
  if v is null then raise exception 'Er bestaat nog geen inlogaccount met dit e-mailadres'; end if;
  if v = auth.uid() and (p_role <> 'admin' or not p_active) then raise exception 'Je kunt je eigen beheerrechten niet verwijderen'; end if;
  insert into public.wi_profiles (user_id, role, active) values (v, p_role, p_active)
  on conflict (user_id) do update set role = excluded.role, active = excluded.active;
end $$;

create or replace function public.wi_merge_campaigns(p_source uuid, p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.wi_campaigns; t public.wi_campaigns;
begin
  perform public.wi_require(array['admin','analyst']);
  select * into s from public.wi_campaigns where id = p_source for update;
  select * into t from public.wi_campaigns where id = p_target for update;
  if s.id is null or t.id is null or s.id = t.id or s.competitor_id <> t.competitor_id then raise exception 'Deze campagnes kunnen niet worden samengevoegd'; end if;
  insert into public.wi_campaign_pages (campaign_id, page_id, source) select t.id, page_id, source from public.wi_campaign_pages where campaign_id = s.id on conflict do nothing;
  update public.wi_campaign_observations o set campaign_id = t.id where o.campaign_id = s.id
    and not exists (select 1 from public.wi_campaign_observations x where x.campaign_id = t.id and x.snapshot_id = o.snapshot_id and x.section_type is not distinct from o.section_type);
  insert into public.wi_campaign_benefits (campaign_id, kind, raw_claim, percentage, amount, qualifier, scope, first_seen_at)
    select t.id, kind, raw_claim, percentage, amount, qualifier, scope, first_seen_at from public.wi_campaign_benefits where campaign_id = s.id on conflict do nothing;
  update public.wi_change_groups set campaign_id = t.id where campaign_id = s.id;
  update public.wi_campaigns set first_seen_at = least(t.first_seen_at, s.first_seen_at), last_seen_at = greatest(t.last_seen_at, s.last_seen_at),
    in_baseline = t.in_baseline or s.in_baseline,
    max_discount_percentage = greatest(t.max_discount_percentage, s.max_discount_percentage) where id = t.id;
  update public.wi_campaigns set status = 'merged', merged_into = t.id where id = s.id;
end $$;

create or replace function public.wi_split_campaign(p_campaign uuid, p_page_ids uuid[], p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.wi_campaigns; v uuid;
begin
  perform public.wi_require(array['admin']);
  select * into c from public.wi_campaigns where id = p_campaign for update;
  if c.id is null or cardinality(p_page_ids) = 0 then raise exception 'Kies minimaal een pagina om af te splitsen'; end if;
  insert into public.wi_campaigns (competitor_id, name, campaign_type, status, in_baseline, primary_category, first_seen_at, last_seen_at, confidence, locked_fields)
  values (c.competitor_id, p_name, c.campaign_type, c.status, c.in_baseline, c.primary_category, c.first_seen_at, c.last_seen_at, 'medium', array['name']) returning id into v;
  update public.wi_campaign_pages set campaign_id = v, source = 'manual' where campaign_id = c.id and page_id = any (p_page_ids);
  update public.wi_campaign_observations set campaign_id = v where campaign_id = c.id and page_id = any (p_page_ids);
  return v;
end $$;

-- ---------------------------------------------------------------- analysewachtrij en AI-opslag
create or replace function public.wi_claim_queue(p_limit int default 10, p_types text[] default null)
returns setof public.wi_analysis_queue language plpgsql security definer set search_path = '' as $$
begin
  perform public.wi_require(array['analyst','admin']);
  -- Werk dat langer dan twee uur in behandeling staat komt terug in de rij.
  update public.wi_analysis_queue set status = case when attempts >= 3 then 'failed' else 'pending' end,
    error_message = 'Verwerking niet afgerond binnen twee uur' where status = 'processing' and started_at < now() - interval '2 hours';
  return query update public.wi_analysis_queue q set status = 'processing', started_at = now(), attempts = q.attempts + 1
   where q.id in (select x.id from public.wi_analysis_queue x where x.status = 'pending' and (p_types is null or x.analysis_type = any (p_types))
                  order by x.priority, x.created_at limit least(greatest(p_limit, 1), 100) for update skip locked) returning q.*;
end $$;

create or replace function public.wi_finish_queue(p_id uuid, p_status text, p_error text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.wi_require(array['analyst','admin']);
  if p_status not in ('completed','failed','skipped','needs_review','pending') then raise exception 'Onbekende status'; end if;
  update public.wi_analysis_queue set status = p_status, completed_at = case when p_status = 'pending' then null else now() end, error_message = left(p_error, 500) where id = p_id;
end $$;

create or replace function public.wi_save_page_classification(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_page uuid := (p ->> 'page_id')::uuid;
begin
  perform public.wi_require(array['analyst','admin']);
  update public.wi_pages set page_group = p ->> 'page_group', page_type = p ->> 'page_type', product_category = p ->> 'product_category',
    commercial_intent = p ->> 'commercial_intent', primary_message = p ->> 'primary_message', secondary_message = p ->> 'secondary_message',
    classification_confidence = case p ->> 'confidence' when 'high' then 0.95 when 'medium' then 0.75 else 0.45 end, classification_source = 'ai'
  where id = v_page and classification_source <> 'manual';
  delete from public.wi_page_topics where page_id = v_page and source <> 'manual';
  insert into public.wi_page_topics (page_id, topic, source, confidence)
    select v_page, x, 'ai', 0.85 from jsonb_array_elements_text(coalesce(p -> 'topics', '[]')) x on conflict do nothing;
end $$;

create or replace function public.wi_save_change_assessment(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.wi_require(array['analyst','admin']);
  update public.wi_change_groups set ai_interpretation = p ->> 'interpretation',
    summary = coalesce(nullif(p ->> 'summary', ''), summary),
    relevance = case when relevance_source = 'manual' then relevance else p ->> 'relevance' end,
    relevance_source = case when relevance_source = 'manual' then 'manual' else 'ai' end,
    campaign_id = coalesce((p ->> 'campaign_id')::uuid, campaign_id), analysis_status = 'completed'
  where id = (p ->> 'change_group_id')::uuid;
end $$;

-- Werkt een campagne bij of maakt er een aan. Vergrendelde velden blijven staan door de trigger.
create or replace function public.wi_save_campaign(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := (p ->> 'campaign_id')::uuid; c public.wi_campaigns; v_concept uuid; b jsonb; f jsonb := coalesce(p -> 'fields', '{}');
  allowed text[] := array['name','campaign_type','status','primary_category','categories','primary_message','secondary_message','selling_points','audience','offer_type',
   'original_claim','max_discount_percentage','min_discount_percentage','discount_amount','min_spend','conditions','exclusions','urgency','homepage_prominence','landing_url',
   'communicated_start','communicated_end','confirmed_end','confidence','ai_summary']; k text;
begin
  perform public.wi_require(array['analyst','admin']);
  for k in select jsonb_object_keys(f) loop if not k = any (allowed) then raise exception 'Veld % mag niet worden gewijzigd', k; end if; end loop;
  if v is null then
    insert into public.wi_campaigns (competitor_id, name, in_baseline, first_seen_at) values
      ((p ->> 'competitor_id')::uuid, f ->> 'name', coalesce((p ->> 'in_baseline')::boolean, false), coalesce((p ->> 'first_seen_at')::timestamptz, now())) returning id into v;
  end if;
  select * into c from public.wi_campaigns where id = v for update;
  if c.id is null then raise exception 'Campagne niet gevonden'; end if;
  c := jsonb_populate_record(c, f);
  if p ? 'concept_key' then
    insert into public.wi_campaign_concepts (competitor_id, concept_key, name) values (c.competitor_id, p ->> 'concept_key', coalesce(p ->> 'concept_name', c.name))
      on conflict (competitor_id, concept_key) do update set concept_key = excluded.concept_key returning id into v_concept;
  end if;
  update public.wi_campaigns set name = c.name, campaign_type = c.campaign_type, status = c.status, primary_category = c.primary_category, categories = c.categories,
    primary_message = c.primary_message, secondary_message = c.secondary_message, selling_points = c.selling_points, audience = c.audience, offer_type = c.offer_type,
    original_claim = c.original_claim, max_discount_percentage = c.max_discount_percentage, min_discount_percentage = c.min_discount_percentage, discount_amount = c.discount_amount,
    min_spend = c.min_spend, conditions = c.conditions, exclusions = c.exclusions, urgency = c.urgency, homepage_prominence = c.homepage_prominence, landing_url = c.landing_url,
    communicated_start = c.communicated_start, communicated_end = c.communicated_end, confirmed_end = c.confirmed_end, confidence = c.confidence, ai_summary = c.ai_summary,
    concept_id = coalesce(v_concept, concept_id) where id = v;
  insert into public.wi_campaign_pages (campaign_id, page_id, source)
    select v, x::uuid, 'ai' from jsonb_array_elements_text(coalesce(p -> 'page_ids', '[]')) x on conflict do nothing;
  for b in select * from jsonb_array_elements(coalesce(p -> 'benefits', '[]')) loop
    insert into public.wi_campaign_benefits (campaign_id, kind, raw_claim, percentage, amount, qualifier, scope)
      values (v, b ->> 'kind', b ->> 'raw_claim', (b ->> 'percentage')::numeric, (b ->> 'amount')::numeric, b ->> 'qualifier', b ->> 'scope') on conflict do nothing;
  end loop;
  return v;
end $$;

create or replace function public.wi_start_analysis(p_skill text, p_start timestamptz default null, p_end timestamptz default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.wi_require(array['analyst','admin']);
  insert into public.wi_analysis_runs (skill, period_start, period_end) values (p_skill, p_start, p_end) returning id into v;
  return v;
end $$;

create or replace function public.wi_finish_analysis(p_id uuid, p_status text, p_items int, p_message text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.wi_require(array['analyst','admin']);
  update public.wi_analysis_runs set status = p_status, items_processed = p_items, message = left(p_message, 1000), finished_at = now() where id = p_id;
end $$;

create or replace function public.wi_save_insight(p jsonb, p_report uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; e jsonb; n int := 0; ok boolean;
begin
  perform public.wi_require(array['analyst','admin']);
  insert into public.wi_insights (report_id, dedupe_key, title, summary, category, competitor_ids, priority, confidence, facts, interpretation, hypotheses, relevance_for_swiss_sense, recommended_research, limitations, observed_on)
  values (p_report, p ->> 'dedupe_key', p ->> 'title', p ->> 'summary', p ->> 'category',
    array(select x::uuid from jsonb_array_elements_text(p -> 'competitor_ids') x), p ->> 'priority', p ->> 'confidence',
    array(select jsonb_array_elements_text(p -> 'facts')), p ->> 'interpretation', array(select jsonb_array_elements_text(p -> 'hypotheses')),
    p ->> 'relevance_for_swiss_sense', array(select jsonb_array_elements_text(p -> 'recommended_research')), array(select jsonb_array_elements_text(p -> 'limitations')),
    coalesce((p ->> 'observed_on')::date, (now() at time zone 'Europe/Amsterdam')::date))
  on conflict (dedupe_key) do update set report_id = coalesce(excluded.report_id, public.wi_insights.report_id), title = excluded.title, summary = excluded.summary, facts = excluded.facts,
    interpretation = excluded.interpretation, hypotheses = excluded.hypotheses, priority = excluded.priority, confidence = excluded.confidence,
    relevance_for_swiss_sense = excluded.relevance_for_swiss_sense, recommended_research = excluded.recommended_research, limitations = excluded.limitations
  returning id into v;
  for e in select * from jsonb_array_elements(p -> 'evidence') loop
    ok := case e ->> 'type'
      when 'change_group' then exists (select 1 from public.wi_change_groups where id = (e ->> 'id')::uuid)
      when 'campaign' then exists (select 1 from public.wi_campaigns where id = (e ->> 'id')::uuid)
      when 'page' then exists (select 1 from public.wi_pages where id = (e ->> 'id')::uuid)
      when 'snapshot' then exists (select 1 from public.wi_page_snapshots where id = (e ->> 'id')::uuid) else false end;
    if not ok then raise exception 'Bewijs % bestaat niet', e ->> 'id'; end if;
    insert into public.wi_insight_evidence values (v, e ->> 'type', (e ->> 'id')::uuid) on conflict do nothing;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Een inzicht zonder bewijs wordt niet opgeslagen'; end if;
  return v;
end $$;

-- Slaat rapport en inzichten in een transactie op.
create or replace function public.wi_save_report(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; i jsonb;
begin
  perform public.wi_require(array['analyst','admin']);
  insert into public.wi_reports (kind, period_start, period_end, title, summary, sections, coverage_note, analysis_run_id)
  values (p ->> 'kind', (p ->> 'period_start')::date, (p ->> 'period_end')::date, p ->> 'title', p ->> 'summary', p -> 'sections', p ->> 'coverage_note', (p ->> 'analysis_run_id')::uuid)
  on conflict (kind, period_start, period_end) do update set title = excluded.title, summary = excluded.summary, sections = excluded.sections,
    coverage_note = excluded.coverage_note, analysis_run_id = excluded.analysis_run_id, created_at = now() returning id into v;
  for i in select * from jsonb_array_elements(p -> 'insights') loop perform public.wi_save_insight(i, v); end loop;
  return v;
end $$;

-- ---------------------------------------------------------------- analytische laag
create or replace function public.wi_refresh_daily_metrics(p_from date, p_to date) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform public.wi_require(array['collector','admin']);
  if p_to - p_from > 400 then raise exception 'Periode te lang'; end if;
  with days as (
    select c.id as competitor_id, c.country, d::date as d from public.wi_competitors c
    cross join lateral (select min((j.started_at at time zone 'Europe/Amsterdam')::date) f from public.wi_crawl_jobs j where j.competitor_id = c.id) s
    cross join lateral generate_series(greatest(p_from, s.f), least(p_to, (now() at time zone 'Europe/Amsterdam')::date), interval '1 day') d
    where s.f is not null and c.active
  ), checks as (
    select k.competitor_id, (k.checked_at at time zone 'Europe/Amsterdam')::date d, p.is_homepage, p.priority, k.checked_at, s.has_promotion, s.max_discount_percentage, s.max_discount_amount, s.product_category, s.messages, s.h1, s.title
    from public.wi_page_checks k join public.wi_pages p on p.id = k.page_id join public.wi_page_snapshots s on s.id = k.snapshot_id
    where k.valid and k.checked_at >= (p_from::timestamp at time zone 'Europe/Amsterdam') and k.checked_at < ((p_to + 1)::timestamp at time zone 'Europe/Amsterdam')
  ), home as (
    select competitor_id, d, bool_or(has_promotion) promo, max(max_discount_percentage) pct, max(max_discount_amount) amt,
      (array_agg(product_category order by checked_at desc))[1] cat, (array_agg(coalesce(messages ->> 'primary', h1, title) order by checked_at desc))[1] msg,
      bool_or((messages ->> 'price')::boolean) m_price, bool_or((messages ->> 'comfort')::boolean) m_comfort, bool_or((messages ->> 'sustainability')::boolean) m_sus,
      bool_or((messages ->> 'advice')::boolean) m_advice, bool_or((messages ->> 'luxury')::boolean) m_lux, bool_or((messages ->> 'innovation')::boolean) m_inn,
      bool_or((messages ->> 'financing')::boolean) m_fin, bool_or((messages ->> 'appointment_cta')::boolean) m_app, bool_or((messages ->> 'configurator_cta')::boolean) m_conf
    from checks where is_homepage group by 1, 2
  ), site as (
    select competitor_id, d, bool_or(has_promotion) promo, max(max_discount_percentage) pct, max(max_discount_amount) amt from checks where priority = 1 group by 1, 2
  ), jobs as (
    select competitor_id, (started_at at time zone 'Europe/Amsterdam')::date d, sum(planned_pages) planned, sum(succeeded_pages) ok from public.wi_crawl_jobs group by 1, 2
  ), camp as (
    select x.competitor_id, x.d,
      count(*) filter (where (c.first_seen_at at time zone 'Europe/Amsterdam')::date <= x.d and (c.last_seen_at at time zone 'Europe/Amsterdam')::date >= x.d) active,
      count(*) filter (where not c.in_baseline and (c.first_seen_at at time zone 'Europe/Amsterdam')::date = x.d) started,
      max(c.max_discount_percentage) filter (where (c.first_seen_at at time zone 'Europe/Amsterdam')::date <= x.d and (c.last_seen_at at time zone 'Europe/Amsterdam')::date >= x.d) pct,
      max(c.discount_amount) filter (where (c.first_seen_at at time zone 'Europe/Amsterdam')::date <= x.d and (c.last_seen_at at time zone 'Europe/Amsterdam')::date >= x.d) amt,
      bool_or(c.homepage_prominence in ('hero','banner','announcement','section') and (c.first_seen_at at time zone 'Europe/Amsterdam')::date <= x.d and (c.last_seen_at at time zone 'Europe/Amsterdam')::date >= x.d) on_home
    from days x join public.wi_campaigns c on c.competitor_id = x.competitor_id and c.status not in ('merged','rejected') group by 1, 2
  ), ev as (
    select g.competitor_id, (g.occurred_at at time zone 'Europe/Amsterdam')::date d,
      count(*) filter (where p.is_homepage and g.relevance <> 'low' and not g.is_variant) home_changes,
      count(*) filter (where 'campaign_ended' = any (g.event_types)) ended,
      count(*) filter (where 'page_removed' = any (g.event_types)) removed,
      count(distinct g.page_id) filter (where not g.event_types && array['page_discovered','page_removed','page_redirected'] and g.page_id is not null) updated,
      bool_or(p.is_homepage and 'hero_changed' = any (g.event_types)) hero, bool_or(p.is_homepage and 'navigation_changed' = any (g.event_types)) nav
    from public.wi_change_groups g left join public.wi_pages p on p.id = g.page_id where coalesce(g.user_mark, '') <> 'false_detection' group by 1, 2
  ), np as (
    select competitor_id, (first_seen_at at time zone 'Europe/Amsterdam')::date d, count(*) n, count(*) filter (where page_group = 'CONTENT') content, count(*) filter (where page_group = 'COMMERCIAL') commercial
    from public.wi_pages where not in_baseline group by 1, 2
  )
  insert into public.wi_competitor_daily_metrics as m
  select x.d, x.competitor_id, x.country, h.competitor_id is not null, case when j.planned > 0 then round(j.ok::numeric / j.planned, 4) else 0 end,
    case when h.competitor_id is not null then h.promo or coalesce(c.on_home, false) end,
    case when s.competitor_id is not null then s.promo or coalesce(c.on_home, false) end,
    case when h.competitor_id is not null then coalesce(c.active, 0) end, case when h.competitor_id is not null then coalesce(c.started, 0) end,
    case when h.competitor_id is not null then coalesce(e.ended, 0) end,
    greatest(s.pct, h.pct, c.pct), greatest(s.amt, h.amt, c.amt),
    case when j.ok > 0 then coalesce(n.n, 0) end, case when j.ok > 0 then coalesce(e.updated, 0) end, case when j.ok > 0 then coalesce(e.removed, 0) end,
    case when j.ok > 0 then coalesce(n.content, 0) end, case when j.ok > 0 then coalesce(n.commercial, 0) end,
    case when h.competitor_id is not null then coalesce(e.home_changes, 0) end, case when h.competitor_id is not null then coalesce(e.hero, false) end, case when h.competitor_id is not null then coalesce(e.nav, false) end,
    h.cat, h.msg, h.m_price, h.m_comfort, h.m_sus, h.m_advice, h.m_lux, h.m_inn, h.m_fin, h.m_app, h.m_conf, now()
  from days x left join home h on h.competitor_id = x.competitor_id and h.d = x.d left join site s on s.competitor_id = x.competitor_id and s.d = x.d
    left join jobs j on j.competitor_id = x.competitor_id and j.d = x.d left join camp c on c.competitor_id = x.competitor_id and c.d = x.d
    left join ev e on e.competitor_id = x.competitor_id and e.d = x.d left join np n on n.competitor_id = x.competitor_id and n.d = x.d
  on conflict (observation_date, competitor_id, country) do update set (valid_observation, measurement_coverage, homepage_promotion_active, website_promotion_active, active_campaign_count,
    new_campaign_count, ended_campaign_count, maximum_discount_percentage, maximum_discount_amount, new_pages_count, updated_pages_count, removed_pages_count, new_content_pages_count,
    new_campaign_pages_count, homepage_change_count, hero_changed, navigation_changed, primary_product_category, primary_commercial_message, price_message_present, comfort_message_present,
    sustainability_message_present, advice_message_present, luxury_message_present, innovation_message_present, financing_message_present, appointment_cta_present, configurator_cta_present, refreshed_at)
   = (excluded.valid_observation, excluded.measurement_coverage, excluded.homepage_promotion_active, excluded.website_promotion_active, excluded.active_campaign_count,
    excluded.new_campaign_count, excluded.ended_campaign_count, excluded.maximum_discount_percentage, excluded.maximum_discount_amount, excluded.new_pages_count, excluded.updated_pages_count, excluded.removed_pages_count, excluded.new_content_pages_count,
    excluded.new_campaign_pages_count, excluded.homepage_change_count, excluded.hero_changed, excluded.navigation_changed, excluded.primary_product_category, excluded.primary_commercial_message, excluded.price_message_present, excluded.comfort_message_present,
    excluded.sustainability_message_present, excluded.advice_message_present, excluded.luxury_message_present, excluded.innovation_message_present, excluded.financing_message_present, excluded.appointment_cta_present, excluded.configurator_cta_present, now());
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.wi_storage_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.wi_require(array['admin','viewer','analyst','collector']);
  return jsonb_build_object(
    'tables_bytes', (select sum(pg_total_relation_size(c.oid)) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'wi\_%'),
    'screenshots', (select count(*) from public.wi_screenshots), 'screenshot_bytes', (select coalesce(sum(bytes), 0) from public.wi_screenshots),
    'screenshot_bytes_7d', (select coalesce(sum(bytes), 0) from public.wi_screenshots where captured_at > now() - interval '7 days'),
    'pages', (select count(*) from public.wi_pages), 'snapshots', (select count(*) from public.wi_page_snapshots),
    'snapshots_7d', (select count(*) from public.wi_page_snapshots where captured_at > now() - interval '7 days'),
    'run_minutes_30d', (select coalesce(round(sum(ceil(extract(epoch from finished_at - started_at) / 60))), 0) from public.wi_crawl_runs where github_run_url is not null and started_at > now() - interval '30 days'),
    'first_run', (select min(started_at) from public.wi_crawl_runs));
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'wi\_%' and p.proname not in ('wi_role','wi_require','wi_protect_page','wi_protect_campaign','wi_log_campaign') loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- opslag
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('website-monitor', 'website-monitor', false, 10485760, array['image/webp','image/png']) on conflict (id) do nothing;
create policy wi_screenshots_read on storage.objects for select to anon, authenticated using (bucket_id = 'website-monitor' and (select public.wi_role()) is not null);
create policy wi_screenshots_insert on storage.objects for insert to anon with check (bucket_id = 'website-monitor' and (select public.wi_role()) = 'collector');
