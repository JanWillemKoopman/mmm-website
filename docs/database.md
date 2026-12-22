# Database

De migraties in `supabase/migrations` zijn de enige bron van waarheid.

| Bestand | Inhoud |
|---|---|
| `..._wi_schema.sql` | Tabellen, constraints, indexen en RLS aan |
| `..._wi_security.sql` | Rollen, policies, functies, dagcijfers en opslagbucket |
| `..._wi_views_seed.sql` | Views en startconfiguratie van de drie websites |
| `..._wi_retention.sql` | Opschonen van beelden zonder bewijsfunctie |
| `..._wi_content_views.sql` | Tellingen per onderwerp en paginatype |

## Indeling
- **Configuratie** `wi_profiles`, `wi_access_tokens`, `wi_competitors`, `wi_competitor_domains`, `wi_competitor_settings`, `wi_monitored_urls`, `wi_application_settings`
- **Metingen** `wi_crawl_requests`, `wi_crawl_runs`, `wi_crawl_jobs`, `wi_crawl_errors`, `wi_page_checks`, `wi_sitemap_snapshots`, `wi_source_health`
- **Website** `wi_pages`, `wi_page_snapshots`, `wi_page_sections`, `wi_page_links`, `wi_page_topics`, `wi_screenshots`, `wi_visual_comparisons`
- **Wijzigingen** `wi_change_groups`, `wi_changes`. Het bewijs staat in het veld `evidence` en in de verwijzingen naar versies en beelden
- **Campagnes** `wi_campaign_concepts`, `wi_campaigns`, `wi_campaign_versions`, `wi_campaign_pages`, `wi_campaign_observations`, `wi_campaign_benefits`
- **Analyse** `wi_analysis_queue`, `wi_analysis_runs`, `wi_reports`, `wi_insights`, `wi_insight_evidence`, `wi_insight_states`
- **Cijfers** `wi_competitor_daily_metrics` en de view `wi_competitor_weekly_metrics`

## Views
Alle views draaien met de rechten van de aanroeper (`security_invoker`), dus RLS geldt ook daar. `wi_vw_market_overview`, `wi_vw_latest_homepages`, `wi_vw_activity_feed`, `wi_vw_active_campaigns`, `wi_vw_campaign_calendar`, `wi_vw_promotion_pressure`, `wi_vw_content_production`, `wi_vw_commercial_messages`, `wi_vw_competitor_daily`, `wi_vw_data_quality`, `wi_vw_pages`, `wi_vw_topic_counts`, `wi_vw_page_type_counts`.

## Gedeeld project
Het Supabase-project bevat ook andere applicaties. Daarom heeft alles het voorvoegsel `wi_`, inclusief functies. De migraties wijzigen geen bestaande objecten.

## Bescherming van handmatig werk
Triggers bewaken dat een automatisch proces geen handmatig ingedeelde pagina en geen vergrendeld campagneveld overschrijft. Iedere wijziging van een campagne komt in `wi_campaign_versions` met bron en gebruiker.
