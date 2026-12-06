# Overdrachtsbon

Laatst bijgewerkt: 5 december 2026 (B3 live), door de Panklaar-architect (session_01XiEucmzj1ynps43wY7bKim).

## Waar Jesse om vroeg (zijn woorden)
"Bouw eerst een werktekening. Bouw daarna op een efficiënte manier Panklaar stap voor stap."

## Wat af is
- Werktekening (akkoord Jesse 19 nov, via pull request op main): `docs/werktekening/` (README met besluiten V1–V8, 01–03, en `04-bouwstappen.md` met B1–B6, aannemers, vaste migratienummers en een keurlijst per stap), `CLAUDE.md`, deze map `werk/`.

## Wat half is
- B1 op branch `stap/b1-inloggen` (vanaf main, met de commits van `stap/p0-p1-inloggen`). **B1a af**: startscherm (Thuis), Jij (huisgenoten, uitnodigen, ander apparaat, mailcode, uitloggen), huisstijl `src/stijl.css`, router per onderdeel (`worker/api.ts` + `worker/routes/`), e2e `tests/e2e/inloggen.spec.ts` (12 groen, lokaal met `scripts/e2e-server.ts`). **B1b af**: `shared/ingredient.ts`, `kookstap.ts`, `boodschappen.ts` met tests op de spinazierisotto (`tests/unit/rekenregels.test.ts`); 150 uitkomsten gelijk aan de oude app.js. `recipeAnswer` komt in B3, de gezinsregels in B4. Nog niet gedaan: B1c proeflink + keurmeester, B1d live. Migraties nog niet op preview/productie toegepast. Geen pull request.

## B1c stand
- Migratie 0001 staat op `panklaar-preview` (19 nov, alleen toegevoegd).
- Keurmeester heeft B1 lokaal gekeurd: 1–6 goed, 7 en 8 kleine fouten, gerepareerd (navigatietekst 16 px; veiligheidsheaders ook op /api; mailcode-aanvragen verraadt niet meer of een adres bestaat). Fouten 8 bestonden al in de Frits-kopie; aan Jesse melden.
- 4 dec: Worker `panklaar` bestaat sinds 20 nov (account 1aaa91af). Of hij aan de repo hangt (Workers Builds) is nog onbekend: pull request #2 is open en kreeg na 2 minuten geen Cloudflare-check, dus de Worker hangt niet aan de repo. Jesse moet bij de bestaande Worker `panklaar` Settings › Build › Connect doen (niet Create, dan botst de naam). De proxysleutel voor api.cloudflare.com werkt niet meer in deze sessie; de Cloudflare-tool (alleen lezen) wel.
- Nog te doen na koppeling: welkomstcode (SETUP_TOKEN) als geheim op de Worker, proeflink controleren, pull request, testlijst.

## Belangrijk (4 dec): de oude Panklaar draait nu op panklaar.djez.app
- Sinds 20 nov is de oude Panklaar verhuisd naar Worker `panklaar` in account 1aaa91af, op panklaar.djez.app (oude repo, commit "Verhuis Panklaar ... (#7)"). Dat is dezelfde Worker die de nieuwe moet worden.
- Jesse (4 dec): "die kan je overschrijven". Maar de recepten van de oude app staan alleen op de telefoon (localStorage van panklaar.djez.app). Na overschrijven kan niets ze meer lezen, behalve via een back-upbestand.
- Afspraak/advies: Workers Builds van de Worker `panklaar` omzetten van de oude repo naar Panklaar-nieuw-. Proeflinks testen. Pull request #2 pas naar main als Jesse eerst een back-upbestand uit de oude app heeft bewaard (en liefst pas na B2, waarin het overzetten zit).

## B1 is live (5 dec)
- Workers Builds hangt aan Panklaar-nieuw- (Worker `panklaar`, branch main = productie, andere branches = proeflink). Eerste bouw via pull request #3. panklaar.djez.app geeft de nieuwe app: /api/status antwoordt, veiligheidsheaders aan, verkeerde welkomstcode geweigerd, zonder inlog geen toegang (gecontroleerd met curl en een browser op 390 px).
- SETUP_TOKEN staat als geheim (Jesse koos de code zelf; staat nergens in repo of chat).
- 5 dec: Jesse heeft ingericht met Face ID (productie: 1 huis, 1 persoon, 1 Face ID). Nog door Jesse te testen: uitnodigen vriendin, mailcode (Email Routing op djez.app).
- De oude Panklaar is overschreven (keuze Jesse). Zijn recepten staan alleen nog op zijn telefoon; voor B2 moet hij een back-upbestand hebben. Kon hij dat niet meer maken, dan staat de oude code nog in JesseBoontje/Panklaar.

