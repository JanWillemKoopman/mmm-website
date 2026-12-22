# Campagnedetectie

## Van waarneming naar campagne
1. Kandidaten komen uit hero, actiebalk en promotieblokken op de homepage en uit actiepagina's.
2. Een kandidaat heeft een naam of een echte promotieclaim nodig. Een losse productdeal wordt geen campagne als er een genoemde campagne op dezelfde pagina staat.
3. De kandidaat krijgt een score tegen bekende campagnes van dezelfde website.

| Kenmerk | Gewicht |
|---|---|
| Naam of concept gelijk | 0,55 |
| Zelfde actiepagina | 0,30 |
| Zelfde percentage of bedrag | 0,10 elk |
| Zelfde einddatum | 0,10 |
| Boodschap lijkt | tot 0,10 |
| Zelfde categorie | 0,05 |

Vanaf 0,6 wordt gekoppeld. Tussen 0,4 en 0,6 beoordeelt Claude Code het. Twee verschillende namen komen nooit boven 0,55, ook niet op dezelfde actiepagina. De drempels staan bij Instellingen.

## Concept en periode
Een concept is de terugkerende naam, bijvoorbeeld Wintersale. Een campagne is een periode daarbinnen. Komt een beëindigde actie na meer dan dertig dagen terug, dan ontstaat een nieuwe periode bij hetzelfde concept. Jaartallen horen niet bij de conceptnaam.

## Status
- **Actief** zolang hij bij geldige controles zichtbaar is.
- **Mogelijk beëindigd** na twee geldige controles zonder waarneming.
- **Beëindigd** na vier.
- Een mislukte controle telt niet mee.
- **Verlengd** als eerst een einddatum is gezien en daarna een latere.
- In de baseline is de echte startdatum onbekend. Het dashboard laat dat zien.

## Claims
"Tot 40%", "40% op alle producten", "vanaf 40%", "€400", "tweede product 40%" en "40% op geselecteerde producten" worden apart vastgelegd. Doorgestreepte prijzen worden niet omgerekend naar een percentage.

## Corrigeren
Een beheerder kan toevoegen, wijzigen, samenvoegen, splitsen, koppelen en ontkoppelen. Gewijzigde velden worden vergrendeld. De geschiedenis toont wie of wat iets wijzigde.

## Bekende beperking
Kortingen die alleen in een afbeelding staan herkent de collector niet. De skill detect-campaigns leest de schermafbeelding en vult ze aan. De banner van Beter Bed met tot 50% korting is daar een voorbeeld van.
