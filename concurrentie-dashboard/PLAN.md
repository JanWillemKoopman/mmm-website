# Plan: marketing-concurrentiedashboard voor Swiss Sense (Nederland)

Versie 1, 22 december 2026. Status: voorstel, er is nog niets gebouwd.

## 1. Kort samengevat

We bouwen een dashboard dat elke dag vastlegt wat concurrenten van Swiss Sense in Nederland aan marketing doen: advertenties, social media, acties, prijzen, nieuwe pagina's, nieuwe producten en nieuwsbrieven. De marketingafdeling ziet in één tijdlijn welke campagnes lopen, wanneer ze begonnen en wanneer ze stoppen.

De belangrijkste keuzes:

1. **De campagne staat centraal, niet de databron.** Een advertentie, een nieuwe actiepagina en een Instagram-post over dezelfde actie worden samen één campagne met een start- en einddatum.
2. **Eerst de officiële bronnen.** Door Europese regels moeten Meta, Google, TikTok, Microsoft en Snapchat laten zien welke advertenties draaien. Dat is gratis en betrouwbaarder dan scrapen.
3. **Zo snel mogelijk beginnen met verzamelen.** Advertentiearchieven gaan terug in de tijd, maar websites nauwelijks. Wat we vandaag niet opslaan, is later meestal niet meer terug te halen.
4. **Altijd bewijs erbij.** Claude labelt en vat samen, en elke conclusie linkt naar de advertentie, de pagina of de screenshot.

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
| M line | 50% op Iconic 3 en 4, 25% op Wave Pillow | Niet gevonden |
| Tempur | Tot 50% op geselecteerde matrassen | Niet gevonden |
| Auping | "Uitgerust de kerst in" en DroomDeals, € 750 setvoordeel | Niet gevonden |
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
| **Microsoft/Bing** | Titel, tekst, prijs, beeld, landingspagina | Open API, getest | Kleiner kanaal. Landfilter nog controleren, dus voorlopig filteren op .nl-pagina's |
| **TikTok** | Eerste en laatste dag, targeting, bereik | API na aanvraag. TikTok noemt twee werkdagen voor beoordeling | Niet duidelijk of commercieel gebruik mag, dus vooraf navragen |
| **Snapchat** | Advertentie, type, status | Open API, getest | Zoeken op naam geeft verkeerde treffers |
| **Pinterest, LinkedIn** | Openbare bibliotheek op de website | Geen bruikbare API gevonden | Maandelijks met de hand |

**Zo komen we toch achter de inhoud van Google Ads.** De dataset van Google laat zien dát een advertentie draait, maar niet wat erin staat. We vullen dat op drie manieren aan:

1. **Zelf zoeken.** Een zoekdienst zoals DataForSEO vraagt dagelijks zo'n 50 zoekwoorden op, zoals "boxspring kopen", "matras 160x200" en "swiss sense". We slaan op wie adverteert, met welke tekst en op welke positie. Zo zien we ook wie op de merknaam Swiss Sense biedt.
2. **Bing als spiegel.** Veel adverteerders kopiëren hun Google-campagnes naar Bing. De teksten daar geven dan een goede indicatie. Dit is een aanname die we per merk controleren.
3. **De eigen accounts van Swiss Sense.** Zie hieronder.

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
| **Facebook** | Eerst advertenties via Meta. Organische posts via een externe dienst of na goedkeuring door Meta | Posts, reacties, delen |
| **TikTok** | Geen officiële route voor organische posts van concurrenten gevonden. Externe dienst zoals Apify of ScrapeCreators, ongeveer $1 tot $2 per 1.000 resultaten | Video's, weergaven, likes |
| **Pinterest, LinkedIn** | Lage prioriteit, maandelijks met de hand | Nieuwe borden, werkgeversnieuws |

Externe diensten lezen openbare pagina's uit. Dat kan botsen met de voorwaarden van het platform. Maak die keuze bewust en begin met Instagram en YouTube, waar het officieel kan.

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