## B2a (5 dec)
- Branch `stap/b2-recepten`: recepten (routes `worker/routes/recepten.ts`, migratie 0002 met ingrediënten/stappen als JSON in `recipes`), schermen Recepten/ReceptFormulier, Thuis toont laatst bijgewerkt. 20 e2e groen (o.a. porties 2→4→3 nagerekend, privé onzichtbaar voor huisgenoot, ander huis niets, oude revisie 409).
- Migratie 0002 staat op `panklaar-preview` en (na ja van Jesse, 5 dec) op `panklaar`.
- Keurmeester B2a: goed, twee punten gerepareerd: porties met een bereik ("2-3 teentjes") rekenen nu beide getallen om; stuurtekens uit de uitleg. Bestond al (niet gerepareerd): readJson leest een body zonder Content-Length eerst helemaal in; rem telt per internetadres (Jesse en vriendin delen 30 schrijfacties/min).
- Overzetten oude Panklaar vervalt (Jesse, 5 dec: geen recepten die mee moeten).

## Live zetten (4 dec, Jesse: "Zet meteen live ik hoef geen test versie")
- Productiedatabase `panklaar`: migratie 0001 toegepast via de Cloudflare-tool (wrangler-proxysleutel werkt niet meer), en in d1_migrations vastgelegd.
- `wrangler.jsonc` kreeg de route panklaar.djez.app (custom domain), gelijk aan de oude app.
- Pull request #2 gemerged naar main. 4/5 dec: Jesse heeft Workers Builds van Worker `panklaar` omgezet naar Panklaar-nieuw- en SETUP_TOKEN gezet. De koppeling kwam ná de merge, dus een nieuwe commit op main is nodig om de eerste bouw te starten.

## 5 dec, laatste stand
- Spinazierisotto met kip (uit de oude repo) rechtstreeks in de productiedatabase gezet op verzoek van Jesse (id r_spinazierisotto1, huis). Jesse ziet hem.
- Jesse: "Volg het plan maar jouw advies". Advies: volgorde blijft B2b → B3 → B4 → B5. Gestopt vanwege de weeklimiet; een nieuwe sessie begint met B2b.

## Besluiten van Jesse
- V1 eigen Worker in bestaand account, V2 panklaar.djez.app, V3 repo, V4 gezinsgegevens op de server alleen voor het eigen huis, V7 eigen inlog met Face ID, V8 naar Frits alleen boodschappen (met gerecht en hoeveelheid).
- Aanname (advies): V5 recepten standaard van het hele huis, V6 plekken voor de beweging; beweging al in B2.

## Afspraak over verbruik (Jesse, 19 nov)
"Maak per onderdeel af met token inschatting voor volgende dan kies ik of je door mag." Dus: één onderdeel afmaken, overdracht pushen, dan een schatting (klein/middel/groot in verbruik) van het volgende onderdeel geven en wachten op Jesse's ja. Weeklimiet op waarschuwing tot di 24 nov 15:00 (NL).

## Wacht op Jesse
- Ja op B1c (zie takenbord).
- Bij B1: Workers Builds koppelen, Email Routing voor panklaar@djez.app, later het domein en de welkomstcode.
- Bij B5: of de naam van het gerecht van vanavond naar Frits mag (kaart "Vanavond").

## B2b (5 dec)
- R2-buckets `panklaar-fotos` en `panklaar-fotos-preview` aangemaakt (privé). Foto per recept: PUT/DELETE/GET /api/recepten/:id/foto (worker/routes/fotos.ts), in de app omgezet naar JPEG max 1600 px (src/foto.ts).
- Bewegende plaatjes: shared/beweging.ts kiest op het werkwoord, src/beweging/Beweging.tsx tekent (uit docs/ontwerp-panklaar.html). Per stap in het recept. Stil bij Minder beweging.
- Keurmeester foto's: goed; gerepareerd: losse foto's bij gelijktijdig opslaan, reuzenplaatjes (>4096 px) geweigerd. Open: gewiste recepten houden hun foto (nodig voor Terug); opruimtaak later.

