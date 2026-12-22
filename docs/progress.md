# Voortgang

Bijgewerkt op 22 december 2026.

## Klaar en gecontroleerd
| Onderdeel | Bewijs |
|---|---|
| Verzamelen, vergelijken, campagnes, dagcijfers | 69 unittests en 10 ketentests |
| Dashboard | 15 schermtests, op vier schermbreedtes |
| Kwaliteitscontrole in GitHub Actions | Groen op commit `06db406` |
| Meting van echte websites | Lokaal uitgevoerd voor Beter Bed (14 pagina's) en Auping (12 pagina's) |
| Analyse van echte gegevens | Lokaal: classificaties, campagne, beoordeling en dagelijkse update opgeslagen en getoond |
| Vijf skills en documentatie | Aanwezig |

## Nog niet in productie
| Onderdeel | Stand | Nodig |
|---|---|---|
| Database | Alleen `..._wi_schema.sql` is uitgevoerd | Goedkeuring van de eigenaar voor de volgende migraties |
| Dashboard op Vercel | Niet uitgerold | Eerst de database |
| Metingen in GitHub Actions | Workflow staat klaar, nog nooit gedraaid | Standaardbranch en drie secrets, door de eigenaar |
| Ingeplande analyses | Teksten staan klaar | Database en analistsleutel |
| Swiss Sense | Geblokkeerd met HTTP 403 | Toelating door de beheerder van de website |

De volledige keten van website via GitHub Actions tot dashboard is dus nog niet in productie aangetoond.

## Volgende stappen
1. Resterende migraties uitvoeren en controleren dat andere applicaties niet zijn geraakt.
2. Eerste beheerder en sleutels aanmaken.
3. Uitrollen naar Vercel en inloggen testen.
4. Eerste meting via GitHub Actions en de dekking controleren.
5. Eerste echte analyse opslaan en de taken inplannen.
