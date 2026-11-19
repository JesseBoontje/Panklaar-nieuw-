# Overdrachtsbon

Laatst bijgewerkt: 19 november 2026, door de Panklaar-architect (session_01XiEucmzj1ynps43wY7bKim).

## Waar Jesse om vroeg (zijn woorden)
"Bouw eerst een werktekening. Bouw daarna op een efficiënte manier Panklaar stap voor stap."

## Wat af is
- Werktekening op branch `werktekening`: `docs/werktekening/` (README met besluiten V1–V8, 01–03, en `04-bouwstappen.md` met B1–B6, aannemers, vaste migratienummers en een keurlijst per stap), `CLAUDE.md`, deze map `werk/`.

## Wat half is
- B1 op branch `stap/p0-p1-inloggen` (vorige sessie): inlog-server (passkeys, mailcode, sessies, uitnodigen, koppellink), inlogschermen, migratie `0001_inloggen.sql`, `wrangler.jsonc` met D1 `panklaar` (230a7e4a…) en `panklaar-preview` (fe7ba79d…). Migraties nog niet toegepast. **Build faalt**: `src/app.tsx` ontbreekt. Geen tests. Geen Workers Builds, geen proeflink.

## Besluiten van Jesse
- V1 eigen Worker in bestaand account, V2 panklaar.djez.app, V3 repo, V4 gezinsgegevens op de server alleen voor het eigen huis, V7 eigen inlog met Face ID, V8 naar Frits alleen boodschappen (met gerecht en hoeveelheid).
- Aanname (advies): V5 recepten standaard van het hele huis, V6 plekken voor de beweging; beweging al in B2.

## Wacht op Jesse
- Akkoord op de werktekening (en dan pull request naar main).
- Keuze verbruik: weeklimiet op waarschuwing tot di 24 nov 15:00 (NL). Nu bouwen of na dinsdag.
- Bij B1: Workers Builds koppelen, Email Routing voor panklaar@djez.app, later het domein en de welkomstcode.
- Bij B5: of de naam van het gerecht van vanavond naar Frits mag (kaart "Vanavond").

## Eerstvolgende stap
Na akkoord: branch `stap/b1-inloggen` vanaf main, met de commits van `stap/p0-p1-inloggen` erop. `src/app.tsx` met startscherm, Jij, huisstijl; router per onderdeel (`worker/routes/`); rechtentest en unit-tests; aannemer A port de rekenregels naar `shared/`. Dan Jesse vragen Workers Builds te koppelen.

## Valkuilen
- Zie `docs/werktekening/04-bouwstappen.md`, onderaan.
- De oude Panklaar (`JesseBoontje/Panklaar`) en Frits (`JesseBoontje/frits`) alleen lezen.
