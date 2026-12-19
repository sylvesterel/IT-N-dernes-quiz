# CONTRACT — Julefrokost i produktion

Fælles aftale mellem server, storskærm og mobil. Ændres kun af den, der samler (hovedagenten).

## 0. Filer og ejerskab

| Fil | Ejer |
|---|---|
| `package.json` (allerede installeret), `public/shared/theme.css`, `CONTRACT.md`, `bots.js` | hovedagent |
| `server.js` (HTTP, Socket.IO, sikkerhed), `game.js` (state machine, point, holddeling, persistens) | server |
| `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `start.sh`, `stop.sh`, `.env.example`, `.gitignore` | server |
| `public/host/**` (storskærm: `index.html`, `host.js`, `host.css`, evt. flere ES-moduler) | storskærm |
| `public/play/**` (mobil: `index.html`, `play.js`, `play.css`, `notinvited.html`, `ended.html`) | mobil |
| `content/quiz.json` | mobil |
| `README.md`, `PLAYLIST.md` | hovedagent |

Ingen build-step, ingen TypeScript, ingen tests. Node 22, Express 5, Socket.IO 4. ES-moduler overalt (`"type": "module"`).

## 1. Porte og URL'er

Én Node-proces, to `http.Server` med hver sin Express-app og hver sin `socket.io` `Server`, delt state i `game.js`.

**Spillerport 3000** (eneste port cloudflared rammer):

| Metode + sti | Svar |
|---|---|
| `GET /?k=<joinToken>` | `public/play/index.html` hvis `k` er korrekt, ellers `public/play/notinvited.html` (status 403) |
| `GET /play/*` | statiske filer fra `public/play/` |
| `GET /shared/*`, `/fonts/<pakke>/*`, `/vendor/gsap.min.js`, `/vendor/confetti.js` | se §1.1 |
| `GET /socket.io/socket.io.esm.min.js` | serveres af socket.io selv (`serveClient: true`) |
| `GET /api/state` | spillervisning (§4) for token i header `x-player-token`; 401 `{error:"unknown"}` hvis token er ukendt/smidt ud |
| `POST /api/join` | body `{k, name}` → `200 {token, state}`; fejl: `403 {error:"badkey"}`, `403 {error:"locked"}`, `403 {error:"full"}`, `400 {error:"name"}`, `429 {error:"slow"}` |
| `POST /api/teamname` | header-token, body `{name}` → `200 {state}`; kun kaptajnen, kun før runde 1's første spørgsmål er vist; `403 {error:"notcaptain"}`, `409 {error:"late"}`, `409 {error:"taken"}` (navn i brug), `400 {error:"name"}` |
| `POST /api/captain` | header-token, body `{}` → `200 {state}`; `409 {error:"taken"}` hvis holdet allerede har kaptajn |
| `POST /api/answer` | header-token, body `{qid, value}` → `200 {state}`; `403 {error:"notcaptain"}`, `409 {error:"closed"}`, `400 {error:"value"}` |
| `POST /api/react` | header-token, body `{emoji: 0..4}` → `204`; `429` ved for mange |
| alt andet | 404-side (lille julet tekst) |

Efter `EXPIRES_AT`: alle stier på begge porte svarer `public/play/ended.html` ("Festen er slut"), API'er `410 {error:"ended"}`.

**Værtsport 3001** (kun `127.0.0.1:3001` på værten):

| Sti | Svar |
|---|---|
| `GET /` | `public/host/index.html` |
| `GET /host/*` | statiske filer fra `public/host/` |
| `GET /shared/*`, `/fonts/*`, `/vendor/*` | som port 3000 |
| `GET /qr.svg` | SVG-QR (pakken `qrcode`, server-side) af den aktuelle join-URL; `Cache-Control: no-store` |

Port 3001 afviser requests, hvis `Host` ikke er `localhost:3001` eller `127.0.0.1:3001` (DNS-rebinding), og Socket.IO afviser handshakes, hvis `Origin` ikke er `http://localhost:3001` / `http://127.0.0.1:3001`.
Port 3000 afviser Socket.IO-handshakes, hvor `Origin`s host ≠ `Host`-headeren.

### 1.1 Statiske biblioteker og fonte
- `/fonts/<pakke>/...` → `node_modules/@fontsource/<pakke>/` (fredoka, jetbrains-mono, playfair-display, permanent-marker). Brug `<link rel="stylesheet" href="/shared/theme.css">` — den har `@font-face` og CSS-variabler.
- `/vendor/gsap.min.js` → `node_modules/gsap/dist/gsap.min.js` (klassisk `<script>`, global `gsap`).
- `/vendor/confetti.js` → `node_modules/canvas-confetti/dist/confetti.browser.js` (global `confetti`). Brug **altid** `confetti.create(canvas, {resize: true, useWorker: false})` (CSP tillader ikke blob-workers).
- Socket.IO-klient: `import { io } from "/socket.io/socket.io.esm.min.js";`

### 1.2 Content-Security-Policy (begge porte)
```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;
font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'
```
Altså: **ingen inline `<script>`**, ingen `onclick=""`, ingen `eval`. Inline `style`-attributter og JS-styling er ok.
Brugerdata (navne) indsættes **kun** med `textContent` (aldrig `innerHTML`). `innerHTML` må kun bruges med egne, konstante skabeloner.

## 2. `content/quiz.json`

```json
{
  "title": "Julefrokost i produktion",
  "teams": [
    { "name": "The Containers",          "color": "#2496ed" },
    { "name": "404 Julemand Not Found",  "color": "#e63946" },
    { "name": "SWOT-nisserne",           "color": "#2bb673" },
    { "name": "BPMN-banditterne",        "color": "#ffb703" },
    { "name": "Port 8080",               "color": "#9b5de5" }
  ],
  "rounds": [
    {
      "type": "music",
      "title": "Hint fra semesteret",
      "subtitle": "Gæt årstallet. Kan I ikke? Vent på hintet fra pensum.",
      "seconds": 45, "hintAfterSeconds": 0,
      "points": 400, "speedBonus": 600,
      "standingsEvery": 100,
      "songs": [
        {
          "artist": "Wham!", "title": "Last Christmas",
          "year": 1984, "wrongYears": [1982, 1986, 1988],
          "universe": "swot",
          "hint": {
            "topic": "business",
            "text": "SWOT har et antal felter. Gang det med 496.",
            "source": "Forretningsdesign/Uge 3 - Strategisk analyse.pdf, slide 12"
          }
        }
      ]
    },
    {
      "type": "year",
      "title": "GILLI-RUNDEN",
      "subtitle": "Dansk Kulturarv i rapform",
      "seconds": 20, "minYear": 2010, "maxYear": 2026,
      "scoring": [
        { "maxDiff": 0, "points": 1000 },
        { "maxDiff": 1, "points": 500 },
        { "maxDiff": 2, "points": 250 }
      ],
      "speedBonus": 300, "bonusMaxDiff": 1,
      "standingsEvery": 100,
      "songs": [
        { "artist": "Gilli", "title": "Tidligt op", "year": 2016 }
      ]
    }
  ]
}
```
- **Runde 1 er kun musikspørgsmål** ("Hvilket år udkom sangen?", fire årstal). Hint-spørgsmål og 50/50 er fjernet.
- `hint.text` er et lille regnestykke ud fra et begreb i **undervisningsmaterialet** (aldrig opgaver), som giver det rigtige år, fx "Find standardporten for SSH. 1962 + porten = året." Hintet vises, når timeren starter (`hintAfterSeconds: 0`); en værdi > 0 giver en nedtælling først.
- `hint.topic` ∈ `"business"` (Forretningsdesign og analytics), `"infra"` (IT-infrastruktur), `"software"` (softwarearkitektur).
- `hint.source` er kun til dokumentation (sendes aldrig til klienter).
- `universe` ∈ `"swot" | "tows" | "bpmn" | "docker" | "bmc" | "network" | "layers" | "regression" | "http" | "sipoc"`. Hver bruges præcis én gang i runde 1 og bestemmer det visuelle univers for spørgsmålet (§10.1). Runde 2 har altid universet `"gangster"`.
- Ingen backticks/markdown i tekster. Ren tekst.
- Årstalsmuligheder vises sorteret stigende.

## 3. Trin (state machine)

Spillet er en **lineær liste af trin** genereret fra `quiz.json`. `state.step` er et indeks. `next` = +1, `back` = −1. Alt andet (spørgsmålsstatus, point) **udledes** af hvor `step` står, så frem/tilbage aldrig kan give point to gange.

Question-id'er: runde 1 sang n (1-baseret): `r1s{n}`. Runde 2 sang n: `r2s{n}`.

Trinobjekt (sendes som `step` i begge visninger):
```js
{ i, type, round, song, qid, sub, n }
// type: "lobby" | "teams" | "intro" | "q" | "standings" | "final"
// round: 1|2|null, song: 1-baseret|null, qid: string|null, sub: "shown"|"open"|"closed"|"revealed"|null
// n: kun på standings: 1-baseret løbenummer for stillingen (bruges til at skifte graftype)
```
Rækkefølge:
```
lobby
teams                         (indgang fra lobby: holddeling + lås lobby; kaptajner vælges her)
intro(round 1)
for hver sang n i runde 1:
  q r1s{n}: open, closed, revealed            (timeren starter, så snart spørgsmålet vises)
  standings  (hvis n % standingsEvery == 0 eller sidste sang)
intro(round 2)
for hver sang n i runde 2:
  q r2s{n}: open, closed, revealed
  standings  (hvis n % standingsEvery == 0, men IKKE efter sidste sang)
final
```
Udledt status for et spørgsmål: `hidden` hvis `step` er før spørgsmålets første trin; trinnets `sub` hvis `step` står på et af dets trin; `revealed` hvis `step` er efter.

Regler ved trinskift:
- Ind i `open` (fremad eller baglæns): ny fuld timer (`durationMs`), eksisterende svar bevares og kan ændres.
- Hintet låses op, når timeren har kørt `hintAfterSeconds` (pause tæller ikke). Serveren sender en ny state i det øjeblik.
- `open` → `closed` sker **automatisk** når timeren er 0 (og ikke pauset). Når alle hold med medlemmer har et svar, lukker spørgsmålet med det samme.
- `closed` → `revealed` sker **automatisk** 1,5 s efter `closed` (hvis step stadig er det samme).
- `revealed` → næste trin sker **kun** ved værtens `next`.
- Ind i `teams` fra `lobby`: holddeling (§6), lobby låses, kaptajner nulstilles. (Tilbage til lobby og frem igen = ny deling.)
- Point er altid `sum(points for afslørede spørgsmål) + adjustments[team]`.

## 4. Point
- `r1s{n}`: rigtigt = `points + round(speedBonus * msLeft / durationMs)` (400 + op til 600). Hastighed betyder meget: hintet giver det rigtige svar, men koster tid.
- `r2s{n}`: `diff = |gæt − år|`, første række i `scoring` med `diff <= maxDiff` giver point, ellers 0. Bonus `round(speedBonus * msLeft / durationMs)` kun hvis `diff <= bonusMaxDiff`.
- `msLeft` = resterende ms på serverens timer, da holdets **seneste** svar blev modtaget.

## 5. Socket.IO

### Port 3000 (spillere) — kun push
- Klient forbinder med `io({ auth: { token } })`. Ukendt token → serveren sender `state` med `{ screen: "unknown" }` og afbryder.
- Server → klient: `state` = spillervisning (§7.2), sendes ved enhver ændring. Klienten sender **ingen** events; alle handlinger går over HTTP (§1). Faldback: når socket er nede, poller klienten `GET /api/state` hvert 3. s.
- Server → klient: `kicked` (ingen payload) før disconnect.
- `maxHttpBufferSize: 1e4`.

### Port 3001 (vært)
- Server → klient: `state` = værtsvisning (§7.1) ved enhver ændring.
- Server → klient: `fx`:
  - `{ type: "answered", teamId }` (et hold har sendt/ændret svar — **aldrig indhold**)
  - `{ type: "react", teamId, emoji }` (`emoji` er selve tegnet fra `REACTIONS`)
  - `{ type: "joined", name }`
  - `{ type: "captain", teamId, name }`
  - `{ type: "teamname", teamId, name }` (holdet har valgt/ændret navn)
- Klient → server: `cmd` med ét af:
  - `{ type: "next" }`, `{ type: "back" }`
  - `{ type: "pause" }` (toggle pause på åben timer)
  - `{ type: "restart" }` (aktuelt spørgsmål: slet holdenes svar, gå til `open` med fuld timer)
  - `{ type: "adjust", teamId, delta }` (delta = ±100)
  - `{ type: "resetCaptain", teamId }`
  - `{ type: "kick", playerId }`
  - `{ type: "toggleLock" }` (åbn/lås lobby; nye spillere efter holddeling sættes på det mindste/svageste hold)

`REACTIONS = ["🎄", "🔥", "😂", "👏", "🎅"]` (index 0–4).

## 6. Holddeling og holdnavne
Join kræver kun navn (ingen selvvurdering).
`n` spillere → `k = max(1, min(5, floor(n/2)))` hold (hold-id 0..k−1; farve fra `quiz.teams[id].color`).
Spillerne blandes tilfældigt og fordeles round-robin, så størrelser afviger højst med 1. Sene gæster kommer på det mindste hold (tomme hold springes over).

Holdnavn: kaptajnen vælger det (POST /api/teamname) under hold-trinnet, indtil runde 1's første spørgsmål vises. 1–24 tegn, renses som spillernavne, unikt blandt holdene (uden forskel på store/små bogstaver). Indtil da hedder holdet `quiz.teams[id].name` (fx "The Containers"), og `nameChosen` er false. `quiz.teams[].name` bruges også som forslag på telefonen. **Holdnavne er brugerdata: kun `textContent`/SVG-text, aldrig innerHTML.**

## 7. Visninger (payloads)

### 7.1 Værtsvisning (`state` på port 3001)
```js
{
  ended: false,
  joinUrl: "https://xxx.trycloudflare.com/?k=..." | null,   // null hvis endnu ingen tunnel/PUBLIC_URL
  step: { i, type, round, song, qid, sub },
  stepCount: 123,
  flow: [ { kind: "start"|"task"|"gateway"|"end", label: "Sang 3", round: 1|2|null, from: stepIdx, to: stepIdx } ],
  flowIndex: 4,                       // index i flow for nuværende step
  lobbyLocked: true,
  teamsWanted: 5, teamsPlanned: 4, teamsMax: 5,   // valgt antal hold (standard 5) / faktisk ved næste deling (højst ét pr. spiller); cmd { type: "setTeams", n: 2..teamsMax } i lobbyen
  players: [ { id, name, teamId: 0..4|null, connected: true } ],   // ingen vurderinger
  teams: [ { id, name, nameChosen, color, captainId|null, captainName|null, memberIds: [...], score } ],
  history: [ { label: "Sang 1", scores: { "0": 300, "1": 0, ... } } ],   // kumulativ efter hver afsløret sang
  round: { type: "music"|"year", title, subtitle, index: 1|2, songCount,
           minYear, maxYear, seconds, scoring, speedBonus, bonusMaxDiff /* kun year */ } | null,
  question: null | {
    id, kind: "main"|"year", universe: "swot"|…|"gangster", song,
    text,                                            // "Hvilket år udkom sangen?"
    options: ["1982","1984",...] | null,             // main: 4 årstal stigende; year: null
    optionLabels: ["S","W","O","T"] | null,          // etiketter pr. univers (§10.1)
    hint: null | { topic, text },                    // null indtil låst op
    hintInMs: number | null,                         // ms til hintet låses op (null hvis låst op / intet hint)
    minYear, maxYear,                                // kun year
    status: "shown"|"open"|"closed"|"revealed",
    durationMs, remainingMs, paused,
    answeredTeamIds: [0, 3],
    reveal: null | {                                 // kun når status == "revealed"
      correctIndex,                                  // main
      year,                                          // korrekt år
      title, artist,
      results: [ { teamId, value, correct, diff, points, bonus, msLeft } ],  // value = index eller år
      closest: [teamId], fastest: teamId|null        // kun year
    }
  },
  final: null | { podium: [ { teamId, score, place } ] }   // kun når step.type == "final"
}
```
**Titel, kunstner, år og `correctIndex` er `null`/fraværende indtil `revealed`. Hintets tekst er `null` indtil det er låst op.**

### 7.2 Spillervisning (`state` på port 3000 og `GET /api/state`)
```js
{
  screen: "play" | "unknown" | "ended",
  serverNow: 1734450000000,
  me: { id, name, teamId|null, isCaptain },
  team: null | { id, name, nameChosen, canRename, color, captainId|null, captainName|null, score, place, teamCount, memberNames: [...] },
  nameSuggestions: ["The Containers", ...],   // quiz.teams[].name der ikke er i brug af ANDRE hold (holdets eget standardnavn er med)
  lobbyLocked,
  step: { i, type, round, song, qid, sub },
  round: { type, title, subtitle, index, songCount } | null,
  liveQid: "r1s3" | null,           // spørgsmålet på det aktuelle trin
  questions: [                       // ALLE spørgsmål med udledt status != hidden, i rækkefølge
    {
      id, kind, universe, round, song,
      text, options | null, optionLabels | null, minYear, maxYear,
      hint: null, hintInMs: null,           // hintet vises KUN på storskærmen
      status, durationMs, remainingMs, paused,
      answer: null | { value, msLeft },     // holdets seneste svar
      reveal: null | { correctIndex, year, title, artist, correct, diff, points, bonus }   // holdets eget resultat
    }
  ],
  final: null | { place, teamCount, score }
}
```
Tid: klienten regner sin egen deadline = `Date.now() + remainingMs` ved modtagelse (stol ikke på ure).

## 8. Persistens
`data/state.json` skrives atomisk (tmp + rename) efter hver ændring. Indeholder `joinToken`, `step`, `lobbyLocked`, `players` (med `token`, `teamId`), `captains`, `teamNames`, `answers`, `timer` (`qid`, `durationMs`, `endsAt` absolut ms, `pausedRemaining`), `adjustments`. Ved genstart fortsætter spillet fra samme trin; en åben timer fortsætter mod sin `endsAt`.

## 9. Miljø (`.env`)
```
EXPIRES_AT=2026-12-19T06:00:00+01:00   # efter dette: "Festen er slut"
PUBLIC_URL=                            # valgfri, fx https://quiz.mitdomæne.dk (ellers bruges cloudflared Quick Tunnel)
MAX_PLAYERS=25
```
Tunnel-adressen: appen poller `http://cloudflared:2000/quicktunnel` (cloudflared kører med `--metrics 0.0.0.0:2000`) hvert 5. s og opdaterer `joinUrl`, så storskærmen altid viser den aktuelle adresse, også efter en cloudflared-genstart. `start.sh` læser adressen fra loggen og skriver den ud. `PUBLIC_URL` vinder, hvis sat. `CLOUDFLARED_METRICS` (default `http://cloudflared:2000`) kan overskrive.

