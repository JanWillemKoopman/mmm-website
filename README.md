# Spaarplan

Eenvoudig dashboard dat per maand laat zien hoe spaargeld groeit in ETF's, op een deposito of verdeeld over beide.

Open `index.html` in een browser. Er is geen installatie en geen server nodig.

## Wat je instelt

- Startbedrag voor ETF's en voor deposito, vanaf deze maand
- Rendement op ETF's en rente op deposito per jaar
- Twee bedragen voor de inleg per maand en het deel daarvan dat naar ETF's gaat
- Inflatie, aan of uit
- Looptijd van 1 tot 30 jaar

De grafiek zet jouw verdeling naast alles in ETF's, alles op deposito en een bankrekening zonder rente. Een extra lijn toont jouw verdeling met het tweede bedrag. Onder de grafiek staan twee tabellen. De ene toont per scenario het verschil met die bankrekening in euro's en in procenten, de andere het verschil tussen de twee bedragen.

## Hoe het rekent

- Een jaarpercentage wordt omgerekend naar een maandpercentage met samengestelde rente.
- Elke maand groeit eerst het bestaande geld. Daarna komt de inleg erbij.
- Met inflatie aan staan de grafiek en de uitkomst in euro's van nu. Zelf ingelegd blijft het echte bedrag.
- Belasting, kosten en schommelingen op de beurs tellen niet mee.

## Hoe het beweegt

Elke instelling heeft één veer. Bij elk beeldje rekent `rekenmodel.js` met de stand van die veren alles opnieuw door. Bedragen, lijnen, assen en tabellen horen daardoor altijd bij elkaar. Staat alles stil, dan is de getoonde uitkomst exact de berekende uitkomst en draait er niets meer.

| Bestand | Taak |
|---|---|
| `rekenmodel.js` | De berekening, zonder scherm |
| `beweging.js` | Alle veren op één plek, de klok en de bewegende getallen |
| `schuif.js` | Schuifbalken en de schakelaar |
| `grafiek.js` | Lijnen, assen, namen en het venster met bedragen |
| `dashboard.js` | Verbindt instellingen, berekening en scherm |
| `motion.js` | De gebruikte onderdelen van [Motion](https://motion.dev), al gebundeld |

De snelheid van een beweging pas je aan in `VEER` bovenin `beweging.js`. Wie op zijn apparaat minder beweging heeft ingesteld ziet elke wijziging direct.

Start de tests met `npm test`. Een nieuwe versie van Motion bundel je met `npm install` en `npm run motion`. Voor gewoon gebruik is dat niet nodig.

Wat je invult blijft in je eigen browser. Zet geen echte bedragen in de code, want deze repository is openbaar.
