# Werkt Mijn Marketing? — website (werktmijnmarketing.nl)

Een simpele statische website (HTML + CSS, geen build-stap).

- `index.html`: de landingspagina waar de bezoeker kiest: Directie, Marketing manager of Data specialist;
  daaronder de secties Voorbeeldrapportages en Over mij
- `doelgroep/`: één pagina per doelgroep (nog in te vullen); bovenaan keert de gekozen poster terug
- `voorbeeldrapportages.html`: voorlopige pagina ('binnenkort beschikbaar'); hier komen later de democases
- `css/style.css`: alle opmaak, kleuren staan bovenaan als variabelen
- `js/poster.js`: tik-feedback op mobiel en de overgang van kaart naar vervolgpagina

## Beelden (`img/`)

Elke kaart is een papieren poster in twee lagen:

| Bestand | Wat |
| --- | --- |
| `<rol>-papier.webp` | de collage zonder het hoofdelement (papier eronder aangevuld) |
| `<rol>-laag.webp` | het uitgeknipte element met eigen schaduw: kijker, hand + oranje schuif, voorste ruitjesvel + hand |
| `mobiel-<rol>-…` | dezelfde twee lagen voor de mobiele (liggende) kaarten |
| `papier-<rol>.webp` | effen papier voor de kop van de vervolgpagina |
| `<rol>.webp`, `mobiel-<rol>.webp` | de oorspronkelijke collages (bronbeeld, niet meer gebruikt op de site) |
| `voorbeeldrapportages.webp` | collage van papieren rapportages (homepage en `voorbeeldrapportages.html`); transparant, ca. 1:1 |
| `jan-willem-koopman.webp` | portretcollage bij Over mij; transparant, 1000 × 1040 |

De twee laatste zijn nog tijdelijk: de rapportages zijn uitgeknipt uit het conceptontwerp, het portret is een
placeholder. Vervang ze door een bestand met dezelfde naam en (bij voorkeur) dezelfde verhouding; wijkt de
verhouding af, pas dan `width` en `height` op de `<img>` in `index.html` aan.

De positie van elke laag staat in `css/style.css` (per rol `--x`, `--y`, `--w` in pixels van het bronbeeld),
net als het gebaar bij aanwijzen (`--mx`, `--my`).

Bekijken: open `index.html` in je browser, of zet GitHub Pages aan (Settings → Pages → branch `main`, map `/`).
De overgang tussen pagina's werkt alleen via een webserver (niet via `file://`), bijvoorbeeld `python3 -m http.server`.