## 10. Design
**Princip: strømlinet, ét fokuspunkt pr. skærm.** Hellere få store elementer end mange små. Ingen dekoration, der konkurrerer med spørgsmålet.

- Fonte: `--font-fun` (Fredoka) til alt sjovt, `--font-mono` (JetBrains Mono) til terminal/kode, `--font-museum` (Playfair Display) og `--font-graffiti` (Permanent Marker) til runde 2.
- Farver: se `public/shared/theme.css`. Holdfarver i `quiz.json`.
- Ingen rigtige logoer, maskotter eller albumcovers. Alt grafik er egen SVG/CSS/canvas. Tekster på dansk.

### 10.1 Universer (runde 1: ét pr. sang)
Hele spørgsmålsskærmen *er* fagets artefakt. Svarmulighederne placeres i artefaktets felter. Etiketter (`optionLabels`) sendes af serveren:

| universe | fag | skærmen er … | optionLabels |
|---|---|---|---|
| `swot` | business | 2×2 SWOT-matrix (Styrker/Svagheder/Muligheder/Trusler) | S, W, O, T |
| `tows` | business | TOWS-matrix med interne/eksterne akser | SO, ST, WO, WT |
| `bpmn` | business | BPMN-pool: startevent → task "Lyt" → XOR-gateway → 4 task-svar → endevent; hint = tekstannotation; timer = timer-boundary-event | A, B, C, D |
| `bmc` | business | Business Model Canvas med 9 felter; svar i 4 felter, spørgsmålet i Værditilbud | A, B, C, D |
| `sipoc` | business | 5 kolonner S-I-P-O-C; spørgsmålet i Process, svar i S, I, O, C | S, I, O, C |
| `regression` | business (analytics) | Scatterplot med regressionslinje; x-aksen er år; svar = 4 fremhævede punkter; hint som R²-boks | A, B, C, D |
| `docker` | infra | Terminal med `docker compose up`-log; svar = 4 containere i en `docker ps`-tabel; hint som `# kommentar` der tastes ind | A, B, C, D |
| `network` | infra | Netværkstopologi (router/switch); svar = 4 hosts med IP-adresser; hint som en pakke | A, B, C, D |
| `layers` | software | Lagdelt arkitektur (præsentation/forretning/data/infrastruktur); svar = de 4 lag | A, B, C, D |
| `http` | software | HTTP request/response-panel; svar = 4 mulige `200 OK`-svar; hint som header | A, B, C, D |

