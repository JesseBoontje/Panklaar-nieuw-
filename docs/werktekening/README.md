# Werktekening: de nieuwe Panklaar

Gemaakt op 18 november 2026 (Opus; Fable is tot 1 december niet beschikbaar). **Er is nog niets gebouwd.** Deze werktekening hoort bij deze repo, `JesseBoontje/Panklaar-nieuw-`.

Plaatjes en beweging: `docs/ontwerp-panklaar.html` en https://claude.ai/artifact/LDimB1AyM7pAnAhL13w3kT.

## Wat en waarom

Panklaar is de kookapp van Jesse: recepten, kookstand met timers, gezinsleden met allergieën, weekplanner, voorraad en boodschappen. Nu staat alles versleuteld op één telefoon, met een AI-sleutel die je na elk vergrendelen opnieuw plakt. Daardoor kan Jesse niet samen met zijn vriendin koken en plannen.

De nieuwe Panklaar:
- blijft een **eigen app**, met een eigen repo, een eigen Cloudflare Worker, een eigen adres en een eigen icoon op het beginscherm;
- krijgt een **eigen server**, zodat Jesse en zijn vriendin dezelfde recepten, hetzelfde weekmenu en dezelfde gezinsleden zien;
- doet de **AI op de server**, zodat niemand meer een sleutel hoeft te plakken;
- werkt met Frits samen via **alleen een API-koppeling** met een persoonlijke sleutel (zie `03-koppeling-frits.md`);
- houdt **hetzelfde uiterlijk** (pen op papier, wiebelende randen, het getekende pannetje) en krijgt **bewegende kookplaatjes** (zie `02-schermen-en-beweging.md`).

Alles wat de oude Panklaar kan, blijft erin. De lijst staat in `docs/panklaar-en-frits.html` en https://claude.ai/artifact/TNLXYciE2eApUiErMnj1Eg.

## Bestanden

| Bestand | Inhoud |
|---|---|
| `01-opbouw-en-gegevens.md` | Techniek, database, rechten, AI, offline |
| `02-schermen-en-beweging.md` | Schermen, en de bewegende plaatjes per kookstap |
| `03-koppeling-frits.md` | Wat er tussen Panklaar en Frits heen en weer gaat |
| `04-bouwstappen.md` | De volgorde van bouwen, P0 tot en met P8 |

## Vragen aan Jesse (open)

Het advies staat erbij. Tot Jesse antwoordt, geldt het advies als aanname.

| # | Vraag | Advies | Waarom |
|---|---|---|---|
| V1 | "Nieuwe Cloudflare": een nieuw account, of een nieuwe Worker in het account Jesseboontje@hotmail.com (bij djez.app)? | Nieuwe Worker in het bestaande account | De sleutel van de cloudsessie werkt daar al, het adres panklaar.djez.app kan, en het Workers-abonnement ($5) geldt al. Een nieuw account vraagt een nieuwe sleutel voor de cloudsessie en mogelijk een tweede abonnement. |
| V2 | Adres | `panklaar.djez.app` | Kort, en djez.app is al van Jesse. Het eigen domein koppelen doet Jesse zelf (geen DNS-wijziging door een sessie). |
| V3 | Naam van de nieuwe repo | **Beantwoord**: `JesseBoontje/Panklaar-nieuw-`, privé (aangemaakt door Jesse op 18 november) | Eerst `JesseBoontje/Panklaar`; na de verhuizing van de oude Panklaar naar JesseBoontje heet de oude `JesseBoontje/Panklaar` en deze `Panklaar-nieuw-`. |
| V4 | Gezinsleden, allergieën en zwangerschap op de nieuwe server? | Ja, alleen zichtbaar voor jullie huis | Anders krijgt de vriendin de waarschuwingen niet. Ze staan dan bij Cloudflare in plaats van alleen op de telefoon. |
| V5 | Wie ziet een nieuw recept? | Het hele huis | Samen koken is het doel. Privé blijft mogelijk met één tik. |
| V6 | Waar komen de bewegende plaatjes? | Kookstand (per stap), timers, recept openen en het pannetje bij laden | Daar kijk je tijdens het koken. Met "Minder beweging" op de iPhone staan ze stil. |
| V7 | Een eigen inlog (Face ID op het Panklaar-adres), of inloggen met Frits? | Eigen inlog | Past bij "een hele eigen app". Eén keer Face ID instellen per persoon. |

## Aannames (Jesse kan ze omgooien)

- A1. De oude Panklaar (`panklaar.zsj4j2s4df.workers.dev`) blijft draaien tot Jesse zegt dat hij weg mag. Overzetten gaat met de back-up van de oude app.
- A2. Claude Sonnet 5.5 voor tekst en foto's (zelfde keuze als Frits). OpenAI alleen voor het maken van een receptfoto, zoals nu.
- A3. De boodschappenlijst van Panklaar blijft, maar wie gekoppeld is met Frits, tikt "Naar Frits" en doet de boodschappen in Frits (looproute).
- A4. Timers gaan ook af als de telefoon op slot is: de server stuurt dan een melding (web-push). Nu kan dat alleen als de app open is.
- A5. Werkt in de keuken zonder bereik: de recepten van het huis staan ook op de telefoon (in een cache), behalve de AI.
- A6. Geen eigen WhatsApp, geen mail. Delen naar Panklaar (een receptlink of schermafbeelding) gaat via een iPhone-opdracht, zoals "Naar Frits".

## Wat Jesse zelf moet doen (pas bij het bouwen)

1. ~~De nieuwe repo maken en de Claude-app er toegang toe geven.~~ Gedaan op 18 november.
2. In Cloudflare de Worker aan de repo koppelen (Workers Builds), zoals bij Frits.
3. Het domein `panklaar.djez.app` aan de Worker hangen.
4. Een nieuwe Anthropic-sleutel (in een eigen werkruimte "Panklaar", zodat de kosten apart staan) en een OpenAI-sleutel in het Cloudflare-dashboard zetten.
5. Het proefadres bij de toegestane adressen van de cloudomgeving laten zetten (een sessie vraagt het).
