-- Website Intelligence: views (met de rechten van de aanroeper) en startconfiguratie.

create view public.wi_vw_activity_feed with (security_invoker = true) as
select g.*, c.name competitor_name, c.slug competitor_slug, c.logo_url, c.is_own, p.normalized_url url, p.title page_title, p.page_type, p.page_group, p.product_category,
  p.is_homepage, p.first_seen_at page_first_seen_at, k.name campaign_name,
  concat_ws(' ', g.summary, p.title, p.normalized_url, k.name) search_text
from public.wi_change_groups g join public.wi_competitors c on c.id = g.competitor_id
left join public.wi_pages p on p.id = g.page_id left join public.wi_campaigns k on k.id = g.campaign_id;

create view public.wi_vw_campaign_calendar with (security_invoker = true) as
select k.*, c.name competitor_name, c.slug competitor_slug, c.is_own, n.name concept_name,
  (select count(*) from public.wi_campaign_pages x where x.campaign_id = k.id) page_count,
  (k.last_seen_at at time zone 'Europe/Amsterdam')::date - (k.first_seen_at at time zone 'Europe/Amsterdam')::date + 1 observed_days,
  k.in_baseline start_uncertain, k.status <> 'ended' end_uncertain
from public.wi_campaigns k join public.wi_competitors c on c.id = k.competitor_id left join public.wi_campaign_concepts n on n.id = k.concept_id
where k.status not in ('merged','rejected');

create view public.wi_vw_active_campaigns with (security_invoker = true) as select * from public.wi_vw_campaign_calendar where status = 'active';

create view public.wi_vw_latest_homepages with (security_invoker = true) as
select c.id competitor_id, c.name competitor_name, c.slug competitor_slug, c.logo_url, c.is_own, c.source_status, c.source_status_reason, p.id page_id, p.normalized_url url, p.last_checked_at, p.last_success_at, p.last_changed_at,
  s.id snapshot_id, s.h1, s.title, s.messages, s.claims, s.has_promotion, s.max_discount_percentage,
  (select x.id from public.wi_screenshots x where x.page_id = p.id and x.device = 'desktop' and x.kind = 'fold' order by x.last_confirmed_at desc limit 1) desktop_fold_id,
  (select x.id from public.wi_screenshots x where x.page_id = p.id and x.device = 'mobile' and x.kind = 'fold' order by x.last_confirmed_at desc limit 1) mobile_fold_id
from public.wi_competitors c left join public.wi_pages p on p.competitor_id = c.id and p.is_homepage left join public.wi_page_snapshots s on s.id = p.current_snapshot_id
where c.active;

create view public.wi_vw_pages with (security_invoker = true) as
select p.id, p.competitor_id, c.name competitor_name, c.slug competitor_slug, p.normalized_url url, p.path, p.title, p.page_group, p.page_type, p.classification_confidence, p.classification_source,
  p.product_category, p.commercial_intent, p.priority, p.monitoring_status, p.status, p.http_status, p.in_baseline, p.in_sitemap, p.first_seen_at, p.last_checked_at, p.last_changed_at, p.snapshot_count, p.discovery_source,
  array(select t.topic from public.wi_page_topics t where t.page_id = p.id order by t.confidence desc, t.topic) topics
from public.wi_pages p join public.wi_competitors c on c.id = p.competitor_id;

create view public.wi_vw_competitor_daily with (security_invoker = true) as
select m.*, c.name competitor_name, c.slug competitor_slug, c.is_own from public.wi_competitor_daily_metrics m join public.wi_competitors c on c.id = m.competitor_id;

create view public.wi_competitor_weekly_metrics with (security_invoker = true) as
select date_trunc('week', observation_date)::date week_start, competitor_id, country, count(*) filter (where valid_observation) valid_days, avg(measurement_coverage) measurement_coverage,
  avg(homepage_promotion_active::int) homepage_promotion_pressure, avg(website_promotion_active::int) website_promotion_pressure, max(active_campaign_count) max_active_campaigns,
  sum(new_campaign_count) new_campaigns, max(maximum_discount_percentage) maximum_discount_percentage, sum(new_pages_count) new_pages, sum(new_content_pages_count) new_content_pages, sum(homepage_change_count) homepage_changes