| Scherm | Wat je ziet |
| --- | --- |
| **1. Vandaag** | De belangrijkste veranderingen sinds gisteren, met bewijs |
| **2. Campagnekalender** | Tijdlijn per concurrent met alle lopende en voorbije campagnes, naast feestdagen en de eigen campagnes van Swiss Sense |
| **3. Advertentiemuur** | Alle advertenties, te filteren op merk, kanaal, product, korting en looptijd |
| **4. Social** | Posts, groei, uitschieters en influencers |
| **5. Website en producten** | Nieuwe pagina's, nieuwe producten en screenshots voor en na |
| **6. Prijzen en acties** | Kortingsdiepte per merk, prijsverloop per product |
| **7. Zoeken** | Wie adverteert op welke zoekwoorden, en wie op de merknaam Swiss Sense |
| **8. Concurrentprofiel** | Alles over één merk: kanalen, boodschap, ritme en vaste actiemomenten |

**Handige aanwijzing:** een advertentie die al weken draait, werkt waarschijnlijk goed. Sorteren op looptijd geeft dus snel de sterkste advertenties van een concurrent.

**Meldingen** gaan per e-mail, Teams of Slack:

- **Direct:** nieuwe grote actie, nieuw product, concurrent biedt op de merknaam Swiss Sense, forse prijsverlaging op een vergelijkbaar product.
- **Elke maandag:** briefing van één pagina: wat is er gebeurd, wat betekent het voor ons en wat kunnen we doen.
- **Elk kwartaal:** patronen, zoals wie wanneer begint met Black Friday.

Houd het aantal directe meldingen laag. Bij te veel meldingen leest niemand ze meer.

## 8. Techniek

| Onderdeel | Taak |
| --- | --- |
| **Claude Code** | Bouwen en onderhouden van alle onderdelen |
| **GitHub** | Code en geplande taken via GitHub Actions: sitemaps, advertenties, screenshots |
| **Supabase** | Database, opslag van screenshots, inloggen en rechten |
| **Vercel** | Het dashboard (Next.js), ontvangst van nieuwsbrieven, meldingen |
| **Claude API** | Labelen, bundelen en de weekbriefing |

**Waarom GitHub Actions voor het verzamelen?** Screenshots maken en duizenden pagina's nalopen past slecht bij de tijdslimiet van Vercel: standaard 5 minuten, op Pro maximaal 13 minuten. Vercel blijft dan snel en eenvoudig.

**Belangrijkste tabellen**

| Tabel | Inhoud |
| --- | --- |
| `concurrenten`, `accounts` | Merken en hun kanalen, pagina-ID's en adverteerders-ID's |
| `paginas`, `pagina_versies` | Elke URL, met eerste en laatste keer gezien en de tekst per versie |
| `producten`, `prijsmetingen` | Producten en prijs per dag |
| `advertenties`, `advertentie_metingen` | Alle platforms in één vorm, met bereik per dag |
| `social_posts`, `social_metingen` | Posts en de groei van weergaven en likes |
| `nieuwsbrieven` | Onderwerp, datum, inhoud |
| `signalen` | Elke verandering, met link naar het bewijs |
| `campagnes`, `campagne_signalen` | De gebundelde campagnes |
| `runs` | Of elke bron vandaag goed heeft gedraaid |

**Afspraken voor de bouw**

- Gebruik een apart Supabase-project, los van andere projecten en klanten.
- Bewaar ruwe data altijd. Dan kunnen we later opnieuw labelen met een beter model.
- Toon per bron wanneer die voor het laatst is bijgewerkt. Een kapotte bron mag nooit lijken op "geen activiteit".
- Zet nooit sleutels in de code. Alleen in GitHub, Vercel en Supabase zelf.

## 9. Repo en veiligheid

Dit project komt in de repo `mmm-website`, in de eigen map `concurrentie-dashboard/`. De bestaande website blijft ongewijzigd. De repo blijft openbaar (besloten op 22 december 2026). Drie dingen zijn nodig:

