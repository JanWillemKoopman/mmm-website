# Werkt Mijn Marketing? — website (werktmijnmarketing.nl)

Een simpele statische website (HTML + CSS, geen build-stap).

- `index.html`: de landingspagina waar de bezoeker kiest: Directie, Marketing manager of Data specialist;
  daaronder de secties Voorbeeldrapportages en Over mij
- `voorbeeldrapportages.html`: voorlopige pagina ('binnenkort beschikbaar'); hier komen later de democases
- `doelgroep/`: één pagina per doelgroep; bovenaan een kop met de vraag van die rol
  - `data-specialist.html`: promotie van de open-source repository mmm-ai (github.com/JanWillemKoopman/mmm, branch `main`)
  - `marketing-manager.html`: vakartikel voor de marketingmanager met één doorlopend rekenvoorbeeld (een fictieve woonwinkel van € 8 miljoen omzet en € 1 miljoen media), in drie delen: terugkijken, begrijpen en vooruitkijken. Vijf hoofdfiguren: omzet per week over 104 weken (gestapelde vlakken met basisomzet, vier mediakanalen, prijsacties, geboekte omzet, seizoenseffect en de jaarverdeling; inline SVG met een aparte mobiele opbouw), rendement per kanaal, twee responscurves, het verloop van een campagne en de budgetvergelijking (de enige interactieve figuur, met statische versie zonder JavaScript). Twee extra figuren staan in uitklapvragen; vier uitklapvragen in totaal (native details/summary). Elk kanaal heeft op de hele pagina dezelfde kleur. Alle bedragen zijn fictief. Er is nog geen publieke contactroute: in de afsluiting staat een kant-en-klare knop als HTML-commentaar (`CONTACTADRES` vervangen)
  - `directie.html`: nog in te vullen
- `css/style.css`: de gedeelde opmaak, kleuren staan bovenaan als variabelen; ook het desktopraster (vanaf 1024px) dat de drie doelgroeppagina's delen, met de breedtes in de variabelen `--l-…` (leeskolom 720px, breed 920px, maximaal 1120px)
- `css/data-specialist.css`: opmaak die alleen de dataspecialistpagina gebruikt (verdiepingen, figuurkaarten, stappenplan); vanaf 1024px één desktopraster met benoemde kolommen (leeskolom 720px, introductie 820px, brede verdiepingen 920px, platen 1120px) op basis van de `--l-…`-variabelen uit `style.css`
- `css/marketing-manager.css`: opmaak die alleen de marketingmanagerpagina gebruikt, alles onder `main.mm`: leeskolom 660px, figuren 920px, budgetvergelijking 980px en de weekgrafiek tot 1120px (variabelen `--mm-…` op `.rolpagina--mm`); de weekgrafiek wisselt via een container query naar de mobiele SVG als de figuur 860px of smaller is
- `css/directie.css`: opmaak die alleen de directiepagina gebruikt; vanaf 1024px hetzelfde desktopraster, met de tabel op 920px
- `js/marketing-manager.js`: op de marketingmanagerpagina de budgetvergelijking (drie knoppen met aria-pressed) en de weekdetails bij de weekgrafiek (aanwijzen, tikken, pijltjestoetsen, Escape)
- `js/poster.js`: tik-feedback op mobiel en de overgang van kaart naar vervolgpagina
- `js/menu.js`: het menu op de doelgroeppagina's (knop rechtsboven, paneel dat van rechts binnenschuift), geanimeerd met Motion
- `js/mmm-demo-data.js`: echte uitvoer van het demomodel (weekreeksen, bijdragen, responscurves, cross-validation), gegenereerd uit `examples/demo-workspace/` van mmm-ai
- `js/ds-figuren.js`: op de dataspecialistpagina de verdiepingen (uitklappen, Escape, deeplinks), de figuren, inhoudsopgave, kopieerknop en geschiktheidscheck. Meetgebeurtenissen (`mmm_…`) gaan alleen naar `window.dataLayer` als die al bestaat; de site laadt zelf geen tracking
- `img/bron/marketing-manager-weekomzet.json`: de 104 weekrecords van de weekgrafiek (trend + seizoen = basis; basis + kanalen + prijsacties = geschat; geschat + afwijking = geboekt; huidig jaar samen € 8.000.000). Dezelfde data staat ingesloten in de pagina
- `img/bron/marketing-manager-rekenvoorbeeld.json`: de vaste bedragen van de budgetvergelijking en de rekenregel
- `img/bron/marketing-manager-model.py`: het rekenmodel van de vorige versie van de marketingmanagerpagina; niet meer gebruikt door de huidige pagina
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
| `marketing-omzet.webp`, `marketing-munt.webp`, `marketing-rapport.webp` | marketingmanager: illustraties bij Media Mix Modeling, de volgende euro en de afsluiting (627 px breed, transparant) |
| `marketing-kassa.webp` | illustratie van de vorige marketingmanagerpagina; niet meer in gebruik |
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