from public.wi_competitor_daily_metrics group by 1, 2, 3;

create view public.wi_vw_promotion_pressure with (security_invoker = true) as
select competitor_id, competitor_name, observation_date, homepage_promotion_active, website_promotion_active, maximum_discount_percentage,
  avg(homepage_promotion_active::int) over (partition by competitor_id order by observation_date range between interval '27 days' preceding and current row) homepage_pressure_28d
from public.wi_vw_competitor_daily where valid_observation;

create view public.wi_vw_content_production with (security_invoker = true) as
select competitor_id, date_trunc('week', first_seen_at at time zone 'Europe/Amsterdam')::date week_start, page_group, page_type, count(*) discovered_pages
from public.wi_pages where not in_baseline group by 1, 2, 3, 4;

create view public.wi_vw_commercial_messages with (security_invoker = true) as
select m.competitor_id, m.competitor_name, x.message, count(*) valid_days, avg(x.present::int) share
from public.wi_vw_competitor_daily m cross join lateral (values ('price', price_message_present), ('comfort', comfort_message_present), ('sustainability', sustainability_message_present),
  ('advice', advice_message_present), ('luxury', luxury_message_present), ('innovation', innovation_message_present), ('financing', financing_message_present)) x(message, present)
where m.valid_observation group by 1, 2, 3;

create view public.wi_vw_data_quality with (security_invoker = true) as
select c.id competitor_id, c.name competitor_name, c.active, c.baseline_status, c.source_status, c.source_status_reason, c.last_success_at,
  (select count(*) from public.wi_pages p where p.competitor_id = c.id) urls_found,
  (select count(*) from public.wi_page_checks k where k.competitor_id = c.id and k.checked_at > now() - interval '7 days') checks_7d,
  (select count(*) from public.wi_page_checks k where k.competitor_id = c.id and k.checked_at > now() - interval '7 days' and not k.valid) failed_7d,
  (select avg(m.measurement_coverage) from public.wi_competitor_daily_metrics m where m.competitor_id = c.id and m.observation_date > current_date - 7) coverage_7d,
  (select count(*) from public.wi_screenshots s where s.competitor_id = c.id) screenshots,
  (select count(*) from public.wi_source_health h where h.competitor_id = c.id and h.resolved_at is null) open_signals
from public.wi_competitors c;

create view public.wi_vw_market_overview with (security_invoker = true) as
select c.id competitor_id, c.name competitor_name, c.is_own,
  (select count(*) from public.wi_campaigns k where k.competitor_id = c.id and k.status = 'active') active_campaigns,
  (select count(*) from public.wi_pages p where p.competitor_id = c.id and not p.in_baseline and p.first_seen_at > now() - interval '28 days') new_pages_28d,
  (select count(*) from public.wi_change_groups g where g.competitor_id = c.id and g.relevance <> 'low' and g.occurred_at > now() - interval '28 days') relevant_changes_28d,
  (select avg(m.homepage_promotion_active::int) from public.wi_competitor_daily_metrics m where m.competitor_id = c.id and m.valid_observation and m.observation_date > current_date - 28) homepage_pressure_28d
from public.wi_competitors c where c.active;

-- Losse detailtabellen met een relatie naar de view worden door de applicatie apart opgehaald.
do $$ declare v text; begin
  for v in select viewname from pg_views where schemaname = 'public' and viewname like 'wi\_%' loop
    execute format('revoke all on public.%I from anon, authenticated', v);
    execute format('grant select on public.%I to anon, authenticated', v);
  end loop;
end $$;

