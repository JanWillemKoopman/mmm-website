# Plan: marketing-concurrentiedashboard voor Swiss Sense (Nederland)

Versie 2, 22 december 2026. Status: de gratis basis is gebouwd en de eerste analyse is gedraaid. Wat nog volgt, staat in hoofdstuk 11.

## 1. Kort samengevat

Een skill in Claude Code verzamelt en analyseert wat concurrenten van Swiss Sense in Nederland aan marketing doen: advertenties, social media, acties, prijzen, nieuwe pagina's, nieuwe producten en nieuwsbrieven. De skill slaat de analyse op in Supabase en het dashboard toont die direct. De marketingafdeling ziet in één tijdlijn welke campagnes lopen, wanneer ze begonnen en wanneer ze stoppen.

De belangrijkste keuzes:

1. **Alles is gratis.** Geen betaalde databronnen en geen Claude API. De analyse draait op het bestaande Claude-abonnement en de opslag past in het bestaande Supabase-abonnement.
2. **De campagne staat centraal, niet de databron.** Een advertentie, een nieuwe actiepagina en een Instagram-post over dezelfde actie worden samen één campagne met een start- en einddatum.
3. **Eerst de officiële bronnen.** Door Europese regels moeten Meta, Google, TikTok, Microsoft en Snapchat laten zien welke advertenties draaien. Dat is gratis en betrouwbaarder dan scrapen.
4. **Zo snel mogelijk beginnen met verzamelen.** Advertentiearchieven gaan terug in de tijd, maar websites nauwelijks. Wat we vandaag niet opslaan, is later meestal niet meer terug te halen.
5. **Altijd bewijs erbij.** Claude labelt en vat samen, en elke conclusie linkt naar de advertentie, de pagina of de screenshot.

> **Deze repo is openbaar, en dat blijft zo.** Code en plan zijn dus voor iedereen leesbaar. Verzamelde data, screenshots en sleutels komen daarom nooit in de repo, alleen in Supabase. Zie hoofdstuk 9.

## 2. Welke vragen moet het dashboard beantwoorden?

| Vraag van marketing | Waar het antwoord vandaan komt |
| --- | --- |
| Welke campagnes lopen er nu, en sinds wanneer? | Advertentiebibliotheken, actiepagina's, nieuwsbrieven, social |
| Wanneer stopt een actie? | Actievoorwaarden en kleine letters op de actiepagina |
| Lanceert iemand een nieuw product? | Nieuwe productpagina's, advertenties, merkregistraties |
| Welke nieuwe pagina's staan er op hun website? | Dagelijkse vergelijking van de sitemap |
| Op welke kanalen zetten ze druk? | Aantal actieve advertenties en bereik per kanaal |
| Welke boodschap en welke korting gebruiken ze? | Teksten en beelden, gelabeld door Claude |
| Wat werkt voor hen op social? | Posts die ver boven hun eigen gemiddelde scoren |
| Hoe staan wij ervoor ten opzichte van hen? | Swiss Sense wordt op dezelfde manier gemeten |

## 3. Welke concurrenten volgen we?

Dit is een voorstel. Swiss Sense moet de lijst bevestigen.

| Groep | Merken | Hoe intensief |
| --- | --- | --- |
| **A. Directe concurrenten** | Beter Bed, Auping, Emma, Tempur, M line | Alles, dagelijks |
| **B. Slaapmerken en specialisten** | Beddenreus, Matt Sleeps, Pullman, Eastborn, Boxspring.nl, Hästens | Website, advertenties en social |
| **C. Brede woonwinkels** | IKEA, JYSK, Leen Bakker, Kwantum, Goossens | Alleen slaapkamer en grote acties |
| **Referentie** | Swiss Sense zelf | Alles, dagelijks |

Start met groep A plus Swiss Sense. Groep B en C volgen zodra de basis goed werkt. Beter Bed en Beddenreus gebruiken dezelfde meetcontainer en dezelfde sitemap-opbouw. Behandel ze daarom als één groep met twee merken.