- Universet bygges op med en kort intro-animation ved `shown` (må aldrig blokere tastetryk).
- Hintet låses op med en tydelig, sjov animation i universets sprog (sticky note, annotation, `# kommentar`, pakke …) og en nedtælling "Hint om 7 s" indtil da.
- Afsløring: det rigtige felt lyser op i universets stil; holdenes valg vises som små holdfarvede prikker; titel, kunstner og år vises stort.

### 10.2 Stilling = Tableau-hilsen
Graftypen skifter for hver stilling (`step.n`): fx lodret bar race, vandret bar, linjediagram over `history`, slope chart (forrige → nu), area chart, lollipop, bubble chart, treemap, donut (med selvironisk "en Tableau-konsulent græder"-note), heatmap-tabel. Korrekte akser, hvor der er akser. `B` = joke med manipuleret y-akse.

### 10.3 Runde 2: "Gangster-jul" (Gilli-runden)
Mørk baggrund (sort/antracit), guld, dybrød og neon; guldkæder som guirlander, neonskilte ("GILLI-RUNDEN", "Gangster-jul"), sne der falder som glitter, julemandens kane som lowrider med hydraulik, bandana-mønstre, graffiti, vinyler. Tydelig intro-animation når runden starter; temaet slår også igennem på telefonerne. Tegn **ikke** Gilli; ingen fotos, covers, logoer eller sangtekster; ingen våben eller stoffer.

