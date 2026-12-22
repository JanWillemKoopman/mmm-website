# Beslissingen

| Datum | Keuze | Reden |
|---|---|---|
| 2026-12-22 | Bestaand Supabase-project met voorvoegsel `wi_` | Keuze van de eigenaar. Een eigen project kost extra |
| 2026-12-22 | Bestaand Vercel-project | Keuze van de eigenaar |
| 2026-12-22 | Toegang via profiel, los van het account | Het project heeft accounts van andere applicaties |
| 2026-12-22 | Eigen sleutels voor collector en analist in plaats van de service role-sleutel | Die sleutel zou ook toegang geven tot de andere applicaties |
| 2026-12-22 | `change_evidence` is een veld in plaats van een tabel | Bewijs wordt altijd samen met de wijziging gelezen |
| 2026-12-22 | Weekcijfers zijn een view | Volgen direct uit de dagcijfers en kunnen niet uit de pas lopen |
| 2026-12-22 | Gemiste en geblokkeerde metingen zijn onbekend, geen nul | Anders lijkt een storing op minder promotie |
| 2026-12-22 | Twee verschillende campagnenamen worden nooit automatisch gekoppeld | Een aanbiedingenpagina wordt voor opeenvolgende acties hergebruikt |
| 2026-12-22 | Blokkade van Swiss Sense wordt gerespecteerd | Omzeilen is niet toegestaan en niet nodig voor de eigen website |
| 2026-12-22 | Schermtests draaien op een lokale vervanger van Supabase | Testgegevens komen zo nooit bij echte waarnemingen |
| 2026-12-22 | `parse5` en `css-what` vastgezet via `overrides` | Verhelpt bekende kwetsbaarheden. De extractie van opgeslagen pagina's van Beter Bed en Auping bleef gelijk |