## 4. Wat ik vandaag al heb getest

Op 22 december 2026 heb ik een aantal bronnen echt opgevraagd. Dit kwam eruit.

**Lopende acties, automatisch van de websites gelezen**

| Merk | Gevonden actie | Einddatum op de pagina |
| --- | --- | --- |
| Emma | Feestdagen Sale, tot 50% korting | "loopt t/m 3 januari" |
| Matt Sleeps | Tot 45% korting op bedden en matrassen | "geldig t/m 31 december 2026" |
| M line | 50% op Iconic 3 en 4, 25% op Wave Pillow | "geldig t/m 29 december" |
| Tempur | Gratis kussen bij een matras | "1 december 2026 t/m 3 januari 2027" |
| Auping | "Uitgerust de kerst in" en DroomDeals, € 750 setvoordeel | "1 december t/m 30 december 2026" |
| Beter Bed | Korting op 36 van 48 bekeken producten | Per product, van 29 december 2026 tot 29 december 2027 |
| JYSK | Kerstuitverkoop, tot 60% | Niet onderzocht |

**Advertenties en video**

- **Microsoft/Bing:** de open API werkt zonder account of sleutel en geeft titel, tekst, prijs, beeld en landingspagina. Aantallen in de bibliotheek: Swiss Sense 375, Beter Bed 275, Emma (de Duitse GmbH, ook Franse advertenties) 132, Auping 103.
- **Beter Bed op Bing:** veel advertenties per plaats, zoals "Barendrecht Matras", met een link naar de winkelpagina. Lokale winkelpromotie is dus zichtbaar.
- **Beter Bed op YouTube:** drie "Retteketet"-video's van 11 september 2026 hebben samen ruim 5 miljoen weergaven. Vakblad MarketingTribune schreef al op 10 juni over de terugkeer van die slogan.
- **Snapchat:** de open API werkt. Zoeken op "Beter Bed" en "Swiss Sense" gaf niets. Zoeken op "Emma" gaf een advertentie die waarschijnlijk van een ander bedrijf is, dus resultaten moeten op adverteerder worden gefilterd.

**Websites**

| Merk | Pagina's in sitemap | Bruikbaarheid |
| --- | --- | --- |
| Beter Bed | 2.345 | Goed, met echte wijzigingsdatums |
| Auping | 921 | Goed, met echte wijzigingsdatums |
| Beddenreus | 888 | Goed, met echte wijzigingsdatums |
| Emma | 698 | Alleen nieuwe en verdwenen pagina's: alle datums staan op vandaag |
| M line | 496 | Alleen nieuwe en verdwenen pagina's: datums ontbreken bijna overal |
| Tempur | 166 (product, categorie, content) | Goed |
| Goossens | Geblokkeerd (403) | Niet omzeilen, wel volgen via advertenties en social |
| Swiss Sense | Geblokkeerd (403) | Eigen site: vraag IT om toegang of een productfeed |

Bij Beter Bed, Beddenreus, Emma, Tempur, M line en Boxspring.nl staan prijzen in leesbare vorm in de paginacode. Bij Auping vond ik die niet op de pagina's die ik bekeek.

## 5. De databronnen

### 5.1 Betaalde advertenties

| Platform | Wat we krijgen | Toegang | Beperking |
| --- | --- | --- | --- |
| **Meta** (Facebook, Instagram) | Alle advertenties in de EU: startdatum, looptijd, platform, bereik per land, leeftijd en geslacht, targeting | Gratis API. Iemand moet zijn identiteit bij Meta bevestigen en een app aanmaken | Geen budget. Beeld alleen via een voorbeeldlink |
| **Google** (Search, Shopping, YouTube, Display) | Per advertentie: eerste en laatste dag in Nederland, type, vertoningen als bandbreedte | Gratis dataset in Google BigQuery, tot 1 TB per maand | Geen tekst, beeld of landingspagina |
| **Microsoft/Bing** | Titel, tekst, prijs, beeld, landingspagina, eerste en laatste dag, vertoningen als bandbreedte | Open API, in gebruik | Kleiner kanaal. Landfilter nog controleren, dus voorlopig filteren op .nl-pagina's |
| **TikTok** | Eerste en laatste dag, targeting, bereik | API na aanvraag. TikTok noemt twee werkdagen voor beoordeling | Niet duidelijk of commercieel gebruik mag, dus vooraf navragen |
| **Snapchat** | Advertentie, type, status | Open API, getest | Zoeken op naam geeft verkeerde treffers |
| **Pinterest, LinkedIn** | Openbare bibliotheek op de website | Geen bruikbare API gevonden | Maandelijks met de hand |

