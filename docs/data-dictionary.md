# Data dictionary

## Dagcijfers
Tabel `wi_competitor_daily_metrics`, een rij per datum, concurrent en land. Exporteren kan op de pagina Datakwaliteit. **Leeg betekent onbekend, nul of false betekent waargenomen afwezigheid.** Verwijder of modelleer dagen met `valid_observation = false` bewust en vul ze niet met nullen.

| Veld | Type | Betekenis |
|---|---|---|
| `observation_date` | datum | Kalenderdag in Europe/Amsterdam |
| `competitor_id`, `competitor_name`, `country` | tekst | Website en land |
| `valid_observation` | ja/nee | Homepage is die dag minstens een keer geldig gemeten |
| `measurement_coverage` | 0 tot 1 | Geslaagde pagina's gedeeld door geplande pagina's |
| `homepage_promotion_active` | ja/nee | Promotie zichtbaar op de homepage |
| `website_promotion_active` | ja/nee | Promotie zichtbaar op homepage of andere pagina's met prioriteit 1 |
| `active_campaign_count` | getal | Campagnes waarvan de waargenomen periode deze dag omvat |
| `new_campaign_count` | getal | Voor het eerst gezien, zonder baseline |
| `ended_campaign_count` | getal | Die dag als beëindigd vastgesteld |
| `maximum_discount_percentage`, `maximum_discount_amount` | getal | Hoogste expliciete claim van die dag, in procenten en euro's |
| `new_pages_count` | getal | Voor het eerst ontdekte pagina's, zonder baseline |
| `updated_pages_count`, `removed_pages_count` | getal | Pagina's met een inhoudelijke wijziging of bevestigde verwijdering |
| `new_content_pages_count`, `new_campaign_pages_count` | getal | Nieuwe pagina's in de groep content of commercieel |
| `homepage_change_count` | getal | Relevante wijzigingen op de homepage |
| `hero_changed`, `navigation_changed` | ja/nee | Hoofdbanner of menu gewijzigd |
| `primary_product_category` | tekst | Productcategorie van de hoofdboodschap bij de laatste meting |
| `primary_commercial_message` | tekst | Hoofdboodschap bij de laatste meting |
| `price_message_present` tot en met `financing_message_present` | ja/nee | Verkoopargument zichtbaar op de homepage: prijs, comfort, duurzaamheid, advies, luxe, innovatie, gespreid betalen |
| `appointment_cta_present`, `configurator_cta_present` | ja/nee | Knop om een afspraak te maken of zelf samen te stellen |

## Statussen
- **Pagina** `discovered`, `ok`, `redirected`, `removed` en foutstatussen. `in_baseline` betekent dat de pagina er al was bij de eerste inventarisatie.
- **Controle** `changed`, `unchanged`, `not_modified`, `known_variant`, `first_capture` zijn geldig. `redirect`, `timeout`, `http_403`, `http_404`, `http_410`, `http_429`, `server_error`, `blocked`, `robots_disallowed`, `invalid_content` en `error` leveren geen nieuwe inhoud op.
- **Campagne** `active`, `possibly_ended`, `ended`, `merged`, `rejected`.
- **Wachtrij** `pending`, `processing`, `completed`, `failed`, `skipped`, `needs_review`.

## Claims
| Veld | Voorbeeld |
|---|---|
| `raw` | "Tot 40% korting op geselecteerde boxsprings" |
| `qualifier` | `up_to` tot, `from` vanaf, `exact`, `second_item` tweede product |
| `scope` | `all`, `selected`, `unknown` |
| `source` | `text` of `image_alt` |

## Datums per pagina
`first_seen_at` eerste waarneming, `last_success_at` laatste geslaagde controle, `last_changed_at` laatste inhoudelijke wijziging, `sitemap_lastmod` datum volgens de sitemap.