### 10.4 Flow uden ekstra tryk (v5)
- Ét `Space` fra et afsløret spørgsmål starter næste spørgsmål med timer. Der er ingen stillings-trin mellem sange (`standingsEvery: 100`); kun én stilling efter runde 1.
- I stedet glider storskærmen selv fra afsløring over i stillingen: ca. 5 s efter `revealed` vises Tableau-grafen i scene-zonen (graftype roterer efter spørgsmålets løbenummer 1–22), indtil værten går videre. `B` virker på den.
- Runde 2: kaptajnen taster **hele årstallet** (4 cifre) på telefonens taltastatur; sendes automatisk ved 4. ciffer. Ingen validering af interval: ethvert 4-cifret tal (0–9999) accepteres, og der vises ingen "gyldigt år"-tekst nogen steder. `minYear`/`maxYear` bruges kun til tidslinjens akse (gæt udenfor klemmes til kanten med en pil).
- Finale: spændingsbarometer før podiet (holdenes målere stiger langsomt, laveste stopper først, vinderen stiger til tops), derefter podie, konfetti og "Senior Julearkitekt".
- Gilli-runden (runde 2) har ingen hint af nogen art: ingen eksempelårstal i tekster på storskærm eller telefon (fx "fx 2015" er forbudt, da det kan være et svar).
- Spillersiden har ingen navigation (ingen Tilbage/Frem/Gå til nu): telefonen viser altid live-tilstanden. Faldback når WebSocket er nede: polling af `GET /api/state` hvert 3. s; svar sendes altid over HTTP.
- Gilli-runden: et hold med medlemmer, der ikke når at svare, får ved afsløringen et automatisk svar helt ved siden af (fx 1974, 1066, 1337; deterministisk pr. sang og hold). Resultatet har `auto: true`, `value` = det automatiske år, `diff`, og 0 point. Det tæller ikke med i "tættest på"/"hurtigst". Spillervisningens `reveal` har også `value` og `auto`. Vis det med humor ("Sov i timen → 1066").
- **Runde 2 er hemmelig**, indtil dens intro nås: ingen klient må vise "Gilli", rundens titel, tema eller antal sange før `step.round === 2`. Serveren maskerer runde 2's noder i `flow` som "???"/"?". Introen (`intro2`) er en stor, sjov afsløringsanimation.