**Zo komen we toch achter de inhoud van Google Ads.** De dataset van Google laat zien dát een advertentie draait, maar niet wat erin staat. We vullen dat gratis op twee manieren aan:

1. **Bing als spiegel.** Veel adverteerders kopiëren hun Google-campagnes naar Bing. De teksten daar geven dan een goede indicatie. Dit is een aanname die we per merk controleren.
2. **De eigen accounts van Swiss Sense.** Zie hieronder. Daarmee zien we ook wie op de merknaam biedt.

### 5.2 De eigen accounts van Swiss Sense

Google vertelt Swiss Sense al veel over de concurrentie. Een externe partij kan niet aan deze gegevens komen.

- **Merchant Center, concurrentiezichtbaarheid:** welke webwinkels in Google Shopping naast Swiss Sense staan, hoe vaak ze hoger staan en hoe zichtbaar ze zijn. Dit kan via een API, als het account aan de voorwaarden van Google voldoet.
- **Google Ads, veilinginzichten:** welke concurrenten op dezelfde zoekwoorden bieden en hoe vaak zij boven Swiss Sense staan. Google geeft dit niet vrij via de API. Oplossing: een periodieke export die we inlezen.
- **Search Console:** daalt het verkeer op een zoekwoord precies wanneer een concurrent een campagne start? Dan zien we het effect op Swiss Sense.

### 5.3 Social media (organisch)

| Kanaal | Aanpak | Wat we vastleggen |
| --- | --- | --- |
| **Instagram** | Officiële Business Discovery-koppeling, via het zakelijke Instagram-account van Swiss Sense | Volgers, aantal posts, likes, reacties en weergaven per post |
| **YouTube** | Openbare feed per kanaal (getest), later de YouTube-API | Nieuwe video's, datum, weergaven |
| **Facebook** | Eerst advertenties via Meta. Organische posts alleen na goedkeuring door Meta | Posts, reacties, delen |
| **TikTok** | Geen gratis officiële route voor organische posts gevonden. Alleen advertenties, via de TikTok-bibliotheek | Video's, weergaven, likes |
| **Pinterest, LinkedIn** | Lage prioriteit, maandelijks met de hand | Nieuwe borden, werkgeversnieuws |

**Wat we ermee doen:**

- **Uitschieters herkennen.** We vergelijken elke post met het gemiddelde van dat merk zelf. Een post met vijf keer zoveel weergaven als normaal is interessant.
- **Betaalde duw herkennen.** De weergaven van Instagram tellen ook betaalde weergaven mee. Veel weergaven met weinig reacties wijst vaak op advertentiebudget.
- **Labelen.** Claude benoemt per post het thema, product, aanbod, de toon en de vorm (reel, carrousel, foto).
- **Influencers volgen.** Meta heeft een aparte zoekfunctie voor betaalde samenwerkingen. TikTok toont commerciële content in zijn bibliotheek. Zo zien we met welke makers een merk werkt.

**Accounts die ik op de websites van concurrenten vond:**

| Merk | Instagram | Overig |
| --- | --- | --- |
| Beter Bed | `beter_bed` | Facebook `beterbed`, YouTube |
| Auping | `aupingnl` | Facebook `auping` |
| Emma | `emmasleepnl` | Facebook `Emma.Sleep.nl`, YouTube |
| Tempur | `tempurbenelux` | Facebook, Pinterest en YouTube `tempurbenelux` |
| M line | `mline_nl` | Facebook `MlineNederland`, TikTok `mline_nl`, YouTube `mlinenl` |
| Beddenreus | `beddenreus` | Facebook `beddenreus` |
| Matt Sleeps | `mattsleeps_com` | Facebook `Mattsleeps` |