## B3a (5 dec)
- Kookstand (src/kookstand/), timers op het apparaat (src/timers.ts, signaal + trillen, melding bovenin), scherm aan (wake lock), recepten zonder bereik via kopie per gebruiker (haalMetKopie).
- Keurmeester: gerepareerd: hoeveelheid van de stap zelf ("1 el olijfolie" i.p.v. recepttotaal), staptekst rekent mee met porties, timers met komma en uur, wake lock-race, kopie per gebruiker. Bekend, niet veranderd: timerlabel soms vreemd (oude app), "(300 g)" tussen haakjes schaalt niet mee, app die zonder bereik opstart toont 'Geen verbinding' (kopie pas na inloggen).

## B3b (5 dec, live)
- Wekker per timer (Durable Object TimerWekker, worker/wekker.ts), web-push zelf gebouwd (worker/push.ts, RFC 8291 + VAPID; sleutelpaar maakt de server zelf in D1 settings). Meldingen aanzetten in Jij (alleen als app op beginscherm). Migratie 0003 op preview en productie (akkoord Jesse).
- Timerlabels: wat er gaar wordt, nooit olie/boter/bouillon/water; "bak hem" kijkt terug (wens Jesse, 5 dec).
- Keurmeester: goed; gerepareerd: push volgt geen doorverwijzing, telling lopende timers.

## B4a (5 dec, live: #11, #12)
- Recept inladen uit link, foto of tekst: worker/routes/inladen.ts, worker/ai.ts (Claude claude-sonnet-5-5 via @anthropic-ai/sdk, structured output, effort low; budget $5/maand/huis in ai_usage, migratie 0004). Link: eerst JSON-LD (schema.org Recipe) zonder AI, anders AI op de paginatekst. Niets wordt bewaard tot de gebruiker het formulier bewaart.
- Getest: 24kitchen.nl levert receptgegevens (werkt zonder AI). ah.nl en leukerecepten.nl gaven 403 vanaf de cloudsessie; mogelijk ook vanaf Cloudflare. Dan meldt de app: maak een schermafbeelding en laad die in als foto.
- Nodig van Jesse: geheim ANTHROPIC_API_KEY in Cloudflare (Worker panklaar › Settings › Variables and Secrets).

## B4b (5 dec, live: #13)
- Gezinsleden met situaties en de 14 allergenen + eigen allergieën (migratie 0005 members, worker/routes/gezin.ts, shared/gezin.ts = regels uit de oude app, zonder AI). Waarschuwingen bij recept en per kookstap, met disclaimer. Alleen eigen huis, nooit naar Frits. Keuring: patronen aangevuld (eier-, -kaas, -pasta, -brood, mayo, pesto, worcestersaus); wissen maakt de gevoelige velden leeg.

## B4c (5 dec, live: #14)
- Tab Week: 7 dagen plannen (recept, wie kookt, porties), Week naar boodschappen (omgerekend, opgeteld met telOp, zonder voorraad), boodschappen afvinken/opruimen/naar voorraad, voorraad. Recept: Op de boodschappenlijst zetten. Migratie 0006 (plan met sent_at, pantry, shopping), worker/routes/plannen.ts, src/schermen/Week.tsx. Keuring: week gaat niet dubbel naar de lijst (sent_at; opnieuw kan met {opnieuw:true}), dag met privé recept van huisgenoot niet stil overschrijven. Opgelost in #15: "(300 g)" rekent mee, enkelvoud/meervoud van het hoofdwoord ("2 grote uien"), ui/uien en parmezaan samen, verpakking (blik) niet samenvoegen met vers.

## B4d (5 dec, live: #16)
- Vraagbalk in de kookstand: eerst receptAntwoord (shared/kookstap.ts, uit de oude app, zonder AI, werkt offline), anders POST /api/vraag (worker/routes/vragen.ts, beantwoordVraag in worker/ai.ts; gezinswaarschuwingen zonder namen als context; budget). Testen met echte AI kan pas met ANTHROPIC_API_KEY. Keuring: stappen worden omgerekend naar de porties, ook in de context voor de AI; lange woorden breken af. Live gecontroleerd: bundel bevat /api/vraag, zonder inlog 401 (zonder Origin 403).