### 10.5 Fun fact-spørgsmål (runde 1, sang 3, 6, 9 og 10)
En sang i runde 1 kan have `"funFact": { "text", "correct", "wrong": [3] }` i stedet for `hint`/`wrongYears`, og `"universe": "funfact"`. Sangen spiller stadig (Spotify-rækkefølgen er uændret), men spørgsmålet er fun facten: `kind: "main"`, `text` = fun fact-spørgsmålet, `options` = de 4 svar (deterministisk blandet), `optionLabels` A–D, intet hint. Point som andre runde 1-spørgsmål. `reveal.answerText` = det rigtige svar som tekst (+ correctIndex, og title/artist/year for sangen, der spillede).
Universet `funfact`: sladderblad/breaking news ("EKSKLUSIVT", "FUN FACT"), store tekstsvar (de er lange — skal kunne være på 1–2 linjer uden overlap). Afsløring: det rigtige svar fremhæves stort; sangen nævnes kun diskret ("Musikken var: Branco – Hundo"). Fun fact-sange har INTET årstal (`year` mangler/null) — vis aldrig et år for dem.

### 10.6 Branco-indslaget "BABA BUSINESS NEWS" (fun facts, v6)
- Fun facts er et særligt indslag, ikke et almindeligt runde 1-spørgsmål. `question.segment = { name, index: 1..4, count: 4, first }` — navnene er "BABA BUSINESS", "BABA BUSINESS 2", "BABA BUSINESS 3", "BABA BUSINESS 3 (DELUXE)" (tager pis på, at Branco har lavet Baba Business så mange gange).
- Fase 1 (`optionsInMs > 0`, `options: null`): kun spørgsmålet vises. Første gang (`first`) en intro-animation (~9 s) der præsenterer indslaget — værten introducerer det ikke på forhånd; senere gange en kort sting (~5 s). Svar afvises af serveren i fase 1.
- Fase 2 (`options` kommer, serveren sender ny state): svarmulighederne glider ind.
- quiz.json runde 1: `funFactNames` (array, ét pr. indslag), `funFactIntroSeconds` (9), `funFactQuestionSeconds` (5).

