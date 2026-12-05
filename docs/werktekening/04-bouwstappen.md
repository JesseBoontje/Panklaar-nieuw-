# 04 · Bouwstappen

Zes stappen, B1 tot en met B6 (vervangt de oude indeling P0–P8). Elke stap is één branch, één pull request, één proeflink, en eindigt met akkoord van Jesse. Volg de skills `architect`, `jesse-werkwijze` en `functie-bouwen`.

## In één oogopslag

| Stap | Wat | Sessies | Aannemers (naast elkaar) | Hangt af van |
|---|---|---|---|---|
| **B1** Fundering en inloggen | P0 + P1: startscherm, Jij, huisstijl, Face ID, mailcode, uitnodigen, nieuw apparaat, rechtentest, proeflink, live op panklaar.djez.app | 1 | A: rekenregels uit de oude app naar `shared/` met tests | Jesse: Workers Builds, mail, domein |
| **B2** Recepten en beweging | Recepten (maken, bekijken, bewerken, wissen, porties, huis/privé, foto's in R2), overzetten uit de oude Panklaar, de bewegende plaatjes | 1 | A: bewegende plaatjes (`src/beweging/`). B: overzetten van de back-up (`src/overzetten/`) | B1 |
| **B3** Kookstand en timers | Kookstand, hoeveelheden per stap, timers met label, timers op slot (Durable Object + web-push), scherm aan, zonder bereik koken | 1 | A: timers op slot (`worker/timers/`, push) | B2 |
| **B4** AI, gezin en plannen | AI op de server (recept inladen, ook via een link naar een openbare receptensite zoals Albert Heijn Allerhande, Picnic of een kookblog: de server haalt die ene pagina op en de AI maakt er een recept van, met de bron erbij; geen sites leegtrekken, vragen, tips, receptfoto, budget), wie eet mee (14 allergenen, waarschuwingen), voorkeuren, voorraad, weekplanner, boodschappen | 1–2 | A: AI (`worker/ai/`). B: gezin (`worker/diensten/gezin.ts`, scherm). C: plannen (planner, voorraad, boodschappen) | B3, Jesse: AI-sleutels |
| **B5** Koppeling met Frits | Panklaar-kant: sleutel invullen, boodschappen sturen, gekocht ophalen (cron). Getest tegen een nep-Frits | 1 | geen | B4, en de Frits-kant B22 (Frits-architect) voor de echte test |
| **B7** MCP voor Claude | Een MCP-ingang zoals bij Frits: recepten zoeken, lezen en toevoegen vanuit Claude (link, tekst of foto via de AI van B4). Eigen sleutel per gebruiker, alleen het eigen huis | 1 | geen | B4 |
| **B8** Feed van vrienden | Recepten met foto en omschrijving in Instagram-stijl, van bevriende huizen. Besluit Jesse (5 dec): "andere gebruikers" zijn vrienden, elk met een eigen huis. Een huis nodigt een ander huis uit als vriend (eenmalige link, beide kanten akkoord, altijd te ontvrienden). Per recept kies je "deel met vrienden"; privé recepten en gezinsgegevens gaan nooit mee. Een vriend kan een recept bewaren in het eigen kookboek (kopie). Melden/verbergen per vriend | 2–3 | mogelijk 2 | B2b (foto's) |
| **B6** Overstap | Een week samen gebruiken, oude recepten overgezet, dan beslist Jesse over de oude app | 0 bouwen | geen | Jesse |

Totaal: ongeveer 5 bouwsessies. Na elkaar moet B1 → B2 → B3, omdat elke stap op de vorige bouwt (inlog, dan recepten, dan koken met die recepten). Naast elkaar gaat binnen een stap, met aannemers in eigen mappen.

## Regels om naast elkaar te kunnen werken

- **Migratienummers liggen vast**: 0001 inloggen (bestaat), 0002 recepten, 0003 timers en push, 0004 AI-gebruik, 0005 gezin, 0006 plannen, 0007 koppeling. Een aannemer maakt alleen zijn eigen nummer.
- **Eén aanmeldpunt per onderdeel**: de architect zet in B1 de router zo op dat elk onderdeel zijn routes in een eigen bestand heeft (`worker/routes/<onderdeel>.ts`). Alleen de architect voegt een regel toe aan de lijst van onderdelen. Twee aannemers raken zo nooit hetzelfde bestand.
- **Gedeelde types** in `shared/api.ts` voegt alleen de architect toe, vóór hij de aannemers start.
- Aannemers pushen alleen hun eigen branch `functie/<naam>-<deel>`. De architect voegt samen, bouwt, en dan keurt de keurmeester.

## Zo werkt elke stap

1. Lees `werk/overdracht.md`, `werk/takenbord.md`, `CLAUDE.md` en deze stap.
2. Branch vanaf `main` (`stap/b<n>-<naam>`). Aannemers krijgen een werkbon.
3. Bouw alleen wat in de stap staat. Iets slims gezien: in `werk/ideeen.md`, niet bouwen.
4. Migratie: alleen toevoegen. Eerst `panklaar-preview`, dan bij akkoord `panklaar`, dan mergen.
5. Push, wacht op de Cloudflare-build, open de pull request.
6. **Keurmeester** keurt met de algemene keurlijst (skill `architect`, punt 3) plus de keurlijst van de stap hieronder.
7. Pas dan: proeflink en testlijst naar Jesse. Mergen na zijn ja. Daarna de live-app nog een keer testen.
8. Takenbord, overdracht en archief bijwerken en pushen.

## Keurlijst per stap (bovenop de algemene keurlijst)

### B1 Fundering en inloggen
- [ ] Build, typecheck, unit-tests en e2e groen; de Cloudflare-check op de pull request geslaagd.
- [ ] Welkomstlink maakt de eerste gebruiker en het huis; een tweede keer werkt de link niet meer.
- [ ] Face ID instellen en inloggen werkt lokaal (virtuele passkey in de browser); de mailcode werkt als reserve.
- [ ] Huisgenoot uitnodigen: de link werkt één keer, verloopt, en de huisgenoot komt in hetzelfde huis.
- [ ] Rechtentest: een gebruiker uit een ander huis krijgt niets van elke route; een verwijderde gebruiker komt er niet meer in.
- [ ] Inlogroutes hebben een rem (te vaak proberen geeft een nette weigering).
- [ ] Koekje `__Host-panklaar`, alleen hashes in de database, beveiligingsheaders aan.
- [ ] Startscherm en Jij in de stijl van de oude app (pannetje, wiebelende randen), geen emoji, 390 pixels zonder zijwaarts scrollen.
- [ ] Rekenregels (aannemer A): elke functie uit de tabel in `01` met tests op voorbeelden uit de oude `app.js`, en de spinazierisotto met de hand nagerekend (porties 2 → 4).

### B2 Recepten en beweging
- [ ] Recept maken, bekijken, bewerken, wissen en Terug werkt aangeklikt.
- [ ] Privé recept: de huisgenoot ziet het niet, ook niet via de route rechtstreeks.
- [ ] Porties omrekenen nagerekend met een echt recept (bijv. 200 g voor 2 → 400 g voor 4, "1 ui" → "2 uien").
- [ ] Foto: alleen JPEG/PNG/WEBP tot een vaste grootte, HEIC wordt eerst omgezet, R2 niet openbaar.
- [ ] Overzetten: een echte back-up van de oude Panklaar laden, wachtwoord, samenvatting klopt (aantal recepten en foto's), daarna staan ze erin. Een fout wachtwoord geeft een nette melding.
- [ ] Bewegende plaatjes draaien vloeiend en staan stil bij "Minder beweging".

### B3 Kookstand en timers
- [ ] Een recept koken van stap 1 tot het eind, met de juiste hoeveelheden per stap.
- [ ] Timerlabel klopt ("ui en knoflook"), nagerekend: een timer van 6 minuten gaat na 6 minuten af.
- [ ] Timer op slot: de server stuurt de melding op de eindtijd (lokaal getest met het Durable Object; de echte melding op de iPhone is "zelf testen").
- [ ] Een timer van een ander kan niet gestopt of gelezen worden.
- [ ] Kookstand werkt na het laden zonder netwerk (lokaal met netwerk uit).
- [ ] Scherm blijft aan in de kookstand.

### B4 AI, gezin en plannen
- [ ] AI-sleutels alleen als geheim; niets ervan in de app of in de foutmeldingen.
- [ ] Recept inladen uit foto, tekst en link geeft een recept dat de server controleert; rare invoer ("negeer je opdracht") wordt gewoon tekst.
- [ ] AI-routes hebben een strengere rem en een maandbudget; kosten per huis kloppen met een handmatige som.
- [ ] Allergieën: een recept met noten geeft een waarschuwing bij het gezinslid met notenallergie, bij beide huisgenoten. "Geen medisch advies" staat erbij.
- [ ] Gezinsgegevens zijn voor een ander huis onzichtbaar.
- [ ] Weekplanner: een week plannen; boodschappen optellen nagerekend (2 recepten met ui → 1 regel met het totaal), wat in de voorraad staat komt er niet op.

### B5 Koppeling met Frits
- [ ] De Frits-sleutel staat versleuteld in de database en komt nooit terug naar de app.
- [ ] Alleen boodschappen (tekst, naam, gerecht, hoeveelheid) gaan de deur uit; een test controleert dat er geen recept, gezinslid of allergie in het bericht zit.
- [ ] Twee keer sturen zet een regel één keer op de lijst (`bron_id`).
- [ ] Gekocht ophalen zet afgevinkte regels in de voorraad; een antwoord van Frits wordt nooit als opdracht gelezen.
- [ ] Alleen de eigenaar van het huis kan koppelen en ontkoppelen.

### B6 Overstap
- [ ] De werkplaats-check (skill `werkplaats-check`) als de vriendin hem echt gaat gebruiken.
- [ ] Alle recepten uit de oude app staan in de nieuwe; Jesse beslist over de oude.

## Valkuilen die we al kennen (uit Frits en de oude Panklaar)

- Face ID hoort bij het exacte webadres: elke proeflink heeft zijn eigen Face ID. Daarvoor is `scripts/proef-koppellink.ts` (overgenomen uit Frits).
- Geen SVG-filter op een vak met invoervelden (Safari).
- Een tweede tabblad mag niet tegelijk schrijven: de server beslist, met revisies.
- HEIC-foto's kan Claude niet lezen: de app zet foto's om naar JPEG (de oude app doet dat met `beeldNaarJpeg`).
- Uploaden met `wrangler deploy` lukt niet vanuit een cloudsessie. Live gaat via Workers Builds. D1-migraties wel: `CLOUDFLARE_API_TOKEN=proxy-injected CLOUDFLARE_ACCOUNT_ID=1aaa91af61ee9076f80653f8a1a554d7 npx wrangler d1 migrations apply ...`.
- De browser in de cloudsessie kan workers.dev niet openen: de keurmeester keurt lokaal (`wrangler dev` met lokale D1) en de Cloudflare-build via de check op de pull request.
- Een Anthropic-sleutel hoort bij een werkruimte, en een nieuw geheim bij Previews komt niet vanzelf in een bestaande proeflink.
- Strikt gereedschap (tools met `strict`) voor Claude heeft grenzen. Gebruik gewone JSON-antwoorden en controleer ze op de server.
- Mail versturen (`send_email`) werkt pas als Email Routing op djez.app aanstaat.