### 5.4 Website, producten en prijzen

- **Nieuwe pagina's:** elke dag de sitemap vergelijken met gisteren. Nieuw, gewijzigd of verdwenen wordt een signaal.
- **Actiepagina's en homepage:** elke dag tekst en screenshot opslaan. Een nieuwe banner is vaak het eerste teken van een campagne.
- **Actievoorwaarden:** hier staan de exacte start- en einddatums.
- **Producten:** naam, prijs, van-prijs, voorraad en beoordeling. We volgen per merk de 30 tot 50 belangrijkste producten.
- **Productmatch:** Claude koppelt vergelijkbare producten aan het assortiment van Swiss Sense, waarna een mens de koppeling goedkeurt.

### 5.5 Nieuwsbrieven

Dit is een van de beste bronnen, en vaak vergeten. Merken mailen hun lijst vaak op de eerste dag van een actie.

We maken één mailadres per concurrent en schrijven ons gewoon in. Binnenkomende mails gaan automatisch naar de database. We zien dan onderwerpregels, verzendmomenten, aanbiedingen en de welkomstreeks.

### 5.6 Buiten de gebaande paden

| Idee | Wat het oplevert | Oordeel |
| --- | --- | --- |
| **Campagnenamen in advertentielinks** | Links bevatten vaak labels zoals `utm_campaign=`. Daarmee lees je de interne naam en opzet van een campagne | **Doen.** Nog niet getest |
| **Pagina's die te vroeg online staan** | M line heeft nu een pagina `/acties-dev/` in de openbare sitemap. Zo kun je een actie soms zien voordat hij begint | **Doen**, zit al in de sitemapcontrole |
| **Nieuwe meetpixels** | De openbare Google Tag Manager-code verraadt kanalen. Bij Emma staan verwijzingen naar TikTok, Snapchat, Reddit, Pinterest, Awin en Daisycon. Een nieuwe pixel kan een nieuw kanaal aankondigen | **Doen**, wekelijks. Bij Beter Bed is weinig te zien, dus afwezigheid bewijst niets |
| **Groei van het aantal reviews** | Meer reviews per week is een ruwe graadmeter voor verkoop | **Doen** |
| **Levertijden** | Langere levertijd kan wijzen op veel vraag, een kortere op voorraad die weg moet | **Doen** bij topproducten |
| **Merkregistraties (BOIP, EUIPO)** | Nieuwe productnamen worden soms al voor de lancering vastgelegd | **Doen**, maandelijks |
| **Zoekinteresse (Google Trends)** | Aandeel van elk merk in alle merkzoekopdrachten, een goede maat voor merkkracht | **Doen.** De API is nog beperkt toegankelijk |
| **Zichtbaarheid in AI-antwoorden** | Welk merk raden ChatGPT, Gemini en Claude aan bij "beste boxspring"? | **Doen**, maandelijks |
| **Nieuws en vakpers** | Google Nieuws-feed per merk (getest). Vindt ook uitbreidingen en bureauwissels | **Doen** |
| **Vacatures en nieuwe winkels** | Geeft richting en regio's van groei aan | **Later** |
| **Kortingscodes en affiliate-netwerken** | Acties met start- en einddatum | **Later**, kwaliteit wisselt |
| **Tv, radio en buitenreclame** | Niet gratis te meten | **Navragen** bij het mediabureau, bijvoorbeeld naar Nielsen-cijfers |
| **Nieuwe subdomeinen** | Getest bij Auping en Beter Bed: vrijwel alleen technische adressen | **Niet doen** |

## 6. Van losse signalen naar één campagne

