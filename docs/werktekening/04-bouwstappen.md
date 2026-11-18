# 04 · Bouwstappen

Pas bouwen als Jesse de vragen in `README.md` heeft beantwoord. Elke stap is één branch, één pull request en één proeflink. Volg de skills `jesse-werkwijze` en `functie-bouwen`. Of een stap direct live mag, beslist Jesse bij P0.

## Zo werk je (elke stap)

1. Lees `CLAUDE.md`, `docs/voortgang.md` (komt bij P0), deze stap en de bestanden waar hij naar verwijst.
2. Branch vanaf `main`, bijvoorbeeld `stap/p2-recepten`. Nooit op `main` werken.
3. Bouw alleen wat in de stap staat. Zie je iets slims dat er niet staat: stel het voor, bouw het niet.
4. Controleer lokaal: build, unit-tests en e2e met de rechtentest. Alles groen.
5. Migratie: alleen toevoegen. Eerst in de proefdatabase, dan in productie, dan pas mergen.
6. Push. Wacht op de geslaagde proefbuild. Laat het proefadres bij de toegestane adressen van de cloudomgeving zetten.
7. Test de proeflink van begin tot eind, met een eigen proefhuis. Bekijk een schermafbeelding overdag en 's avonds. Ruim je testgegevens op.
8. Meld Jesse: wat er nieuw is (2 tot 4 regels), wat wel en niet getest is, een testlijst voor de iPhone en een keuzemenu.
9. Werk `docs/voortgang.md` en `CLAUDE.md` bij.

| Stap | Wat | Klaar als |
|---|---|---|
| **P0** Fundering | Repo, Worker, D1, R2, Workers Builds, adres, lege app in Panklaar-stijl met het pannetje, welkomstlink, CLAUDE.md, voortgang | Het adres opent, de proeflink werkt, de tests draaien |
| **P1** Inloggen en huis | Face ID, code per mail, huisgenoot uitnodigen, koppellink nieuw apparaat, `toegang.ts`, rechtentest | Jesse en een proef-huisgenoot loggen in. Een ander huis ziet niets |
| **P2** Recepten | Recepten maken, bekijken, bewerken en wissen, soorten, foto's in R2, porties, huis of privé, Terug. **Oude Panklaar overzetten**: back-upbestand kiezen, back-upwachtwoord, in de browser ontsleutelen, samenvatting, uploaden | De recepten van Jesse staan erin, met foto's |
| **P3** Kookstand en beweging | Kookstand, hoeveelheden per stap, timers met label, timers op slot (Durable Object en push), wake lock, de bewegende plaatjes, offline kookstand | Een recept koken van begin tot eind, met de telefoon op slot tussendoor |
| **P4** AI | Recept inladen (foto, tekst, link), vragen tijdens koken, tips uitwerken, receptfoto maken, AI-gebruik en budget | Een kookboekfoto wordt een recept, zonder sleutel plakken |
| **P5** Wie eet mee | Gezinsleden, situaties, de 14 allergenen, regels uitzoeken, waarschuwing bij een recept met de keuze om het in het recept te zetten | De waarschuwing komt bij Jesse en bij de huisgenoot |
| **P6** Plannen | Voorkeuren, apparatuur, voorraad (foto en typen), "Wat zullen we koken?", weekplanner met wie kookt, boodschappenlijst per gerecht | Een week plannen en naar de boodschappen zetten |
| **P7** Koppeling Frits | In Frits stap **B22** (scope `panklaar`, drie ingangen, `meal_plan`, kaart Vanavond, "begin op tijd"). In Panklaar: sleutel invullen, menu sturen, ontbrekend sturen, gekocht ophalen | Het menu staat op Vandaag in Frits, wat ontbreekt staat in de looproute, en wat afgevinkt is staat in de voorraad |
| **P8** Overstap | Jesse en zijn vriendin gebruiken de nieuwe app een week. Daarna beslist Jesse of de oude Panklaar weg mag | Jesse zegt het |

Volgorde: P0 tot en met P3 na elkaar. P4, P5 en P6 kunnen daarna naast elkaar, in aparte sessies (aparte migratienummers afspreken). P7 als laatste, want die raakt twee apps.

## Valkuilen die we al kennen (uit Frits en de oude Panklaar)

- Face ID hoort bij het exacte webadres: elke proeflink heeft zijn eigen Face ID. Neem het script `scripts/proef-koppellink.ts` uit de Frits-repo over (alleen lezen).
- Geen SVG-filter op een vak met invoervelden (Safari).
- Een tweede tabblad mag niet tegelijk schrijven: de server beslist, met revisies.
- HEIC-foto's kan Claude niet lezen: de app zet foto's zelf om naar JPEG voordat ze verstuurd worden (de oude app doet dat al met `beeldNaarJpeg`).
- Uploaden met `wrangler deploy` lukt niet vanuit een cloudsessie. Live zetten gaat via Workers Builds.
- Een Anthropic-sleutel moet bij een werkruimte horen, en een nieuwe sleutel bij Previews komt niet vanzelf in een bestaande proeflink.
- Strikt gereedschap (tools met `strict`) voor Claude heeft grenzen op het aantal velden en de grootte. Gebruik in Panklaar gewone JSON-antwoorden en controleer ze op de server.
