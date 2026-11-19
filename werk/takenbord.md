# Takenbord

Werkwijze: per onderdeel afmaken, dan schatting van het volgende en wachten op Jesse's ja.

| Taak | Wie | Branch | Stand | Volgende stap |
|---|---|---|---|---|
| B1a App start weer: startscherm, Jij, huisstijl, router per onderdeel, unit- en rechtentest | architect | `stap/b1-inloggen` (vanaf `stap/p0-p1-inloggen`) | wacht op Jesse | Ja van Jesse |
| B1b Rekenregels uit de oude app naar `shared/` met tests | aannemer A | `functie/b1-rekenregels` | wacht op Jesse | Kan naast B1a |
| B1c Proeflink en keuring: Workers Builds (Jesse), migratie op preview, keurmeester, testlink | architect + keurmeester | `stap/b1-inloggen` | wacht op B1a | Jesse koppelt Workers Builds |
| B1d Live: panklaar.djez.app, welkomstcode, migratie productie, mergen | architect + Jesse | main | wacht op B1c | |
