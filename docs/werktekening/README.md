# Werktekening: de nieuwe Panklaar

Gemaakt op 18 november 2026, afgemaakt op 19 november 2026. **Stand:** de inlog-server en inlogschermen staan half af op de branch `stap/p0-p1-inloggen` (bouwt nog niet). Verder is er niets gebouwd. Deze werktekening hoort bij deze repo, `JesseBoontje/Panklaar-nieuw-`.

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
| `04-bouwstappen.md` | De volgorde van bouwen: B1 tot en met B6, wie wat doet, keurlijst per stap |

## Vragen aan Jesse

| # | Vraag | Besluit | Bron |
|---|---|---|---|
| V1 | Nieuw Cloudflare-account of nieuwe Worker? | **Beantwoord**: eigen Worker `panklaar` in het bestaande account (1aaa91af…, bij djez.app) | Jesse, 18 nov (advies gevolgd) |
| V2 | Adres | **Beantwoord**: `panklaar.djez.app` | Jesse, 18 nov |
| V3 | Naam van de repo | **Beantwoord**: `JesseBoontje/Panklaar-nieuw-`, privé | Jesse, 18 nov |
| V4 | Gezinsleden, allergieën en zwangerschap op de server? | **Beantwoord**: ja, alleen te zien voor het eigen huis, nooit naar Frits | Jesse, 18 nov |
| V5 | Wie ziet een nieuw recept? | **Aanname (advies)**: het hele huis; privé met één tik | Advies, Jesse kan omgooien |
| V6 | Waar komen de bewegende plaatjes? | **Aanname (advies)**: kookstand per stap, timers, recept openen, pannetje bij laden. **Eerder dan gepland**: ze komen al in stap B2 (wens Jesse) | Advies + wens Jesse |
| V7 | Eigen inlog of inloggen met Frits? | **Beantwoord**: eigen inlog met Face ID, los van Frits | Jesse, 18 nov |
| V8 | Wat gaat er naar Frits? | **Beantwoord**: alleen boodschappen, met gerecht en hoeveelheid. Nooit recepten of gezinsgegevens. Of de naam van het gerecht van vanavond (kaart "Vanavond", ingang 1 in `03`) ook mag, vraagt de architect bij stap B5 | Jesse, 18 nov |

## Aannames (Jesse kan ze omgooien)

- A1. De oude Panklaar (`panklaar.zsj4j2s4df.workers.dev`) blijft draaien tot Jesse zegt dat hij weg mag. Overzetten gaat met de back-up van de oude app.
- A2. Claude Sonnet 5.5 voor tekst en foto's (zelfde keuze als Frits). OpenAI alleen voor het maken van een receptfoto, zoals nu.
- A3. De boodschappenlijst van Panklaar blijft, maar wie gekoppeld is met Frits, tikt "Naar Frits" en doet de boodschappen in Frits (looproute).
- A4. Timers gaan ook af als de telefoon op slot is: de server stuurt dan een melding (web-push). Nu kan dat alleen als de app open is.
- A5. Werkt in de keuken zonder bereik: de recepten van het huis staan ook op de telefoon (in een cache), behalve de AI.
- A6. Geen eigen WhatsApp, geen mail. Delen naar Panklaar (een receptlink of schermafbeelding) gaat via een iPhone-opdracht, zoals "Naar Frits".

## Wat Jesse zelf moet doen (de architect geeft iPhone-stappen op het moment zelf)

| Wanneer | Wat |
|---|---|
| ~~18 nov~~ | ~~De repo maken en de Claude-app toegang geven~~ (gedaan) |
| Stap B1 | In Cloudflare de Worker `panklaar` aan de repo koppelen (Workers Builds) |
| Stap B1 | Het proefadres goedkeuren bij de toegestane adressen van de cloudomgeving (de sessie vraagt het, Jesse tikt ja) |
| Stap B1 | Mail versturen vanaf `panklaar@djez.app` aanzetten (Email Routing), voor de reservecode per mail |
| Stap B1, na akkoord | `panklaar.djez.app` aan de Worker hangen, en de welkomstcode zetten als geheim |
| Stap B4 | Een Anthropic-sleutel (werkruimte "Panklaar") en een OpenAI-sleutel als geheim zetten |
| Stap B5 | In Frits een koppelsleutel maken, als de Frits-kant (B22) af is |
