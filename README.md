# Werkt Mijn Marketing? — website (werktmijnmarketing.nl)

Een simpele statische website (HTML + CSS, geen build-stap).

- `index.html`: de landingspagina waar de bezoeker kiest: Directie, Marketing manager of Data specialist;
  daaronder de secties Voorbeeldrapportages en Over mij
- `voorbeeldrapportages.html`: voorlopige pagina ('binnenkort beschikbaar'); hier komen later de democases
- `doelgroep/`: één pagina per doelgroep; bovenaan een kop met de vraag van die rol
  - `data-specialist.html`: promotie van de open-source repository mmm-ai (github.com/JanWillemKoopman/mmm, branch `main`)
  - `marketing-manager.html`: vakartikel voor de marketingmanager met één doorlopend rekenvoorbeeld (een fictieve woonwinkel), in drie delen: terugkijken, begrijpen en vooruitkijken. Vijf figuren in HTML, CSS en SVG, één interactieve vergelijking van drie budgetplannen en vijf uitklapvragen (native details/summary); alle bedragen zijn fictief
  - `directie.html`: nog in te vullen
- `css/style.css`: de gedeelde opmaak, kleuren staan bovenaan als variabelen; ook het desktopraster (vanaf 1024px) dat de drie doelgroeppagina's delen, met de breedtes in de variabelen `--l-…` (leeskolom 720px, breed 920px, maximaal 1120px)
- `css/data-specialist.css`: opmaak die alleen de dataspecialistpagina gebruikt (verdiepingen, figuurkaarten, stappenplan); vanaf 1024px één desktopraster met benoemde kolommen (leeskolom 720px, introductie 820px, brede verdiepingen 920px, platen 1120px) op basis van de `--l-…`-variabelen uit `style.css`
- `css/marketing-manager.css`: opmaak die alleen de marketingmanagerpagina gebruikt: één leeskolom van 660px, figuren tot 900px en de budgetvergelijking tot 1000px (variabelen `--mm-…` op `.rolpagina--mm`), de vijf figuren, het donkere mengpaneel, de teamrijen en de uitklapvragen
- `css/directie.css`: opmaak die alleen de directiepagina gebruikt; vanaf 1024px hetzelfde desktopraster, met de tabel op 920px
- `js/poster.js`: tik-feedback op mobiel en de overgang van kaart naar vervolgpagina
- `js/menu.js`: het menu op de doelgroeppagina's (knop rechtsboven, paneel dat van rechts binnenschuift), geanimeerd met Motion
- `js/mmm-demo-data.js`: echte uitvoer van het demomodel (weekreeksen, bijdragen, responscurves, cross-validation), gegenereerd uit `examples/demo-workspace/` van mmm-ai
- `js/ds-figuren.js`: op de dataspecialistpagina de verdiepingen (uitklappen, Escape, deeplinks), de figuren, inhoudsopgave, kopieerknop en geschiktheidscheck. Meetgebeurtenissen (`mmm_…`) gaan alleen naar `window.dataLayer` als die al bestaat; de site laadt zelf geen tracking
- `js/marketing-manager.js`: op de marketingmanagerpagina alleen de vergelijking van drie budgetplannen (native radiogroep, uitkomst via `aria-live`). Zonder JavaScript toont de figuur de drie plannen als opsomming. Er wordt niets verstuurd, opgeslagen of gemeten
- `downloads/`: demodata en invultemplate (CSV en Excel) voor de dataspecialistpagina
- `js/vendor/motion-mini.js`: Motion 15 (motion.dev, MIT), alleen `animate`, `spring` en `stagger`

## Beelden (`img/`)

Elke kaart is een papieren poster in twee lagen:

| Bestand | Wat |
| --- | --- |
| `<rol>-papier.webp` | de collage zonder het hoofdelement (papier eronder aangevuld) |
| `<rol>-laag.webp` | het uitgeknipte element met eigen schaduw: kijker, hand + oranje schuif, voorste ruitjesvel + hand |
| `mobiel-<rol>-…` | dezelfde twee lagen voor de mobiele (liggende) kaarten |
| `<rol>.webp`, `mobiel-<rol>.webp` | de oorspronkelijke collages (bronbeeld, niet meer gebruikt op de site) |
| `papier-kaart.webp` | dataspecialist: gescheurde papierrand rond de figuurkaarten (CSS `border-image`) |
| `hand-wijst.webp` | dataspecialist: wijzende hand naast de introductie (alleen vanaf 1024 px) |
| `marketing-kassa.webp` | marketingmanager: kleine kassa bij de alinea over marge (240 × 240, transparant) |
| `marketing-team-{zoeken,social,merk,email,content,campagne,radio}.webp` | marketingmanager: de zeven teamvragen (176 × 176, transparant) |
| `marketing-incrementaliteit-…`, `marketing-budgetverantwoording-…`, `marketing-mmm-prioriteit-…` | illustraties van de vorige marketingmanagerpagina; niet meer in gebruik |
| `kop-dataspecialist[-647].webp`, `kop-marketingmanager[-746].webp`, `kop-directie[-723].webp` | collage in de kop van elke doelgroeppagina, met de gekleurde papierstrook (transparant; uitgesneden uit de mobiele ontwerpen, het bestand zonder getal is 2× vergroot) |
| `salie-textuur.webp` | naadloze tegel met papierstructuur (platen op de dataspecialistpagina) |
| `voorbeeldrapportages.webp` | collage van papieren rapportages (homepage en `voorbeeldrapportages.html`); transparant, ca. 1:1 |
| `jan-willem-koopman.webp` | portretcollage bij Over mij; transparant, 1000 × 1040 |

De twee laatste zijn nog tijdelijk: de rapportages zijn uitgeknipt uit het conceptontwerp, het portret is een
placeholder. Vervang ze door een bestand met dezelfde naam en (bij voorkeur) dezelfde verhouding; wijkt de
verhouding af, pas dan `width` en `height` op de `<img>` in `index.html` aan.

De positie van elke laag staat in `css/style.css` (per rol `--x`, `--y`, `--w` in pixels van het bronbeeld),
net als het gebaar bij aanwijzen (`--mx`, `--my`).

De merkbalk en de kop van de doelgroeppagina's delen één opmaak in `css/style.css` onder "Doelgroeppagina's — merkbalk en kop":
op de telefoon alles onder elkaar, vanaf een kop van 640 px breed tekst links en de collage rechts. De zijmarges volgen
per pagina de artikelkolom (`--kop-breed`, `--kop-pad` op `.rolpagina`).

Bekijken: open `index.html` in je browser, of zet GitHub Pages aan (Settings → Pages → branch `main`, map `/`).
De overgang tussen pagina's werkt alleen via een webserver (niet via `file://`), bijvoorbeeld `python3 -m http.server`.
