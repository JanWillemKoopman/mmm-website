# Problemen oplossen

| Verschijnsel | Oorzaak | Oplossing |
|---|---|---|
| Inloggen lukt, maar er staat dat je geen toegang hebt | Geen actief profiel | Laat een beheerder je toevoegen bij Instellingen, Toegang |
| `WI_COLLECTOR_TOKEN ontbreekt` | Secret niet ingesteld of te kort | Maak een sleutel en zet hem in GitHub |
| `permission denied` of `row-level security` | Sleutel ingetrokken of verkeerde rol | Maak een nieuwe sleutel met de juiste rol |
| Geen geplande runs | Branch is niet de standaard, of GitHub heeft de planning uitgezet | Controleer Settings en Actions |
| Website is geblokkeerd | 403 of een blokkadepagina | Niet omzeilen. Vraag de eigenaar om toegang of zet de website uit |
| Homepage zonder bruikbare inhoud | Pagina laadde niet of toont een overlay | Bekijk de fout bij Datakwaliteit en stel zo nodig een selector in |
| Plotseling veel wijzigingen | Nieuwe vormgeving of kapotte extractie | Vergelijk de beelden. Markeer onjuiste meldingen en pas de extractieregels aan |
| Korting ontbreekt | De claim staat alleen in een afbeelding | Verwerk de wachtrij met detect-campaigns of vul de campagne aan |
| Wachtrij blijft vol | Er draait geen analyse | Voer de skills uit |
| Item blijft op `processing` | Sessie is afgebroken | Komt na twee uur vanzelf terug |
| Aanvraag blijft wachten | Geen GitHub-sleutel in Vercel | De volgende geplande run neemt hem mee |

## Zelf onderzoeken
```bash
npm run collect -- --type=homepage_only --competitor=beter-bed --dry-run=true
npm run intelligence:status
```
Achter een proxy heeft Node `NODE_USE_ENV_PROXY=1` nodig. De scripts zetten dat zelf.