insert into public.wi_application_settings (key, value, description) values
 ('crawl_defaults', '{"max_pages_per_run":60,"max_requests_per_domain":150,"delay_ms":1500,"concurrency":2,"timeout_ms":30000,"max_retries":2,"max_runtime_minutes":20,"max_screenshots":12,"max_new_pages_per_run":25,"rotating_sample":10}', 'Standaard crawlbudget per concurrent en per run'),
 ('visual', '{"relevant_threshold":0.03,"dedupe_threshold":0.004}', 'Drempels voor visuele vergelijking (aandeel gewijzigd oppervlak)'),
 ('relevance', '{"high_events":["campaign_detected","campaign_ended","campaign_extended","discount_increased","discount_decreased","hero_changed"],"min_text_change":0.02}', 'Regels voor commerciele relevantie'),
 ('retention', '{"unlinked_screenshot_days":null}', 'Bewaartermijn. null betekent dat er niets automatisch wordt verwijderd'),
 ('analysis', '{"version":1,"max_queue_per_run":40}', 'Instellingen voor de analysewachtrij'),
 ('campaigns', '{"possibly_ended_after":2,"ended_after":4,"recurring_gap_days":30,"link_threshold":0.6,"review_threshold":0.4}', 'Regels voor campagnestatus en koppeling');

with c as (
  insert into public.wi_competitors (slug, name, website, primary_domain, is_own, priority) values
   ('beter-bed', 'Beter Bed', 'https://www.beterbed.nl/', 'beterbed.nl', false, 1),
   ('auping', 'Auping', 'https://www.auping.com/nl', 'auping.com', false, 1),
   ('swiss-sense', 'Swiss Sense', 'https://www.swisssense.nl/', 'swisssense.nl', true, 1) returning id, slug)
, d as (insert into public.wi_competitor_domains (competitor_id, domain)
  select c.id, x.domain from c join (values ('beter-bed','www.beterbed.nl'),('auping','www.auping.com'),('swiss-sense','www.swisssense.nl')) x(slug, domain) on x.slug = c.slug)
, m as (insert into public.wi_monitored_urls (competitor_id, url, priority, note)
  select c.id, x.url, x.p, x.n from c join (values
   ('beter-bed','https://www.beterbed.nl/Aanbiedingen',1,'Overzicht aanbiedingen'), ('beter-bed','https://www.beterbed.nl/Klantenservice/bestellen/actievoorwaarden',1,'Actievoorwaarden'),
   ('beter-bed','https://www.beterbed.nl/boxsprings/aanbiedingen',2,'Aanbiedingen boxsprings'), ('beter-bed','https://www.beterbed.nl/matrassen/aanbiedingen',2,'Aanbiedingen matrassen'),
   ('auping','https://www.auping.com/nl/promoties/droom-deals',1,'Actuele actie op de homepage'), ('auping','https://www.auping.com/nl/promoties',1,'Overzicht promoties'), ('auping','https://www.auping.com/nl/webshop-sale',1,'Webshop sale')
  ) x(slug,url,p,n) on x.slug = c.slug)
insert into public.wi_competitor_settings (competitor_id, homepage_url, sitemap_urls, include_path_prefixes, exclude_patterns, extraction_rules)
select c.id, x.home, x.sm, x.inc, x.exc, x.rules::jsonb from c join (values
 ('beter-bed','https://www.beterbed.nl/',array['https://www.beterbed.nl/sitemap.xml'],array[]::text[],array['*/Bestellen/*','*/Winkelwagen*','*/Favorieten*'],
   '{"consent_selectors":["a:has-text(\"afwijzen\")"],"overlay_selectors":["#cookie-popup",".cookie-content"]}'),
 ('auping','https://www.auping.com/nl',array['https://www.auping.com/nl/sitemap.xml'],array['/nl'],array['*/checkout*','*/myauping*'],
   '{"consent_selectors":["#CybotCookiebotDialogBodyButtonDecline"]}'),
 ('swiss-sense','https://www.swisssense.nl/',array[]::text[],array[]::text[],array['*/checkout*','*/account*'],'{}')
) x(slug, home, sm, inc, exc, rules) on x.slug = c.slug;
