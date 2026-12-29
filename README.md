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

De berekening staat in `rekenmodel.js`, het scherm in `dashboard.js`. Start de tests met `npm test`.

Wat je invult blijft in je eigen browser. Zet geen echte bedragen in de code, want deze repository is openbaar.
