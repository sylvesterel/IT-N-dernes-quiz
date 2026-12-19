> Hint-teksterne er forenklet (kortere og mere direkte). Gældende tekst står i quiz.json. Barbie Girl (plads 7) bruger nu quality-attribute-scenariets 6 dele (07._quality_attributes/README.md, Part 4, l. 85) i stedet for REST-constraints, fordi antallet af REST-constraints er tvetydigt (5 eller 6).

# Hints til runde 1

Runde 1 er en almindelig musikquiz med **8 årstalsspørgsmål**. Alle sangene er danske klassikere, og hvert spørgsmål har et hint fra pensum. Branco-speedrunden og Gilli-runden har ingen hints og står ikke her.

Hvert hint er et lille regnestykke: et tal fra et begreb i **undervisningsmaterialet** giver sangens udgivelsesår. Hintet vises med det samme (`hintAfterSeconds: 0`), men de hurtigste svar giver stadig mest på grund af hastighedsbonussen.

**Regel:** tallet må ikke kunne aflæses eller tælles i universets tegning, i telefonens ikon eller i svarmulighederne. Man skal *kende* begrebet. Tallet er heller aldrig lig med sangnummeret ("Sang n/8" i toppen).

Hint-kilderne er forelæsningsslides fra *Forretningsdesign og -analytics* og session-READMEs fra kursus-repoet [EK_ITA_SWA_2026_fall](https://github.com/Ek-Ita-Swa-Iti/EK_ITA_SWA_2026_fall) (commit `b798903`). Opgaver, cases, gruppeopgaver, simulationsspil og eksamensmateriale er ikke brugt.

## Årstallene

Danske klassikere fra 70'erne til 2010'erne, så årtiet kan gættes på lyden. Året er første udgivelse.
- Alle 8 år er forskellige.
- Ingen forkert svarmulighed er en anden sangs rigtige år.
- Hver sang er tjekket mod to uafhængige kilder, og single og album er fra samme år.

| Plads | Sang | År | Kilder |
|---|---|---|---|
| 1 | De Nattergale – It's Hard to Be a Nissemand (julesang) | 1991 | [Wikipedia: The Julekalender](https://en.wikipedia.org/wiki/The_Julekalender) (album "Songs From The Julekalender" 1991) · [Apple Music: single](https://music.apple.com/dk/album/its-hard-to-be-a-nissemand-single/1496610329) (1991) og [album](https://music.apple.com/dk/album/songs-from-the-julekalender-music-from-the-original/1445844662) (1991) |
| 2 | Gasolin' – Kvinde min | 1975 | [Wikipedia: Gas 5](https://en.wikipedia.org/wiki/Gas_5) (album 14.10.1975, single 1975) · [MusicBrainz: Gas 5](https://musicbrainz.org/release-group/a79bf0d4-716d-3db9-b1d5-919b4fe3ec51) · [Apple Music](https://music.apple.com/dk/album/gas-5/331505592) (1975-10-14) |
| 3 | TV-2 – De første kærester på månen | 2005 | [da.wikipedia: albummet](https://da.wikipedia.org/wiki/De_f%C3%B8rste_k%C3%A6rester_p%C3%A5_m%C3%A5nen) (7.11.2005) · [Apple Music: single](https://music.apple.com/dk/album/de-f%C3%B8rste-k%C3%A6rester-p%C3%A5-m%C3%A5nen-single/696543205) (21.10.2005) og [album](https://music.apple.com/dk/album/de-f%C3%B8rste-k%C3%A6rester-p%C3%A5-m%C3%A5nen/696580891) (7.11.2005) |
| 4 | Medina – Kun for mig | 2008 | (uændret fra tidligere) |
| 5 | Laban – Hvor ska' vi sove i nat? | 1982 | [Wikipedia: Laban (band)](https://en.wikipedia.org/wiki/Laban_(band)) (single marts 1982, album okt. 1982) · [MusicBrainz: Laban](https://musicbrainz.org/release-group/8bbb9bdf-077d-46f9-bac3-8e4927c936e3) (1982) |
| 6 | Lukas Graham – 7 Years | 2015 | (sat ind af koordinatoren, ikke genverificeret her) |
| 7 | Aqua – Barbie Girl | 1997 | [Wikipedia: Barbie Girl](https://en.wikipedia.org/wiki/Barbie_Girl) (single 14.05.1997) · [MusicBrainz: Barbie Girl](https://musicbrainz.org/release-group/33d83c7d-280e-3ca6-98ff-4e473b4252e8) (1997-05-14) |
| 8 | Brødrene Olsen – Smuk som et stjerneskud | 2000 | [da.wikipedia](https://da.wikipedia.org/wiki/Smuk_som_et_stjerneskud) (single 19.02.2000) · [Wikipedia: Fly on the Wings of Love](https://en.wikipedia.org/wiki/Fly_on_the_Wings_of_Love) (2000, Melodi Grand Prix 19.02.2000) · Apple Music (2000-05-11) |

**Fravalgt, fordi året er tvetydigt:**

| Sang | Hvorfor |
|---|---|
| Shu-bi-dua – "Fed rock" | Single 1973, album 1974 |
| Shu-bi-dua – "Den himmelblå" | Kilderne siger både 1975 og 1980 |
| Tobias Rahim – "Stor mand" | Single 2021, album 2022 |
| Rasmus Seebach – "Lidt i fem" | Album 2009, single 2010 |

Rasmus Seebach – "I mine øjne" (2011) er også fravalgt. 2011 er en forkert svarmulighed hos 7 Years på plads 6.

## Hints

| Plads | Sang (år) | Univers | Hint | Regnestykke | Kilde | Citat fra kilden | Hvorfor tallet ikke kan ses |
|---|---|---|---|---|---|---|---|
| 1 | It's Hard to Be a Nissemand (1991) | swot | SWOT'ens interne felter får input fra Business Model Canvas. Hvor mange byggeklodser? Gang med 10, læg 1901 til. | 9 × 10 + 1901 | *3. Business Model patterns, situationsanalyse og strategi.pdf*, slide 6 | "9 building blocks: 1. The value proposition … 9. The cost structure" | SWOT-skærmen viser 4 kvadranter. BMC er ikke tegnet. |
| 2 | Kvinde min (1975) | docker | nginx i kursets compose-eksempel lytter i containeren på HTTP's standardport. 1895 + porten. | 1895 + 80 | `05._docker_compose/README.md` l. 81–83 og `04._networking/README.md` l. 46 | `image: nginx:alpine` … `- "8080:80"` og "`:80` = HTTP" | Terminalen viser containere, ID'er og oppetider, ingen porte. |
| 3 | De første kærester på månen (2005) | http | Du POST'er til GitHubs API uden token. Hvilken statuskode får du? 1604 + koden. | 1604 + 401 | `03._bash_and_http/README.md` l. 116 | "→ 401: no token, GitHub can't tell who you are" | Panelet viser "GET …" og "200 OK", aldrig 401. |
| 4 | Kun for mig (2008) | bpmn | Hvor mange slags events skelner BPMN mellem efter deres plads i flowet? 2005 + antallet. | 2005 + 3 | *5. BPMN intro 1.pdf*, slide 21 | "Start Event" · "Intermediate Event" · "End Event" | Kun start- og slut-event er tegnet. Tæller man dem, giver det 2007, og det er ikke en svarmulighed. |
| 5 | Hvor ska' vi sove i nat? (1982) | bmc | Værditilbuddet zoomes ind i en Value Proposition Canvas. Hvor mange felter har den i alt? 1976 + antallet. | 1976 + 6 | *4. Value proposition canvas og BMC TO-BE.pdf*, slide 3–4 | "… består af to dele – en Customer Profile og et Value Map" (felterne er nummereret 1–6) | Skærmen viser BMC med 9 felter. VPC er ikke tegnet. |
| 6 | 7 Years (2015) | tows | TOWS' eksterne felter (O og T) fodres bl.a. af Porters model. Hvor mange forces har den? 2010 + antallet. | 2010 + 5 | *3. Business Model patterns…pdf*, slide 7 | Figuren "Porter's Five Forces" under "Konkurrence" | TOWS-skærmen viser 4 felter og 4 akser. Porter er ikke tegnet. |
| 7 | Barbie Girl (1997) | layers | Layered system er én af de REST-constraints, vi gennemgik. Hvor mange var der i alt? 1992 + antallet. | 1992 + 5 | `10._rest_api_architecture_1/README.md` l. 39–60 | Client–server · Stateless · Cacheable · Uniform interface · Layered system | Skærmen viser 4 lag. Constraints er ikke tegnet. |
| 8 | Smuk som et stjerneskud (2000) | regression | Under hvilken p-værdi kaldes en sammenhæng statistisk signifikant? Gang med 100 og læg 1995 til. | 0,05 × 100 + 1995 | *2026-10 Datavisualisering 10 - Korrelationskoefficienten.pdf*, slide 3 | "< 0.05 · Statistisk signifikant" | Plottet viser R² = 0,98, y-aksen 0–100 og årstal. 0,05 vises ikke. |

Ekstra hint-kilder, der ikke bruges lige nu, men er tjekket, hvis et hint skal skiftes:

| Univers | Hint | Kilde |
|---|---|---|
| network | HTTPS-porten 443 | `04._networking/README.md` l. 46 |
| sipoc | 7 typer spild i Lean | *Dette_er_lean.pdf*, side 4 (bogens s. 75) |

`hint.source` i `quiz.json` er kun dokumentation og sendes aldrig til klienterne.