## B7 (5 dec, live: #17)
- Claude-koppeling: /mcp met OAuth (worker/koppeling/oauth.ts, overgenomen uit de huishoud-app; KV panklaar-oauth 3180ef29… en panklaar-oauth-preview 7be9111c…). Scherm Toestaan (src/schermen/Toestaan.tsx, verzoek bewaard over inloggen heen) en Jij › Claude (src/onderdelen/GekoppeldeApps.tsx, ontkoppelen meteen via tabel koppelingen, migratie 0008; 0007 blijft vrij voor B5).
- Gereedschap (worker/koppeling/mcp.ts): recepten, recept (porties omrekenen), recept_toevoegen, recept_van_link (bewaart niet), week, plan_dag (kok blijft staan), boodschappen, zet_op_boodschappen. Roept dezelfde API-routes aan via handleApi + alsGebruiker (session.ts, WeakMap). Rem per gebruiker `claude:<id>`. Nooit wissen, gezin of delen.
- Keuring: alleen apps met terugadres op claude.ai/claude.com mogen zich aanmelden (anders kon een nagemaakte "Claude" toestemming lospeuteren); Toestaan toont het terugadres. Dit gat zit ook in de huishoud-app: gemeld aan Jesse, daar niets veranderd.
- Live gecontroleerd: /mcp zonder bewijs 401, metadata met panklaar-scopes, vreemde aanmelding 400.

## Slim omrekenen (6 dec, live: #18)
- Wens Jesse: niet alles gaat keer het aantal personen. shared/ingredient.ts: omrekenSoort (vast/kruid/heel/gewoon), nieuweHoeveelheid, netjesGewicht; scaleIng(t, f, {lijst}) — lijst voor de boodschappenlijst (geen ±, stuks op een halve zodat telOp goed optelt). shared/kookstap.ts: schaalStap koppelt een getal aan het juiste ingrediënt (hele naam of hoofdwoord, eenheid alleen met het woord er direct achter), ovenTip.
- Bewust anders dan de oude Panklaar (die rekende lineair). parseIng leest "± 3" gewoon als 3.
- Hollandse pot (r_bbY8Ko7xq-XLXk-h) via de Claude-koppeling in productie gezet (6 dec, op verzoek van Jesse).

## Eerstvolgende stap
B5 koppeling Frits (wacht op Frits-kant B22). Daarna B7 MCP, B8 feed vrienden. Oud: B3b: timers die afgaan als de telefoon op slot is (Durable Object + web-push; VAPID-sleutels als geheim door Jesse). Daarna B4. Oude tekst B2b: foto's bij recepten (R2 `panklaar-fotos` aanmaken, upload met soort/grootte-controle, HEIC→JPEG in de app) en de bewegende plaatjes (zie 02-schermen-en-beweging.md). Groot; mogelijk met 2 aannemers (src/beweging/ en worker/routes/fotos.ts). Daarna B3 kookstand.

Ouder:
B1c na ja van Jesse (Jesse koppelt Workers Builds, migratie 0001 op `panklaar-preview`, pull request, keurmeester, testlink + proef-koppellink).

## Valkuilen
- Sinds de route panklaar.djez.app in wrangler.jsonc staat, geeft `wrangler dev` dat adres als host; lokaal testen daarom met `--local-upstream localhost:<poort>` (staat in scripts/e2e-server.ts en npm start).
- Welkomstlink: de app accepteert nu elke code (ook spaties, %-gecodeerd) en leest een link ook in een tabblad dat al open was (5 dec, na schermafbeelding van Jesse met "Nog niet ingericht").
- Voor Jesse's stap "Cloudflare koppelen" (B1c) ligt al een werkbon van een eerdere sessie: https://claude.ai/artifact/9134piBLqZ3TzXqGmv5CUP (gemeld door de Frits-regie, 19 nov). Eerst lezen en controleren of hij nog klopt (Worker-naam `panklaar`, branch `stap/b1-inloggen`).
- Oude timerlabels zijn soms vreemd (stap 2 risotto: "olijfolie" i.p.v. "kip"). Bewust gelijk gehouden; verbeteren mag in B3 met Jesse's akkoord (zie ideeen.md).
- e2e: een `__Host-`-koekje kan Playwright niet zetten op http://localhost; stuur het als Cookie-kop in een request-context.
- e2e: het tweede huis bestaat alleen via SQL op de lokale testdatabase (inrichten kan maar één keer).
- Zie `docs/werktekening/04-bouwstappen.md`, onderaan.
- De oude Panklaar (`JesseBoontje/Panklaar`) en Frits (`JesseBoontje/frits`) alleen lezen.
