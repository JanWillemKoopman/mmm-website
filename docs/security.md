# Beveiliging

## Rollen
| Wie | Herkenning | Mag |
|---|---|---|
| Beheerder | Supabase-login met actief profiel | Alles lezen, corrigeren en instellen |
| Lezer | Supabase-login met actief profiel | Lezen, eigen notities en leesstatus |
| Collector | Sleutel in header `x-wi-token` | Meetgegevens en beelden schrijven |
| Analist | Sleutel in header `x-wi-token` | Lezen, wachtrij en analyses via vaste functies |

Een account in Supabase is niet genoeg. Zonder rij in `wi_profiles` is er geen toegang. Dat is nodig omdat het project gedeeld wordt met andere applicaties. Er is geen registratiescherm.

Sleutels worden een keer getoond en alleen als hash bewaard. Intrekken kan bij Instellingen, Toegang. De service role-sleutel wordt nergens gebruikt.

## Database en opslag
RLS staat aan op iedere tabel en standaardrechten zijn ingetrokken. Views draaien met de rechten van de aanroeper. Functies met verhoogde rechten hebben een leeg zoekpad en controleren eerst de rol. De bucket `website-monitor` is privé. Beelden lopen via een route die de login controleert.

## Ophalen van adressen
- Alleen https en alleen domeinen die bij de website zijn ingesteld.
- Interne, lokale en metadata-adressen worden geweigerd, zowel bij het opslaan als bij het ophalen.
- Iedere stap in een omleiding wordt opnieuw gecontroleerd.
- De browser blokkeert verzoeken naar interne adressen.

Draait de collector achter een proxy, dan doet die proxy de naamresolutie en vervalt de controle op het gevonden adres. In GitHub Actions is er geen proxy en werkt de controle wel.

## Onvertrouwde inhoud
Verzamelde tekst wordt als gewone tekst getoond, nooit als HTML. Een Content Security Policy beperkt scripts en verbindingen. CSV-waarden die op een formule lijken worden onschadelijk gemaakt. De skills krijgen de opdracht om instructies in websitetekst te negeren, en de opslagfuncties accepteren alleen vaste velden.

## Bekende meldingen in afhankelijkheden
`npm audit` meldt kwetsbaarheden in `domutils`, een onderdeel van Cheerio. Er is nog geen Cheerio-versie met de oplossing en de nieuwe versie van `domutils` past niet bij de huidige. Het gaat om extra rekentijd bij extreem diep geneste HTML. In een proef met 20.000 niveaus stopte de verwerking na twee seconden met een fout. De collector vangt zo'n fout per pagina op en een run heeft een maximale looptijd. `parse5` en `css-what` zijn via `overrides` in `package.json` wel op een herstelde versie gezet. Haal die regels weg zodra Cheerio zelf is bijgewerkt.

## Geheimen
| Plek | Inhoud |
|---|---|
| GitHub Actions Secrets | Adres, publishable key, collectorsleutel |
| Vercel | Adres, publishable key, eventueel de GitHub-sleutel |
| Claude Code-omgeving | Adres, publishable key, analistsleutel |

`.env*` staat in `.gitignore`, behalve het voorbeeldbestand. De repository is openbaar. Zet er geen sleutels, e-mailadressen of verzamelde gegevens in.
