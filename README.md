# Werkt Mijn Marketing? — website (werktmijnmarketing.nl)

Een simpele statische website (HTML + CSS, geen build-stap).

- `index.html`: de landingspagina waar de bezoeker kiest: Directie, Marketing manager of Data specialist;
  daaronder de secties Voorbeeldrapportages en Over mij
- `voorbeeldrapportages.html`: voorlopige pagina ('binnenkort beschikbaar'); hier komen later de democases
- `doelgroep/`: één pagina per doelgroep; bovenaan een kop met de vraag van die rol
  - `data-specialist.html`: promotie van de open-source repository mmm-ai (github.com/JanWillemKoopman/mmm, branch `main`)
  - `marketing-manager.html`: redactionele longread voor de marketingmanager (budgetvraag, MMM, budgetscenario's, directie, prioriteit, briefing); alle bedragen zijn fictief
  - `directie.html`: nog in te vullen
- `css/style.css`: de gedeelde opmaak, kleuren staan bovenaan als variabelen
- `css/data-specialist.css`: opmaak die alleen de dataspecialistpagina gebruikt (verdiepingen, figuurkaarten, stappenplan)
- `css/marketing-manager.css`: opmaak die alleen de marketingmanagerpagina gebruikt (verdiepingen, campagnekalender, mengpaneel, notitie, briefing, de drie illustraties)
- `js/poster.js`: tik-feedback op mobiel en de overgang van kaart naar vervolgpagina
- `js/menu.js`: het menu op de doelgroeppagina's (knop rechtsboven, paneel dat van rechts binnenschuift), geanimeerd met Motion
- `js/mmm-demo-data.js`: echte uitvoer van het demomodel (weekreeksen, bijdragen, responscurves, cross-validation), gegenereerd uit `examples/demo-workspace/` van mmm-ai
- `js/ds-figuren.js`: op de dataspecialistpagina de verdiepingen (uitklappen, Escape, deeplinks), de figuren, inhoudsopgave, kopieerknop en geschiktheidscheck. Meetgebeurtenissen (`mmm_…`) gaan alleen naar `window.dataLayer` als die al bestaat; de site laadt zelf geen tracking
- `js/marketing-manager.js`: op de marketingmanagerpagina de verdiepingen (uitklappen, Escape, deeplinks), de inhoudsopgave, het mengpaneel met drie scenario's en de marge, en het kopiëren van de directienotitie en de briefing. Er wordt niets verstuurd, opgeslagen of gemeten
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
| `[tablet-\|mobiel-]marketingmanager-kop-papier.webp` | kop marketingmanager: het gescheurde vel (zonder tekst) per ontwerp |
| `[tablet-\|mobiel-]marketingmanager-kop-hand.webp` | kop marketingmanager: de hand aan het mengpaneel per ontwerp |
| `[tablet-\|mobiel-]directie-kop.webp` | kop directie: vel (zonder tekst), gele cirkel en weegschaal in één laag |
| `[tablet-\|mobiel-]dataspecialist-kop.webp` | kop dataspecialist: vel (zonder tekst) en de hand met het grafiekvel in één laag |
| `papier-kaart.webp` | dataspecialist: gescheurde papierrand rond de figuurkaarten (CSS `border-image`) |
| `hand-wijst.webp` | dataspecialist: wijzende hand naast de introductie (alleen vanaf 1024 px) |
| `marketing-incrementaliteit-{480,768,960}.webp` | marketingmanager, hoofdstuk 1: de kassa met gescheurde kassabon (transparant, uit een PNG van 1536 × 1024) |
| `marketing-budgetverantwoording-{480,768,960}.webp` | marketingmanager, hoofdstuk 4: handen die een rapport overdragen |
| `marketing-mmm-prioriteit-{480,768,960}.webp` | marketingmanager, hoofdstuk 5: hand met loep boven datadocumenten |
| `roze-textuur.webp`, `groen-textuur.webp`, `salie-textuur.webp` | naadloze tegels met de papierstructuur van de koppen |
| `voorbeeldrapportages.webp` | collage van papieren rapportages (homepage en `voorbeeldrapportages.html`); transparant, ca. 1:1 |
| `jan-willem-koopman.webp` | portretcollage bij Over mij; transparant, 1000 × 1040 |

De twee laatste zijn nog tijdelijk: de rapportages zijn uitgeknipt uit het conceptontwerp, het portret is een
placeholder. Vervang ze door een bestand met dezelfde naam en (bij voorkeur) dezelfde verhouding; wijkt de
verhouding af, pas dan `width` en `height` op de `<img>` in `index.html` aan.

De positie van elke laag staat in `css/style.css` (per rol `--x`, `--y`, `--w` in pixels van het bronbeeld),
net als het gebaar bij aanwijzen (`--mx`, `--my`).

De header van alle doelgroeppagina's en hun koppen volgen drie ontwerpen (mobiel 887, tablet 1086, desktop 1672 pixels breed);
alle maten staan als ontwerppixels in `css/style.css` onder "Doelgroeppagina's" en schalen mee met de paginabreedte.

Bekijken: open `index.html` in je browser, of zet GitHub Pages aan (Settings → Pages → branch `main`, map `/`).
De overgang tussen pagina's werkt alleen via een webserver (niet via `file://`), bijvoorbeeld `python3 -m http.server`.
