# 02 · Schermen en beweging

## Uiterlijk: hetzelfde als nu

- Pen op papier: papierkleur `--paper #efe9dd`, kaarten `--card #e7ded0`, inkt `--ink #3a302a`. 's Avonds en bij donker de groengrijze variant uit de oude `index.html`.
- Handschrift uit het systeem (`'Segoe Print','Bradley Hand','Chalkboard SE','Comic Sans MS',cursive`). Op de iPhone wordt dat Chalkboard of Bradley Hand, net als nu.
- Wiebelende randen met de SVG-filters `#wobble`, `#wobble-h` en `#wobble-rough`. Geen filter op een vak met invoervelden (Safari-valkuil uit v40).
- Getekende inline-SVG-iconen, nooit emoji. Het getekende pannetje is het logo.
- Kleuren per soort recept (ontbijt, lunch, diner …) zoals nu.
- Terugvegen van links naar rechts gaat overal terug.

## Schermen

Onderbalk met vier knoppen, zoals nu: **Start**, **Recepten**, **Week**, **Jij**.

| Scherm | Wat erop staat |
|---|---|
| Start | Vanavond (gerecht, wie kookt, "begin om 17:50"), lopende timers, "Wat zullen we koken?", recept inladen |
| Recepten | Kaartjes per soort, zoeken, lang indrukken voor bekijken, bewerken, foto of wissen. Per kaartje: privé of huis |
| Recept | Foto in een getekend lijstje, porties, ingrediënten, stappen, tips om aan te vinken, waarschuwingen per gezinslid, knop "Koken" |
| Kookstand | Eén stap groot, met het bewegende plaatje, de hoeveelheden bij die stap, een preview van de volgende stap, timers en de vraagbalk |
| Week | Zeven dagen. Tik een dag en kies een recept en wie kookt. "Week naar boodschappen" en, als de koppeling aan staat, "Naar Frits" |
| Boodschappen | Per gerecht, opgeteld. Voorraad met foto of typen |
| Jij | Gezinsleden, voorkeuren, apparatuur, huisgenoten, koppeling met Frits, meldingen, AI-gebruik, back-up, oude Panklaar overzetten, uitleg |

## Bewegende plaatjes

Doel: tijdens het koken zie je in één oogopslag wat je moet doen, als een tekening die beweegt. Geen video's en geen AI: een vaste set getekende SVG-animaties, gekozen op het werkwoord in de stap.

### De set (eerste versie)

| Beweging | Herkend aan | Wat je ziet |
|---|---|---|
| `bakken` | bak, braad, fruit, schroei, rooster (pan) | pan op een vlammetje, spatjes vet, het ingrediënt sist |
| `roeren` | roer, schep om, meng door | lepel die rondjes draait in de pan |
| `koken` | kook, breng aan de kook, laat sudderen, blancheer | pan met bubbels en opstijgende damp |
| `snijden` | snijd, snipper, hak, rasp | mes dat op een plank op en neer gaat, stukjes schuiven opzij |
| `oven` | oven, bak af (minuten en graden), gratineer | ovendeur met gloed en warmtegolfjes, de graden in handschrift |
| `kloppen` | klop, mix, pureer | garde die heen en weer gaat in een kom |
| `rusten` | laat rusten, dek af, laat afkoelen, laat trekken | deksel op de pan, een klokje tikt rustig |
| `opdienen` | serveer, schep op, maak af, garneer | bord met damp, een blaadje dwarrelt erop |
| `pan` (reserve) | alles wat niet herkend wordt | het pannetje met een beetje damp |

- `shared/beweging.ts` kiest de beweging uit de staptekst, zoals de oude app het timerlabel kiest. Bij twee werkwoorden telt het laatste werkwoord dat bij de tijd hoort ("bak 5 minuten" → bakken).
- In de bewerkmodus kun je de beweging per stap met de hand kiezen. Dat staat dan in `recipe_steps.beweging`.
- De ingrediënten van de stap "vallen" bij het openen van de stap als kleine getekende etiketjes de pan in.
- Unit-test met alle stappen uit de voorbeeldrecepten: elke stap krijgt de verwachte beweging.

### Overige beweging

- **Timer**: een getekende ring die met potlood leegloopt. Bij nul wiebelt het pannetje en klinkt een signaal. De melding komt ook als de telefoon op slot is (via de server).
- **Recept openen**: de titel wordt in handschrift "geschreven" (de lijn tekent zich). De foto schuift in zijn lijstje.
- **Volgende stap**: het papier schuift als een bladzijde opzij.
- **Tip aanvinken**: de tip glijdt als een nieuwe stap tussen de andere stappen.
- **Laden**: het pannetje met opstijgende damp (vervangt de draaiende cirkel).

### Spelregels

- Elke beweging duurt kort en loopt rustig in een lus: geen knipperen, niets sneller dan 2 keer per seconde.
- Bij "Minder beweging" op de iPhone (`prefers-reduced-motion`) staat alles stil op de mooiste stand.
- In de kookstand mag het scherm niet op slot gaan (wake lock), zoals nu.
- Alles in SVG en CSS, geen zware bibliotheek. Elke beweging is één component in `src/beweging/`.
- Meet het: een kookstap met beweging blijft vloeiend op een oudere iPhone (60 beelden per seconde in Safari, gecontroleerd met de webkit-test van Playwright).

Voorbeelden van elke beweging: `docs/ontwerp-panklaar.html`.