```text
Bronnen           →  Signalen             →  Campagne              →  Actie
advertenties         "nieuwe pagina"         "Emma Feestdagen Sale"   melding
website              "40 nieuwe ads"         start, einde, kanalen    weekbriefing
social, mail         "nieuwe korting"        korting, producten       kalender
```

1. **Verzamelen.** Elke bron levert ruwe data, met tijdstip en bewijs.
2. **Vergelijken.** Gewone code bepaalt wat nieuw, veranderd of verdwenen is. Hier is geen AI voor nodig.
3. **Labelen.** Claude benoemt type, thema, product, korting, doelgroep en datums.
4. **Bundelen.** Signalen van hetzelfde merk met dezelfde actie en periode worden één campagne.
5. **Controleren.** Bij twijfel vraagt het dashboard een medewerker om te bevestigen. Die correcties verbeteren de herkenning.

**Elke start- en einddatum krijgt een zekerheidslabel:**

| Label | Betekenis |
| --- | --- |
| **Bevestigd** | De datum staat letterlijk op de pagina of in de voorwaarden |
| **Gemeten** | Het advertentieplatform geeft de datum door |
| **Gezien** | De eerste dag dat wij het zagen. De echte start kan eerder zijn |

**Budget blijft een schatting.** Geen enkel platform geeft het budget van gewone commerciële advertenties vrij. We kunnen met bereik en een gemiddelde prijs per duizend vertoningen een bandbreedte berekenen. Die tonen we altijd als schatting en nooit als feit.

## 7. Het dashboard

| Tabblad | Wat je ziet | Stand |
| --- | --- | --- |
| **Overzicht** | De belangrijkste conclusies met bewijs, adviezen, lopende campagnes en een profiel per concurrent | Klaar |
| **Campagnes** | Tijdlijn per concurrent, met start, einde en hoe zeker die datums zijn | Klaar |
| **Advertenties** | Alle advertenties, te filteren op merk en tekst en te sorteren op looptijd | Klaar voor Bing. Meta werkt zodra er een token is |
| **Website** | Nieuwe, gewijzigde en verdwenen pagina's | Klaar, wordt gevuld vanaf de tweede meting |
| **Prijzen** | Prijswijzigingen en hoelang kortingen nog lopen | Klaar |
| **Video en nieuws** | YouTube-video's met weergaven en nieuwsberichten | Klaar |
| **Bronnen** | Of elke bron vandaag goed heeft gewerkt | Klaar |
| **Social** | Posts, groei en uitschieters op Instagram | Later, zie hoofdstuk 11 |

Eerdere analyses blijven bewaard en zijn bovenaan te kiezen.

**Handige aanwijzing:** een advertentie die al maanden draait, werkt waarschijnlijk goed. Sorteren op looptijd geeft dus snel de sterkste advertenties van een concurrent.

## 8. Techniek

```text
/concurrentie-analyse in Claude Code
   1. verzamelen     verzamel.py      websites, Bing, YouTube, nieuws, prijzen
   2. opslaan        opslaan.py       ruwe data naar Supabase
   3. analyseren     Claude zelf      campagnes, conclusies, adviezen
   4. opslaan        opslaan.py       analyse, na controle op bewijs en datums
   5. tonen          dashboard/       leest de laatste analyse uit Supabase
```

| Onderdeel | Waar |
| --- | --- |
| De skill met alle werkafspraken | `.claude/skills/concurrentie-analyse/SKILL.md` |
| Verzamelen, zonder extra pakketten | `concurrentie-dashboard/verzamel/` |
| Merken en bronadressen | `concurrentie-dashboard/verzamel/merken.json` |
| Database | `concurrentie-dashboard/database/schema.sql`, schema `concurrentie` in Supabase |
| Dashboard, gewone HTML zonder build-stap | `concurrentie-dashboard/dashboard/` |

**Afspraken**

