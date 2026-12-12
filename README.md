# Werkt Mijn Marketing? — website (werktmijnmarketing.nl)

Een simpele statische website (HTML + CSS, geen build-stap).

- `index.html`: de landingspagina waar de bezoeker kiest: Directie, Marketing manager of Data specialist
- `doelgroep/`: één pagina per doelgroep; bovenaan keert de gekozen poster terug
  - `data-specialist.html`: promotie van de open-source repository mmm-ai (github.com/JanWillemKoopman/mmm, branch `main`); directie en marketingmanager zijn nog in te vullen
- `css/style.css`: alle opmaak, kleuren staan bovenaan als variabelen
- `js/poster.js`: tik-feedback op mobiel en de overgang van kaart naar vervolgpagina
- `js/interval.js`: de intervalgrafiek op de dataspecialistpagina (getallen uit `examples/demo-workspace/` van mmm-ai, run `2026-12-06_final_alldata`)

## Beelden (`img/`)

Elke kaart is een papieren poster in twee lagen:

| Bestand | Wat |
| --- | --- |
| `<rol>-papier.webp` | de collage zonder het hoofdelement (papier eronder aangevuld) |
| `<rol>-laag.webp` | het uitgeknipte element met eigen schaduw: kijker, hand + oranje schuif, voorste ruitjesvel + hand |
| `mobiel-<rol>-…` | dezelfde twee lagen voor de mobiele (liggende) kaarten |
| `papier-<rol>.webp` | effen papier voor de kop van de vervolgpagina |
| `<rol>.webp`, `mobiel-<rol>.webp` | de oorspronkelijke collages (bronbeeld, niet meer gebruikt op de site) |

De positie van elke laag staat in `css/style.css` (per rol `--x`, `--y`, `--w` in pixels van het bronbeeld),
net als het gebaar bij aanwijzen (`--mx`, `--my`).

Bekijken: open `index.html` in je browser, of zet GitHub Pages aan (Settings → Pages → branch `main`, map `/`).
De overgang tussen pagina's werkt alleen via een webserver (niet via `file://`), bijvoorbeeld `python3 -m http.server`.
