# Spaarplan voor de kinderen

Interactief dashboard om te vergelijken wat spaargeld voor je kinderen wordt in ETF's, op een deposito of in een mix van beide. Alles staat per maand in een grafiek en een tabel.

## Openen

Open `index.html` in een browser. Er is geen installatie en geen server nodig.

## Wat je instelt

| Onderdeel | Instelling |
|---|---|
| Startbedrag | Apart voor ETF's en deposito, vanaf de huidige maand |
| Inleg per maand | Bedrag, verdeling over ETF's en deposito, jaarlijkse verhoging |
| Verwachting per jaar | Rendement op ETF's en rente op deposito, voor alle scenario's of voor een scenario |
| Inflatie | Percentage, aan of uit |
| Looptijd | Draaiknop van 1 tot 30 jaar |
| Kinderen | Naam, geboortemaand en de leeftijd waarop het geld vrijkomt |
| Doel | Doelbedrag, met de inleg die daarvoor nodig is |

Je kunt vier scenario's naast elkaar zetten.

## Hoe het rekent

- Een jaarpercentage wordt omgerekend naar een maandpercentage met samengestelde rente.
- Elke maand groeit eerst het bestaande geld. Daarna komt de inleg erbij.
- Met inflatie aan staat elk bedrag in euro's van de startmaand. Ook de inleg wordt dan teruggerekend.
- Belasting, fondskosten en schommelingen op de beurs tellen niet mee. De uitkomst is een rekenvoorbeeld en geen voorspelling.

## Gegevens

Wat je invult blijft in de opslag van je eigen browser. Zet geen echte bedragen in de code, want deze repository is openbaar.

## Bestanden

| Bestand | Inhoud |
|---|---|
| `rekenmodel.js` | De berekening, los van het scherm |
| `dashboard.js` | Grafieken, draaiknop en bediening |
| `stijl.css` | Vormgeving |
| `test/` | Tests voor het rekenmodel, start met `npm test` |