- **Gewone code vergelijkt, Claude duidt.** Wat nieuw, gewijzigd of verdwenen is, bepaalt de database. Claude bundelt en legt uit.
- **Een eigen schema.** Het project deelt een Supabase-database met andere projecten, maar raakt die niet aan. Een apart Supabase-project kost ongeveer $10 per maand en valt daarom af.
- **Lezen met een toegangscode.** De database geeft zonder geldige code niets terug. Alleen de versleutelde vorm van de code wordt bewaard.
- **Schrijven met de geheime sleutel.** Die staat nooit in de code.
- **Een kapotte bron mag nooit lijken op "geen activiteit".** Daarom is er een tabblad met de status per bron.

**Zelf draaien**

1. Open een sessie in Claude Code op deze repo, op een branch waar de skill in staat.
2. Typ `/concurrentie-analyse`.
3. Open het dashboard en kies bovenaan de nieuwste analyse.

Buiten deze cloudomgeving is de omgevingsvariabele `SUPABASE_SECRET_KEY` nodig om op te slaan.

## 9. Repo en veiligheid

Dit project staat in de repo `mmm-website`, in de eigen map `concurrentie-dashboard/`. De bestaande website blijft ongewijzigd. De repo blijft openbaar (besloten op 22 december 2026).

1. **Data blijft buiten de repo.** Verzamelde gegevens, analyses en toegangscodes staan alleen in Supabase. De werkmap `verzamel/uitvoer/` wordt door git genegeerd.
2. **Wel zichtbaar:** de code, dit plan en de lijst met gevolgde merken. Dat Swiss Sense deze merken volgt, is dus voor iedereen te lezen.
3. **Een code delen is toegang geven.** Is een code uitgelekt, verwijder dan de regel uit `concurrentie.toegang` en maak een nieuwe.

## 10. Spelregels en privacy

Openbare informatie over concurrenten verzamelen mag in principe, maar niet onbeperkt. Laat een jurist dit hoofdstuk nakijken voordat het dashboard live gaat.

- **Respecteer robots.txt** en vraag pagina's rustig op, één keer per dag.
- **Omzeil geen blokkades.** Geeft een site 403 of 429, dan gebruiken we andere bronnen.
- **Neem geen hele catalogus over.** Een databank kan beschermd zijn. Volg een selectie van producten.
- **Bewaar geen persoonsgegevens.** Geen namen van mensen die reageren of reviews schrijven, alleen aantallen. Voor influencers bepalen we vooraf wat nodig is.
- **Gebruik beelden alleen intern.** Advertenties en foto's zijn auteursrechtelijk beschermd.
- **Gebruik alleen openbare informatie.** Zet geen vertrouwelijke cijfers van Swiss Sense in de analyse.
- **Lees de voorwaarden per platform**, vooral voor het bewaren van advertentiebeelden van Meta.

## 11. Bouwfases

| Fase | Wat | Stand |
| --- | --- | --- |
| **1. Basis** | Skill, database, dashboard, websites, prijzen, Bing, YouTube en nieuws voor groep A | Klaar |
| **2. Vast ritme** | De skill draait op een vast moment, bijvoorbeeld elke maandag, als geplande taak in Claude Code | Kan direct |
| **3. Meta** | Advertenties op Facebook en Instagram | De code staat klaar maar is nog niet getest. Wacht op een gratis token |
| **4. Google en Instagram** | Google-advertenties via BigQuery, Instagram via Business Discovery | Wacht op gratis accounts |
| **5. Uitbreiden** | Nieuwsbrieven, groep B en C, overige ideeën uit 5.6 | Per bron beslissen |

De toegang duurt langer dan de bouw. Vraag Meta daarom als eerste aan.

**Wat gaat er terug in de tijd?**

| Bron | Geschiedenis |
| --- | --- |
| Meta, TikTok | Ongeveer een jaar |
| Google-advertenties | Vertoningen vanaf maart 2023 |
| Websites, prijzen, nieuwsbrieven | Vrijwel geen. Het Internet Archive heeft losse momentopnames van homepages |

Een jaar aan Meta- en Google-data betekent dat we ook de afgelopen Black Friday direct kunnen analyseren.

