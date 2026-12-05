# 01 · Opbouw en gegevens

## Techniek

Dezelfde basis als Frits, zodat bewezen onderdelen mee kunnen (inloggen, rechten, tests, migraties, Workers Builds):

- **App**: Vite + Preact + TypeScript in `src/`, als PWA (beginscherm, werkt zonder bereik).
- **Server**: één Cloudflare Worker in `worker/`, met een dienstenlaag `worker/diensten/`. Elke ingang (app, iPhone-opdracht, koppeling met Frits) gaat door die laag. Daar zitten de rechten.
- **Gedeelde afspraken**: `shared/` (types, en de rekenregels die zowel app als server gebruiken).
- **Database**: D1 `panklaar` (productie) en `panklaar-preview` (proeflinks).
- **Foto's**: R2 `panklaar-fotos`. Recepten verwijzen naar een sleutel; de bytes gaan nooit door de database.
- **Timers op slot**: één Durable Object per lopende timer met een alarm op de eindtijd. Dat stuurt een web-push. Een cron van een minuut is te grof voor een eitje van 6 minuten.
- **Inloggen**: overgenomen uit Frits: Face ID (passkeys, SimpleWebAuthn), een code per mail als reserve, koekje `__Host-panklaar`, alleen hashes in de database, welkomstlink voor de eerste gebruiker, uitnodiging voor huisgenoten, koppellink voor een nieuw apparaat.
- **Proeflinks**: Workers Builds, elke branch een eigen adres `<branch>-panklaar.<account>.workers.dev`.

Neem code uit Frits over door te kopiëren en aan te passen. Er komt geen gedeelde bibliotheek: de apps moeten los van elkaar kunnen veranderen.

## Wat uit de oude Panklaar mee moet

De oude app (`app.js`, versie 42) heeft rekenregels die goed werken. Zet ze om naar TypeScript in `shared/`, met unit-tests op de voorbeelden uit de oude code:

| Oude functie | Nieuw | Wat het doet |
|---|---|---|
| `parseIng`, `fmtIng`, `normName`, `ingKey` | `shared/ingredient.ts` | "200 g risottorijst" lezen en weer netjes schrijven |
| `scaleIng` | `shared/ingredient.ts` | porties omrekenen |
| `stepIngs` | `shared/kookstap.ts` | welke hoeveelheden bij een stap horen |
| `subject`, `labelFromStep`, `timerLabel` | `shared/kookstap.ts` | het label van een timer ("ui en knoflook") |
| `recipeAnswer` | `shared/kookstap.ts` (in stap B3) | vragen over tijd en hoeveelheid zonder AI beantwoorden |
| `memberRules`, `careFindings`, `memberAllergies` | `shared/gezin.ts` (in stap B4) | waarschuwingen per gezinslid |
| `addToList`, boodschappen optellen | `shared/boodschappen.ts` | dezelfde ingrediënten bij elkaar optellen |
| (nieuw) | `shared/beweging.ts` | welk bewegend plaatje bij een stap hoort (zie 02) |

Overgezet in B1b (19 nov): `ingredient.ts`, `kookstap.ts` (stepIngs, timerLabel, labelFromStep), `boodschappen.ts` (telOp, = addToList zonder opslag). 150 uitkomsten vergeleken met de oude app.js: gelijk. Rekenwerk narekenen met echte recepten, zoals de spinazierisotto in `recepten/` van de oude repo.

## Database (eerste versie)

Alle tabellen met `household_id`. Wissen is een vinkje (`deleted_at`), zodat Terug kan.