1. **Houd data buiten de repo.** Ook de logs van geplande taken zijn openbaar. Die tonen daarom alleen aantallen en foutcodes, geen namen, prijzen of conclusies. Alle data staat in Supabase, achter een login.
2. **Maak een tweede Vercel-project** met `concurrentie-dashboard` als hoofdmap. Sluit die map uit bij het bestaande websiteproject, zodat bestanden niet via de openbare site te openen zijn.
3. **Kies `main` als standaardbranch.** Dat is nu een tijdelijke werkbranch. Geplande taken van GitHub draaien alleen op de standaardbranch. Controleer eerst welke branch Vercel voor de live website gebruikt.

Zoekwoorden, de lijst met gevolgde producten en de instellingen voor meldingen staan ook in Supabase en niet in de code. Zo is niet te zien waar Swiss Sense precies op let.

## 10. Spelregels en privacy

Openbare informatie over concurrenten verzamelen mag in principe, maar niet onbeperkt. Laat een jurist dit hoofdstuk nakijken voordat het dashboard live gaat.

- **Respecteer robots.txt** en vraag pagina's rustig op, één keer per dag.
- **Omzeil geen blokkades.** Geeft een site 403 of 429, dan gebruiken we andere bronnen.
- **Neem geen hele catalogus over.** Een databank kan beschermd zijn. Volg een selectie van producten.
- **Bewaar geen persoonsgegevens.** Geen namen van mensen die reageren of reviews schrijven, alleen aantallen. Voor influencers bepalen we vooraf wat nodig is.
- **Gebruik beelden alleen intern.** Advertenties en foto's zijn auteursrechtelijk beschermd.
- **Stuur alleen openbare informatie naar Claude.** Claude Opus 5.6 vereist dat Anthropic invoer 30 dagen bewaart.
- **Lees de voorwaarden per platform**, vooral voor het bewaren van advertentiebeelden van Meta.

## 11. Bouwfases

| Fase | Wat we bouwen | Klaar als |
| --- | --- | --- |
| **0. Voorbereiding** | Lijst met concurrenten vaststellen, accounts en toegang aanvragen | Alle toegang is aangevraagd |
| **1. Verzamelen starten** | Database, dagelijkse sitemaps, actiepagina's met screenshots, Bing, YouTube, nieuws en nieuwsbrieven voor groep A | Zeven dagen achter elkaar data zonder gaten |
| **2. Eerste dashboard** | Schermen Vandaag, Campagnekalender en Website, met labels van Claude | Marketing ziet zonder uitleg welke acties lopen |
| **3. Advertenties** | Meta en Google, daarna TikTok en Snapchat. Advertentiemuur | Alle Meta-advertenties van groep A met startdatum staan erin |
| **4. Social en zoeken** | Instagram, TikTok, zoekwoorden, Merchant Center en veilinginzichten | Elke week een overzicht van uitschieters en zoekconcurrenten |
| **5. Slimmer maken** | Weekbriefing, meldingen, prijsvergelijking, budgetschatting | De briefing wordt gebruikt in het maandagoverleg |
| **6. Uitbreiden** | Groep B en C, overige ideeën uit 5.6 | Per bron besluiten op basis van gebruik |

De bouw is niet het langzaamste deel. Dat is de toegang: identiteitscontrole bij Meta, goedkeuring door TikTok en rechten op de Google-accounts van Swiss Sense. Vraag die dus in fase 0 aan.

**Wat gaat er terug in de tijd?**

| Bron | Geschiedenis |
| --- | --- |
| Meta, TikTok | Ongeveer een jaar |
| Google-advertenties | Vertoningen vanaf maart 2023 |
| Websites, prijzen, nieuwsbrieven | Vrijwel geen. Het Internet Archive heeft losse momentopnames van homepages |

Een jaar aan Meta- en Google-data betekent dat we ook de afgelopen Black Friday direct kunnen analyseren.

**Later: koppeling met marketing mix modelling.** De reclamedruk en kortingen van concurrenten kunnen als variabele in een MMM-model voor Swiss Sense. Zo wordt zichtbaar of een omzetdaling komt door de eigen campagnes of door een actie van Beter Bed.

