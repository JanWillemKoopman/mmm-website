# GitHub Actions

| Workflow | Start | Doet |
|---|---|---|
| `website-monitor.yml` | 06.07 en 18.07 Europe/Amsterdam, of handmatig | Reguliere metingen |
| `website-discovery.yml` | Handmatig of vanuit het dashboard | Eerste inventarisatie van een website |
| `quality-checks.yml` | Codewijziging op `Concurrenten` of een pull request | Typecheck, lint, tests, build, keten- en schermtests |

De planning gebruikt een tijdzone, dus zomer- en wintertijd gaan vanzelf goed. De tijd is een streeftijd. GitHub kan een run later starten of overslaan. Een gemiste run is zichtbaar op Datakwaliteit.

## Nodig om te draaien
1. `Concurrenten` moet de standaardbranch zijn. GitHub voert planningen alleen uit vanaf de standaardbranch.
2. Drie secrets onder Settings, Secrets and variables, Actions:

| Secret | Waarde |
|---|---|
| `WI_SUPABASE_URL` | Adres van het Supabase-project |
| `WI_SUPABASE_KEY` | Publishable key, geen service role-sleutel |
| `WI_COLLECTOR_TOKEN` | Collectorsleutel uit het dashboard, Instellingen, Toegang |

## Handmatig starten
Ga naar Actions, kies Websitemeting en daarna Run workflow.

| Invoer | Betekenis |
|---|---|
| `run_type` | `full`, `morning`, `evening`, `discovery`, `homepage_only`, `campaigns_only`, `retry_failed` |
| `competitor_id` | Code zoals `beter-bed`, leeg voor alle |
| `page_id` | Een enkele pagina |
| `max_pages` | Lager maximum voor deze run |
| `force_screenshot` | Beeld bewaren, ook zonder wijziging |
| `dry_run` | Meten zonder op te slaan |

`request_id` vult het dashboard zelf in.

## Vanuit het dashboard
Met `GITHUB_DISPATCH_TOKEN` in Vercel start een aanvraag direct. Gebruik een fijnmazige sleutel voor alleen deze repository, met alleen Actions lezen en schrijven. Zonder die sleutel blijft de aanvraag staan en neemt de volgende geplande run hem mee.

## Gedrag
- Er draait nooit meer dan een meting tegelijk.
- Een run stopt na dertig minuten. Per website geldt daarnaast een eigen tijdsbudget.
- Een run opnieuw starten in GitHub gaat verder vanaf het laatste punt.
- De workflows maken geen commits.

## Let op bij een openbare repository
Logs van runs zijn voor iedereen leesbaar. Ze bevatten codes van websites, aantallen en foutmeldingen, geen sleutels en geen verzamelde inhoud. GitHub zet geplande workflows in een openbare repository uit na zestig dagen zonder activiteit in de repository. Zet ze dan weer aan onder Actions.