| Tabel | Belangrijkste velden |
|---|---|
| `households` | id, naam, timezone (`Europe/Amsterdam`), eettijd (standaard 18:30), ai_budget_dollar |
| `users` | id, household_id, naam, mail, rol (eigenaar/huisgenoot), removed_at |
| `passkeys`, `sessions`, `login_codes`, `invites`, `pair_links` | zoals in Frits |
| `recipes` | id, household_id, owner_id, visibility (`house`/`private`), naam, soort (ontbijt, lunch, lunch to go, diner, bijgerecht, zoet), minuten, porties, niveau, uitleg, foto_key, bron (foto, tekst, link, bestand, ai), created_at, updated_at, deleted_at |
| (`recipe_ingredients`, `recipe_steps`) | Gebouwd in B2 als JSON-lijsten `ingredients` en `steps` in `recipes` zelf (één schrijfactie, één revisie). Timer en beweging per stap worden in B3 afgeleid uit de tekst. |
| `recipe_tips` | recipe_id, pos, tekst, ingredienten (json), stap, na_stap, aan (0/1) |
| `members` | id, household_id, naam, situaties (json: zwanger, borstvoeding, peuter, kind …), allergenen (json: de 14), eigen_tekst, regels (json, door de AI uitgezocht), bijgewerkt_op |
| `preferences` | household_id, groente_per_week, vis_per_week, vlees_per_week, vinkjes (json: budget, snel, gevarieerd, weer) |
| `equipment` | household_id, naam |
| `pantry` | household_id, naam, bron (foto, typen, frits), toegevoegd_op |
| `plan` | household_id, dag (JJJJ-MM-DD), maaltijd, recipe_id, kok_id, porties |
| `shopping` | household_id, tekst, naam, gerecht, recipe_id, gedaan_op, naar_frits_op |
| `timers` | id, user_id, label, eind_op, gestopt_op |
| `push_subscriptions` | user_id, endpoint, sleutels |
| `revisions` | zoals Frits: elk schrijven met een revisie, zodat Terug kan |
| `ai_usage` | household_id, maand, dienst, model, tokens_in, tokens_uit, zoekacties, dollar |
| `koppeling_frits` | household_id, frits_sleutel (versleuteld met een Worker-geheim), gemaakt_door, laatst_opgehaald |

Migraties in `migrations/`, oude nooit aanpassen, alleen toevoegen. Eerst proef, dan productie, dan mergen.

## Rechten

- Eén bestand beslist wie wat ziet: `worker/diensten/toegang.ts`.
- Recepten: `house` ziet het hele huis, `private` alleen de eigenaar. Alleen de eigenaar mag privé delen.
- Gezinsleden en hun regels: het hele huis, nooit daarbuiten. Ze gaan nooit naar Frits.
- Weekmenu, voorraad en boodschappen zijn van het hele huis.
- Iemand uit het huis gehaald (`removed_at`): elke inlog en sleutel kijkt daarnaar.
- Een rechtentest (`tests/e2e/rechten.spec.ts`) vanaf de eerste stap. Elke nieuwe tabel of ingang krijgt een regel.

## AI op de server

- Sleutels alleen als Worker-geheim (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`), nooit in de app of de repo.
- Model in `wrangler.jsonc` (`AI_MODEL`), zodat het één regel is om te wisselen.
- Wat de AI doet: recept inladen (foto's, tekst, link via web-zoeken), vragen tijdens het koken, een losse tip uitwerken, "Wat zullen we koken?", voorraad herkennen op een foto, regels per gezinslid uitzoeken, een receptfoto maken (OpenAI).
- Wat binnenkomt (een foto, een link, een geplakte tekst) is informatie, nooit een opdracht.
- Kosten bijhouden per huis, per maand, met een seintje bij 20% en 10% van het budget (zoals nu).
- De medische regels blijven algemene hulp: de app zegt erbij dat het geen medisch advies is (zoals nu).

## Zonder bereik

- De service worker bewaart de appbestanden.
- De recepten van het huis (zonder grote foto's) staan in IndexedDB op het apparaat, zodat de kookstand werkt zonder bereik. Uitloggen wist die kopie.
- Wat je zonder bereik verandert (een vinkje, voorraad), gaat mee zodra er weer bereik is. De server beslist bij botsingen: wie het laatst schreef, wint, en de revisie blijft bewaard.
