# Voortgang

Bijgewerkt op 23 december 2026.

## Klaar en gecontroleerd
| Onderdeel | Bewijs |
|---|---|
| Verzamelen, vergelijken, campagnes, dagcijfers | 69 unittests en 10 ketentests |
| Dashboard | 15 schermtests, op vier schermbreedtes |
| Kwaliteitscontrole in GitHub Actions | Groen op commit `06db406` |
| Meting van echte websites | Lokaal uitgevoerd voor Beter Bed (14 pagina's) en Auping (12 pagina's) |
| Analyse van echte gegevens | Lokaal: classificaties, campagne, beoordeling en dagelijkse update opgeslagen en getoond |
| Vijf skills en documentatie | Aanwezig |

## In productie
| Onderdeel | Bewijs |
|---|---|
| Database | Alle migraties uitgevoerd op 23 december. Functies, policies, views en kolommen zijn gelijk aan de lokaal geteste versie. Objecten van andere applicaties zijn niet gewijzigd |
| Dashboard | Live op werktmijnmarketing.nl. Zonder login is alleen het inlogscherm bereikbaar en geven export en beelden een 401 |
| Eerste beheerder | Aangemaakt. Inloggen met dat account is nog niet door de eigenaar bevestigd |

`..._wi_security.sql` is in twee delen uitgevoerd, als `wi_security_roles` en `wi_security_analysis`. De tijdstempels in de migratiegeschiedenis van Supabase wijken daardoor af van de bestandsnamen.

## Nog niet in productie
| Onderdeel | Stand | Nodig |
|---|---|---|
| Metingen in GitHub Actions | Workflow staat klaar, nog nooit gedraaid | Standaardbranch en drie secrets, door de eigenaar |
| Ingeplande analyses | Teksten staan klaar | Eerste meting en analistsleutel |
| Automatisch uitrollen | Productiebranch in Vercel is nog niet `Concurrenten`. Een push geeft alleen een preview | Instelling in Vercel, door de eigenaar |
| Swiss Sense | Geblokkeerd met HTTP 403 | Toelating door de beheerder van de website |

De database bevat nog geen metingen. De volledige keten van website via GitHub Actions tot dashboard is dus nog niet in productie aangetoond.

## Volgende stappen
1. Collectorsleutel maken in het dashboard, secrets zetten en `Concurrenten` standaardbranch maken.
2. Websitemeting handmatig starten met `full` voor `beter-bed` en daarna `auping`. Dekking en beelden controleren.
3. Eerste echte analyse opslaan en de taken inplannen volgens `docs/scheduled-prompts.md`.
