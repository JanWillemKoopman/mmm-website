# Crawlstrategie

## Prioriteiten
| Prioriteit | Pagina's | Ritme |
|---|---|---|
| 1 | Homepage, belangrijkste aanbiedingen, actieve campagnepagina's | Bij iedere meting |
| 2 | Nieuwe en commerciële pagina's, belangrijke categorieën | Dagelijks |
| 3 | Advies, blog, inspiratie, keuzehulp, afspraak | Wekelijks of bij een signaal |
| 4 | Producten, winkels, service | Bij een signaal en via een steekproef |

Een signaal is een nieuwere datum in de sitemap, een verdwenen sitemapvermelding of een nieuwe link. De sitemapdatum is alleen een aanwijzing. Daarom loopt er altijd een steekproef mee die de langst niet gecontroleerde pagina's bezoekt.

## Standaardbudget per website en per run
60 pagina's, 150 verzoeken, 1,5 seconde tussen verzoeken, hooguit 2 tegelijk, 30 seconden per pagina, 2 herhalingen, 20 minuten looptijd, 12 schermafbeeldingen en 25 nieuwe pagina's. Aan te passen bij Instellingen. De code staat nooit meer dan twee gelijktijdige verzoeken of minder dan een halve seconde vertraging toe.

## Beleefd gedrag
- robots.txt wordt bij iedere run gelezen. Verboden adressen worden niet bezocht. Een opgegeven crawl-delay geldt.
- De collector maakt zich bekend als `WebsiteIntelligence/1.0`.
- Bij 429 geldt de gevraagde rust. Duurt die langer dan twee minuten, dan stopt de poging.
- Na drie weigeringen op rij stopt de meting van die website en krijgt hij de status geblokkeerd.
- Er worden geen CAPTCHA's opgelost, geen identiteiten nagebootst en geen omwegen gezocht.
- Pagina's worden met een gewoon verzoek opgehaald, met ETag en Last-Modified waar mogelijk. Een browser is er voor homepages, prioriteit 1 en websites die zonder JavaScript leeg zijn.

## Adressen
Trackingparameters, fragmenten en dubbele schuine strepen verdwijnen. Parameters die de inhoud bepalen blijven staan. Filters, sorteringen, zoekresultaten, kalenders en diepe paginering worden overgeslagen. Een canonical is een aanwijzing en wordt gecontroleerd voordat pagina's worden samengevoegd.

## Schermafbeeldingen
Desktop 1440 bij 1000 en mobiel 390 bij 844, Nederlands, Europe/Amsterdam, licht, zonder animaties. Cookiebanners krijgen de meest privacyvriendelijke keuze. Blijft er een overlay staan, dan wordt dat geregistreerd. Identieke beelden worden niet opnieuw opgeslagen.

## Bevindingen per website (december 2026)
| Website | Toegang | Bijzonderheden |
|---|---|---|
| Beter Bed | In orde | Ongeveer 2300 adressen in de sitemap. De hoogste korting staat alleen in de bannerafbeelding |
| Auping | In orde | Ongeveer 900 adressen. Alleen `/nl` wordt gevolgd |
| Swiss Sense | **Geblokkeerd** | Cloudflare geeft HTTP 403, ook op robots.txt. De monitor respecteert dat |

Swiss Sense is de eigen website. De beheerder daarvan kan de collector toelaten op de user agent. Tot die tijd ontbreekt de benchmark.

## Nieuwe website
Voeg hem toe bij Instellingen. De inventarisatie leest robots.txt, sitemap en navigatie en vormt de baseline. Wijkt de techniek af, stel dan bij de website selectors in voor cookiebanner, overlay of te negeren onderdelen.
