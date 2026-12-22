# Architectuur

| Laag | Uitvoering | Verantwoordelijk voor |
|---|---|---|
| 1. Verzamelen | GitHub Actions, `src/collector` | robots.txt, sitemaps, pagina's en schermafbeeldingen ophalen |
| 2. Verwerken | dezelfde run, `src/core` | inhoud uitlezen, normaliseren, indelen, vergelijken, campagnes voorstellen |
| 3. Opslaan | Supabase | historie, bewijs, rechten, dagcijfers, beelden |
| 4. Analyseren | Claude Code, `.claude/skills` en `src/intelligence` | onzekere indelingen, beelden lezen, rapporten |
| 5. Tonen | Next.js op Vercel, `src/app` | dashboard, correcties, instellingen, export |

## Verloop van een meting
1. De run krijgt een vaste sleutel. Dezelfde GitHub-run die opnieuw start gaat verder waar hij stopte, omdat afgeronde pagina's in `wi_crawl_jobs.checkpoint` staan.
2. Per website: robots.txt lezen, sitemaps lezen, homepage meten, pagina's kiezen op prioriteit en meten.
3. Iedere controle komt in `wi_page_checks`. Alleen nieuwe inhoud geeft een rij in `wi_page_snapshots`.
4. Verschillen worden gegroepeerd per pagina in `wi_change_groups`, met details in `wi_changes`.
5. Campagnes worden herkend, gekoppeld en bijgewerkt.
6. `wi_refresh_daily_metrics` rekent de dagcijfers opnieuw uit over de laatste dagen.
7. Onzekere of relevante zaken komen in `wi_analysis_queue`.

Websites worden na elkaar gemeten. Een fout bij de ene website raakt de andere niet.

## Onafhankelijkheid
De metingen weten niets van Claude Code. De wachtrij groeit als er geen analyse draait en wordt later verwerkt. Het dashboard toont waarnemingen ook zonder analyse.

## Uitbreiden met nieuwe bronnen
Een nieuwe bron krijgt eigen tabellen met `competitor_id` en een datum, en sluit aan op `wi_vw_competitor_daily`. Voorbeelden staan in [roadmap](roadmap.md). Er zijn bewust geen lege pagina's voor toekomstige bronnen.