### 10.7 Tre runder (v6) — tema, ikke rundenummer
`quiz.rounds[].theme` ∈ `"semester"` (runde 1: 8 årstalsspørgsmål med pensum-hint og universer), `"branco"` (runde 2: BRANCO SPEED-RUNDEN, 4 fun facts med `segment` Baba Business 1/2/3/3 Deluxe, 20 s, 300 + op til 700, spørgsmålet alene i 4 s), `"gilli"` (runde 3: 10 Gilli-sange, `kind: "year"`, hemmelig).
- Serveren sender `round.theme`, `round.roundCount`, `question.theme` og `flow[].theme`. **Klienter skal styre udseende og hemmeligholdelse efter `theme`, aldrig efter rundenummer** (Gilli er nu runde 3).
- Hemmelig runde: indtil Gilli-introen er nået, har dens flow-noder `theme: "secret"` og labels "???"/"?"; intet andet nævner Gilli.
- Branco-runden har sin egen intro (`intro` med `round.theme === "branco"`): sjov "BRANCO SPEED-RUNDEN"-intro der præsenterer indslaget (værten introducerer det ikke selv). `segment.first` er altid false (runde-introen tager over).
- Stilling efter runde 1 og runde 2.
- Runder med `"secret": true` (Branco og Gilli) er hemmelige, indtil deres intro nås: flow-noderne har `theme: "secret"` og labels "???"/"?"; ingen klient må vise rundens navn/tema før.

