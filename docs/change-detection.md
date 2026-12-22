# Wijzigingsdetectie

## Niveau 1, technisch
De zichtbare inhoud wordt genormaliseerd en gehasht. Vooraf verdwijnen scripts, cookiemeldingen, sessiecodes, trackingparameters, jaartallen bij copyright, reviewtellers en de cijfers van aftelklokken. Dat er een aftelklok staat blijft bewaard. Een andere actiedatum blijft een wijziging.

## Niveau 2, inhoudelijk
Is de hash anders, dan vergelijkt de collector titel, metabeschrijving, koppen, tekst, claims, secties, menu, knoppen, bestemmingen, beelden en conversie-elementen. Secties worden gekoppeld op sleutel, inhoud en overeenkomst. Een blok telt pas als verplaatst als het minstens twee plaatsen verschuift ten opzichte van blokken die in beide versies staan.

## Niveau 3, relevantie
| Relevantie | Voorbeelden |
|---|---|
| Hoog | Nieuwe, verlengde of beëindigde campagne, andere kortingsclaim, andere hero, nieuwe productcategorie in het menu |
| Gemiddeld | Andere banner, nieuwe sectie, gewijzigde voorwaarden, nieuwe inhoudelijke pagina |
| Laag | Metabeschrijving, kleine tekstwijziging, nieuwe productpagina |

Claude Code en een beheerder kunnen de relevantie aanpassen. Een handmatig oordeel blijft staan.

## Groeperen
Alle verschillen van een pagina in een run vormen een groep in `wi_change_groups`. De losse wijzigingen staan eronder. Een unieke sleutel voorkomt dezelfde melding bij een herhaalde run.

## Varianten
Komt een eerdere inhoud terug, dan is de uitkomst `known_variant` en ontstaat er geen gewone melding. Een onzekere wijziging krijgt het label mogelijke variant.

## Verdwenen pagina's
| Waarneming | Gevolg |
|---|---|
| Niet meer in de sitemap | Extra controle, geen melding |
| Time-out, 403, 429 of serverfout | Tijdelijk, telt niet mee |
| 404 of 410 | Pas na een tweede geldige controle met minstens zes uur ertussen is de pagina verwijderd |
| Sitemap defect of plots veel kleiner | Geen enkele pagina telt als verdwenen |

Een plotselinge massa onbekende adressen wordt gezien als een nieuwe sitemap en als bestaande pagina's opgenomen.

## Beeld
Twee beelden van hetzelfde apparaat worden gecorrigeerd voor kleine verschuivingen en lengteverschil en daarna per pixel vergeleken. De score is het aandeel gewijzigd oppervlak. Onder 0,4% geldt een beeld als gelijk. Vanaf 3% telt het verschil als zichtbaar. Een beeldverschil zonder inhoudelijke wijziging leidt hooguit tot `image_changed`.