## 12. Kosten per maand (indicatie)

| Onderdeel | Kosten | Toelichting |
| --- | --- | --- |
| Supabase | Vanaf $25 | Pro. Een extra project bij een bestaand Pro-account kost vanaf $10 |
| Vercel | Ongeveer $20 per gebruiker | Pro. Prijs niet vandaag gecontroleerd |
| Claude API | Ongeveer $55 | Zie berekening hieronder |
| Zoekresultaten (DataForSEO) | $5 tot $20 | Afhankelijk van het aantal zoekwoorden |
| Social via externe dienst | $10 tot $25 | Alleen als we TikTok en Facebook organisch volgen |
| Meta, Google, Bing, Snapchat, TikTok | $0 | Binnen de gratis limieten |
| **Totaal** | **Ongeveer $115 tot $145** | Zonder tv- en radiodata |

**Berekening Claude:** 150 wijzigingen of advertenties per dag, elk 3.000 tokens invoer en 600 tokens uitvoer, met 50% korting omdat het 's nachts in één batch kan.

| Model | Labelen per maand |
| --- | --- |
| Claude Opus 5.6 | Ongeveer $54 |
| Claude Sonnet 5.6 | Ongeveer $27 |
| Claude Haiku 5.5 | Ongeveer $1,35 |

Begin met Opus voor de beste kwaliteit. Laat daarna Haiku dezelfde 200 voorbeelden labelen. Is het resultaat gelijk, dan kan labelen vrijwel gratis. De weekbriefing blijft op Opus en kost een paar dollar per maand.

## 13. Risico's

| Risico | Wat we doen |
| --- | --- |
| Een site verandert en de meting stopt | Dagelijkse controle per bron, met melding bij uitval |
| Claude labelt iets verkeerd | Altijd een link naar het bewijs, plus een knop om te corrigeren |
| Meta of TikTok weigert toegang | Openbare bibliotheek wekelijks met de hand, of een externe dienst |
| Te veel data, te weinig inzicht | Weekbriefing van één pagina is het hoofdproduct |
| Niemand gebruikt het | Eén eigenaar bij marketing en een vast moment in het maandagoverleg |

## 14. Wat ik van jullie nodig heb

1. **Lijst met concurrenten:** klopt groep A?
2. **Meta:** wie bevestigt zijn of haar identiteit voor de advertentie-API?
3. **Toegang bij Swiss Sense:** Merchant Center, Google Ads, Search Console en het Instagram-account, met leesrechten.
4. **Eigen website:** een productfeed van Swiss Sense, of toegang langs de blokkade.
5. **Externe social-diensten:** akkoord voor TikTok en Facebook, of alleen officiële bronnen?
6. **Meldingen:** e-mail, Teams of Slack?

**Mijn advies:** beslis eerst punt 1 en start dan direct met fase 1. Elke dag zonder verzamelen is een dag geschiedenis die we niet meer terugkrijgen.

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
- [Vercel-tijdslimieten](https://vercel.com/docs/functions/configuring-functions/duration) en [Supabase-prijzen](https://supabase.com/pricing)

**Nog te controleren**

- De koppelingen met Meta, Google, TikTok en Instagram heb ik niet zelf getest, omdat daar een account voor nodig is. Wat hier staat, komt uit hun documentatie. Voor twee punten bij Meta vond ik alleen andere bronnen: de identiteitscontrole en de bewaartermijn van een jaar.
- Dat veilinginzichten niet via de Google Ads API beschikbaar zijn, blijkt uit forumantwoorden tot en met december 2025.
- Prijzen van DataForSEO en de social-diensten komen van vergelijkingssites. Controleer ze voor de start.
- De websitetest was een steekproef van enkele pagina's per merk. "Niet gevonden" betekent niet dat het er niet is.
- Marktaandelen van de concurrenten heb ik niet gevonden. De indeling in groepen is mijn inschatting.