### 10.8 Kaptajn-trin (v7)
Trin: `lobby` → `teams` (fordelings-animation; telefonen viser kun holdet og "find dit hold, sæt jer sammen" — INGEN kaptajnknap) → `captains` (ny type: "Find jeres kaptajn-telefon"; nu kan "Vi bruger min telefon" trykkes og holdnavn vælges) → `intro` runde 1. `POST /api/captain` før `captains` giver `409 {error:"early"}`. Holdnavn kan vælges fra `captains` til første spørgsmål.

### 10.9 Rundepris (v7)
En runde kan have `bestTitle` (+ `bestSubtitle`) i quiz.json (Branco-runden: "BABA BUSINESS CEO'S 💼" / "Brancos nye bestyrelse – førtidspensionen er annulleret"). På stillings-trinnet efter den runde sender serveren `award: { title, subtitle, points, teamIds }` (holdet/holdene med flest point i selve runden; null hvis ingen point) i værtsvisningen, og i spillervisningen samme + `mine: true|false`. Storskærmen kårer dem med en sjov animation før/over stillingsgrafen; telefonen fejrer det på vindernes telefoner.
- **v7b: Rundeprisen er et TAG, ikke et nyt navn.** Branco-rundens `bestTitle` er "G-Wagon bilisterne" (ingen undertitel). Holdnavnet ændres aldrig. Fra stillingen efter Branco-runden og resten af aftenen har vinderholdet `teams[].tags = ["G-Wagon bilisterne"]` (i både værts- og spillervisning). Vis tagget som et lille mærke/badge ved holdnavnet (holdbadges, stilling, grafer hvor plads, finale/podie, telefonens header) — aldrig i stedet for navnet. `award` på selve stillings-trinnet bruges stadig til kåringsøjeblikket.
- **v7c: tags for alle runder.** Runde 1 `bestTitle` "Pensionisterne", runde 2 "G-Wagon bilisterne", runde 3 "Niendeklasseseleverne". Et hold kan samle flere tags. `award` sendes på stillingen efter runde 1 og 2, og på `final` for runde 3 (kåring af Gilli-runden i starten af finalen, før barometeret).

