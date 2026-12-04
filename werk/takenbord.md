# Takenbord

Werkwijze: per onderdeel afmaken, dan schatting van het volgende en wachten op Jesse's ja.

| Taak | Wie | Branch | Stand | Volgende stap |
|---|---|---|---|---|
| B1a App start weer: startscherm, Jij, huisstijl, router per onderdeel, unit- en rechtentest | architect | `stap/b1-inloggen` | **af** (19 nov): build groen, 12 e2e-tests groen (inrichten, Face ID, uitnodigen, rechten, 390 px) | — |
| B1b Rekenregels uit de oude app naar `shared/` met tests | architect (zelf, goedkoper dan een aannemer) | `stap/b1-inloggen` | **af** (19 nov): 10 unit-tests groen, 150 uitkomsten gelijk aan de oude app | — |
| B1c Proeflink en keuring: Workers Builds (Jesse), migratie op preview, keurmeester, testlink | architect + keurmeester | `stap/b1-inloggen` | wacht op Jesse | Pull request #2 open, geen Cloudflare-check: Worker `panklaar` bestaat maar hangt niet aan de repo. Jesse: Worker panklaar › Settings › Build › Connect |
| B1d Live: panklaar.djez.app, welkomstcode, migratie productie, mergen | architect + Jesse | main | wacht op B1c | |