**Later: koppeling met marketing mix modelling.** De reclamedruk en kortingen van concurrenten kunnen als variabele in een MMM-model voor Swiss Sense. Zo wordt zichtbaar of een omzetdaling komt door de eigen campagnes of door een actie van Beter Bed.

## 12. Kosten

| Onderdeel | Extra kosten | Toelichting |
| --- | --- | --- |
| Claude | $0 | De skill draait op het bestaande Claude-abonnement en telt mee voor de gebruikslimiet |
| Supabase | $0 | Eigen schema in een bestaand project |
| Vercel | $0 | Het dashboard is een gewone statische pagina. Het gratis Hobby-abonnement is alleen voor niet-commercieel gebruik, dus controleer welk abonnement je hebt |
| Bing, YouTube, nieuws, websites | $0 | Openbaar |
| Meta, Google, Instagram | $0 | Binnen de gratis limieten, wel een account nodig |

**Wat we daarvoor inleveren:** geen dagelijkse controle van Google-zoekresultaten, geen gewone TikTok- en Facebook-posts en geen tv- en radiocijfers. Daarvoor bestaan alleen betaalde diensten.

## 13. Risico's

| Risico | Wat we doen |
| --- | --- |
| Een site verandert en de meting stopt | Status per bron in het dashboard. De skill noemt wat niet is gelukt |
| Claude trekt een verkeerde conclusie | Elke campagne heeft een bewijslink. Zonder bewijs wordt de analyse niet opgeslagen |
| Meta of TikTok weigert toegang | Openbare bibliotheek wekelijks met de hand |
| Te veel data, te weinig inzicht | Het tabblad Overzicht is het hoofdproduct: hooguit zeven punten |
| Niemand gebruikt het | Eén eigenaar bij marketing en een vast moment in het maandagoverleg |

## 14. Wat ik van jullie nodig heb

1. **Lijst met concurrenten:** klopt groep A? M line en Beter Bed horen bij dezelfde groep.
2. **Meta:** wie bevestigt zijn of haar identiteit voor de gratis advertentie-API?
3. **Toegang bij Swiss Sense, met leesrechten:** Merchant Center, Google Ads en het Instagram-account.
4. **Ritme:** elke dag, of elke maandag?

**Mijn advies:** draai de skill minstens elke week. Nieuwe pagina's en prijswijzigingen worden pas zichtbaar door te vergelijken.

## 15. Bronnen en wat nog niet zeker is

**Officiële documentatie**

- [Meta Ad Library API](https://developers.facebook.com/docs/graph-api/reference/ads_archive/) en de [velden per advertentie](https://developers.facebook.com/docs/marketing-api/reference/archived-ad/)
- [Instagram Business Discovery](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery)
- [Beschrijving van de Google-advertentiedataset](https://storage.googleapis.com/ads-transparency-center/api-data/README.txt)
- [Google Merchant Center, concurrentiezichtbaarheid](https://developers.google.com/merchant/api/guides/reports/explore-competitive-landscape)
- [TikTok Commercial Content API](https://developers.tiktok.com/products/commercial-content-api)
- [Snapchat Ads Gallery API](https://developers.snap.com/marketing-api/Ads-Gallery-Api/Introduction)
- [Microsoft Ad Library](https://adlibrary.ads.microsoft.com)
- [Google Trends API](https://developers.google.com/search/apis/trends)
- [Supabase-prijzen](https://supabase.com/pricing)

**Nog te controleren**

- De koppelingen met Meta, Google, TikTok en Instagram heb ik niet zelf getest, omdat daar een account voor nodig is. Wat hier staat, komt uit hun documentatie. Voor twee punten bij Meta vond ik alleen andere bronnen: de identiteitscontrole en de bewaartermijn van een jaar.
- Dat veilinginzichten niet via de Google Ads API beschikbaar zijn, blijkt uit forumantwoorden tot en met december 2025.
- De websitetest was een steekproef van enkele pagina's per merk. "Niet gevonden" betekent niet dat het er niet is.
- Marktaandelen van de concurrenten heb ik niet gevonden. De indeling in groepen is mijn inschatting.