### 10.10 Branco-hack (v7d)
- Begge visninger har `stepMs` = ms siden det aktuelle trin startede (serverens ur). Klienter regner deres egen tidslinje som `Date.now() - stepMs` ved modtagelse.
- Branco-rundens intro (`intro`, `round.theme === "branco"`) er et FULDSKÆRMS-"hack" på storskærmen (dækker også topbar/fremdrift/badges): glitch, falsk terminal, "SYSTEM COMPROMISED"/"ADGANG OVERTAGET", og så afsløringen af `round.title`. **Afsløringen af navnet sker præcis ved `stepMs = 6000` på både storskærm og telefon.** Telefonen bliver også "hacket" (glitch, vibration, rød/grøn terminal) men viser hverken `round.title` eller noget om Branco før `stepMs >= 6000`. Efter afsløringen: reglerne.
- **v7e: Branco-timing.** Hvert Branco-spørgsmål: 5 s læsetid (kun spørgsmålet; `optionsAfterMs` 5000) + 25 s til at svare (`round.seconds` = 25). `durationMs` = 30000. Hastighedsbonus regnes kun over de 25 s svartid.
- **v7f: Branco-tidslinje (erstatter v7e).** Pr. spørgsmål: 0–5 s kun spørgsmålet (`options: null`); ved 5 s sendes `options`, og klienterne præsenterer dem ét ad gangen: svar i (0-baseret) vises når `optionsInMs <= (n-1-i) * presentMs` (presentMs = 2500 → A 5 s, B 7,5 s, C 10 s, D 12,5 s); når det sidste er vist (`optionsInMs` = 0/null) kan der svares i 45 s (`round.seconds`). Fartbonus = `speedBonus * x^speedCurve`, x = resterende andel af svarvinduet (`answerWindowMs`), `speedCurve` = 2 (falder hurtigst i starten). Værdi-tickeren skal bruge samme formel og stå stille på max, indtil svarene er åbnet. Serveren afviser svar før sidste svarmulighed er vist.
- **v8: fem Branco-indslag**: BABA BUSINESS, 2, 2 (DELUXE), 3, 3 (DELUXE). `segment.count` = 5. Spillelisten har nu 23 numre.
