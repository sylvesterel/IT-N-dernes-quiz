# Julefrokost i produktion

Live-quiz til julefrokosten på IT-Arkitektur, 3. semester. Storskærmen kører i din browser, og gæsterne spiller på deres telefoner via en QR-kode.

- **Spillerport 3000**: mobilsiden. Kun `cloudflared` peger hertil, og porten publiceres ikke på værten.
- **Værtsport 3001**: storskærmen og al styring. Den publiceres kun som `127.0.0.1:3001`, så du når den via en SSH-tunnel.
- Alt indhold ligger i `content/quiz.json`. Spillets tilstand gemmes løbende i `data/state.json`, så en genstart fortsætter, hvor I slap.
- Aftalen mellem server, storskærm og mobil står i `CONTRACT.md`.

**Quizzen har tre runder** (alt indhold i `content/quiz.json`, spillelisten i `PLAYLIST.md`):

| Runde | Indhold | Tid |
|---|---|---|
| 1. Hint fra semesteret | 8 danske klassikere. Gæt året (4 muligheder). Hint fra pensum står på storskærmen (et regnestykke, der giver året). 400 + op til 600 for fart. | 45 s |
| 2. Hemmelig: Branco speed-runden | 5 fun facts (BABA BUSINESS, 2, 2 DELUXE, 3 og 3 DELUXE). Spørgsmålet alene i 5 s, svarene præsenteres ét ad gangen, så 45 s til at svare. 300 + op til 700, falder hurtigst i starten. | 45 s |
| 3. Hemmelig: Gilli-runden | 10 Gilli-sange. Kaptajnen taster hele årstallet. 1000/500/250 for præcist/±1/±2 år, fart op til 300 inden for ±1. Ingen svar giver et automatisk svar helt ved siden af. | 20 s |

Runde 2 og 3 er hemmelige: de vises som "???" i fremdriften og nævnes ingen steder, før deres intro afslører dem.

## 1. Opsætning på en frisk Ubuntu-VM

```bash
# Docker
sudo apt-get update && sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
sudo loginctl enable-linger "$USER"   # så den planlagte nedlukning overlever, at du logger ud
# log ud og ind igen, så docker-gruppen gælder

# Projektet
git clone <dit-repo> julequiz && cd julequiz     # eller: scp -r mappen over
cp .env.example .env
nano .env                                        # sæt EXPIRES_AT (se nedenfor)
./start.sh
```

`start.sh` bygger og starter `quiz` og `cloudflared`, venter på den tildelte `https://….trycloudflare.com`-adresse og skriver det private join-link (med QR-kode) ud. Den nægter at starte, hvis `EXPIRES_AT` mangler eller allerede er passeret. Den planlægger også `docker compose down` ved `EXPIRES_AT` med `systemd-run` (eller `at`). Kan ingen af dem bruges, skriver den en tydelig fejl. Appen viser alligevel "Festen er slut" efter tidspunktet.

Stop det hele med `./stop.sh`.

### `.env`

| Variabel | Betydning |
|---|---|
| `EXPIRES_AT` | **Skal sættes**, fx `2026-12-20T06:00:00+01:00`. Derefter svarer appen kun "Festen er slut", og containerne lukkes. |
| `PUBLIC_URL` | Valgfri. Har du eget domæne, fx `https://quiz.eksempel.dk`, bruges den i QR-koden i stedet for Quick Tunnel-adressen. |
| `MAX_PLAYERS` | Standard 40. |
| `TUNNEL_TOKEN` | Valgfri. Token til en navngiven Cloudflare-tunnel på eget domæne (se nedenfor). Kræver også `PUBLIC_URL`. |

`.env` og `data/` er i `.gitignore`. Der ligger ingen secrets i git.

### Quick Tunnel eller eget domæne?

Quick Tunnel (`*.trycloudflare.com`) kræver hverken konto eller domæne, men Cloudflare giver ingen garanti for den. **I december 2026 har nye Quick Tunnels haft problemer med at få DNS**: tunnelen registrerer sig, men adressen svarer "findes ikke" ([cloudflared #1835](https://github.com/cloudflare/cloudflared/issues/1835)). Det skete også under udviklingen af quizzen. `start.sh` tjekker derfor, at adressen faktisk svarer udefra, og skriver en tydelig fejl, hvis den ikke gør.

Har du et domæne på Cloudflare, er en navngiven tunnel det sikre valg, og adressen skifter aldrig:

1. Cloudflare-dashboard → Zero Trust → Networks → Tunnels → **Create a tunnel** (Cloudflared). Kopiér tokenet.
2. Under **Public Hostname**: fx `quiz.ditdomæne.dk` → service `HTTP` `quiz:3000`.
3. I `.env`: `TUNNEL_TOKEN=<token>` og `PUBLIC_URL=https://quiz.ditdomæne.dk`.
4. `./stop.sh && ./start.sh`. Scriptet starter så `cloudflared-named` i stedet for Quick Tunnel.

Tokenet er en hemmelighed. Det ligger kun i `.env`, som ikke kommer i git.

### Storskærmen via SSH-tunnel

Fra din Mac:

```bash
ssh -L 3001:localhost:3001 bruger@vm
```

Åbn derefter **http://localhost:3001** i Chrome og tryk `F` for fuld skærm. Lad SSH-vinduet stå åbent hele aftenen.

### Alternativ: storskærmen bag Cloudflare Access (ingen SSH)

Med navngiven tunnel kan storskærmen få sit eget lukkede hostname, mens spillerlinket forbliver åbent (beskyttet af join-tokenet):

1. Tunnelen får to Public Hostnames: `quiz.<domæne>` → `HTTP quiz:3000` og `quiz-host.<domæne>` → `HTTP quiz:3001`.
2. Zero Trust → Access → Applications → Self-hosted på **kun** `quiz-host.<domæne>`, med en policy der kun tillader dig (fx din e-mail). Kopiér "Application Audience (AUD) Tag".
3. I `.env`: `HOST_HOSTNAME=quiz-host.<domæne>`, `CF_ACCESS_TEAM=<team>` (fra `<team>.cloudflareaccess.com`) og `CF_ACCESS_AUD=<AUD-tag>`.

Serveren tjekker selv Access-tokenet (JWT) på hver forespørgsel, så storskærmen er lukket, selv hvis Access-appen er sat forkert op. `localhost:3001` virker som før.

`spotify-helper.js` på Mac'en kan nå storskærmen uden SSH med et Access **service token** (Zero Trust → Access → Service Auth), der er tilføjet Access-appen som en `Service Auth`-policy. Læg i Mac'ens `.env`: `QUIZ_HOST_URL=https://quiz-host.<domæne>`, `CF_ACCESS_CLIENT_ID=…` og `CF_ACCESS_CLIENT_SECRET=…`, og kør `node spotify-helper.js`.

QR-koden viser altid den aktuelle tunneladresse. Hvis `cloudflared` genstarter og får en ny adresse, opdaterer storskærmen selv QR-koden inden for få sekunder. Telefoner, der allerede er med, skal så scanne igen. De får deres plads tilbage, fordi deres token ligger i browseren.

### Private billeder

Fotos til Gilli-afsløringen ligger i `public/host/private/` (`gilli.jpg`, `gilli2.jpg`). Mappen er i `.gitignore`, så kopiér den manuelt til VM'en:

```bash
scp -r public/host/private bruger@vm:julequiz/public/host/
```

Billederne serveres kun på værtsporten (aldrig til telefonerne) og vises først, når Gilli-runden (runde 3) starter. Mangler mappen, kører afsløringen bare uden fotos.

### Ret spørgsmål

Ret `content/quiz.json` og kør `docker compose restart quiz`. Koden skal ikke røres.

## 2. Tastaturgenveje (storskærm)

| Tast | Funktion |
|---|---|
| `Space` / `→` | Næste trin: spørgsmål med timer (starter med det samme) → (lukker og afslører selv) → stilling → næste |
| `←` | Ét trin tilbage. Point regnes altid ud fra, hvor I står, så de gives aldrig to gange. |
| `P` | Pause/fortsæt timer |
| `R` | Genstart spørgsmålet: svarene slettes, og timeren starter forfra. Virker ikke efter afsløring, så givne point kan ikke slettes ved et uheld. |
| `S` | Vis/skjul stilling |
| `B` | Jokeknap i stillingen ("manipuleret" y-akse) |
| `1`–`5` og så `+` / `-` | Vælg hold og justér med ±100 point |
| `1`–`5` og så `C` | Nulstil holdets kaptajn |
| `K` | Spilleroversigt. Klik på et navn for at smide spilleren ud. |
| `2`–`5` (i lobbyen) | Vælg antal hold, før de deles (eller klik på knapperne i lobbyen). Standard: 5. |
| `L` | Lås lobbyen op eller i (sene gæster kommer på det mindste hold) |
| `N` | Nyt join-link. Gamle QR-links holder op med at virke, men dem, der allerede er med, beholder pladsen. Brug det, hvis nogen fylder lobbyen med falske spillere. |
| `M` | Lydeffekter til/fra |
| `F` | Fuld skærm |
| `H` | Hjælp med alle genveje |

Pas på:
- `←` på holdskærmen går tilbage til lobbyen. Næste `Space` deler så holdene **forfra**.
- Svar kan ikke sendes, mens timeren er sat på pause.

Spørgsmål lukker og afslører automatisk, når tiden er gået (45 s i runde 1, 45 s i runde 2 og 20 s i runde 3), eller med det samme, når alle hold har svaret. Næste sang starter først, når du trykker. Virker det automatiske ikke, kan du altid selv gå frem og tilbage.

### Hvis noget går galt

| Problem | Gør dette |
|---|---|
| En kaptajns telefon dør | Tryk holdets nummer og så `C`. En anden på holdet trykker "Vi bruger min telefon". |
| En gæst kommer for sent | Tryk `L` for at åbne lobbyen. Gæsten kommer på det mindste hold. Tryk `L` igen bagefter. |
| Fremmede eller falske spillere | `L` (lås), `K` og klik for at smide dem ud, og `N` for et nyt join-link. |
| `cloudflared` er genstartet og har fået ny adresse | QR-koden opdaterer sig selv. Telefonerne skal scanne igen, og fordi det er en ny adresse, kender de ikke deres gamle plads. Åbn lobbyen (`L`), lad dem joine igen, og smid de gamle spøgelser ud med `K`. Undgå derfor at genstarte `cloudflared` under festen. Med eget domæne (`PUBLIC_URL`) er problemet væk. |
| Storskærmen fryser | Genindlæs siden (`Cmd+R`). Al tilstand ligger på serveren. |
| Serveren genstarter | Spillet fortsætter fra samme trin, og telefonerne forbinder selv igen. |

## 3. Spotify

### Automatisk sangskift (`spotify-helper.js`)

Et lille script på **din Mac** (hvor Spotify-appen kører) følger storskærmen og styrer Spotify-appen lokalt med AppleScript. Det bruger hverken Spotifys API, SDK eller embed, og quiz-appen kender intet til det.

- Når en ny sang vises, afspiller scriptet præcis nummer N på spillelisten. Går du tilbage med `←`, rammer det stadig det rigtige nummer.
- Lydstyrke: ventemusikken og afsløringerne (når point og stilling vises) spiller på halv styrke og toner op igen til næste sang. "Fuld" er den styrke, Spotify står på, lige før der skrues ned. Branco-runden spiller på 75 % (`--branco 0.75`). Skift andelen med `--duck 0.4` osv.
- Ventemusik: ligger der et ekstra nummer **først** på spillelisten (før quizzens sang 1), spiller det i lobbyen, under holddelingen og kaptajnvalget og startes forfra, hvis det slutter. Ved intro og stilling sætter scriptet på pause.
- Finalen: ligger **We Are The Champions** sidst på spillelisten, starter scriptet den, så den står præcis på 0:33 i det øjeblik, vinderholdets måler på barometeret overhaler den sidste modstander (når nr. 2's måler stopper). Tidspunktet regnes ud fra pointene: 0,6 + 9·√(point nr. 2 / point nr. 1) s efter finalens start. Kalibrér med `--finale-hit <sek>` (fast tidspunkt), `--finale-at <sek>` (sted i sangen) og `--finale-lead <sek>` (Spotifys forsinkelse, standard 0,3).
- Glider Spotify videre til næste nummer, mens I stadig er på samme sang, sætter scriptet på pause.
- Terminalen viser kun numrenes plads, aldrig titler, så den kan godt ses på projektoren.

```bash
npm ci                                   # én gang, på Mac'en
node spotify-helper.js --learn           # én gang: gennemgår spillelisten lydløst (~20 s) og gemmer numrene
node spotify-helper.js                   # under quizzen, i sit eget terminalvindue
```

Spillelisten læses fra `SPOTIFY_PLAYLIST` i `.env` (eller `--playlist <link>`). Kører quizzen på VM'en, når scriptet storskærmen via SSH-tunnelen på `localhost:3001`.

Første gang spørger macOS, om Terminal må styre Spotify. Svar **OK**. Ændrer du spillelisten, så kør `--learn` igen. Scriptet nægter at starte, hvis antallet ikke passer med `quiz.json`.

Stopper scriptet, eller driller det, så styr Spotify manuelt som nedenfor. Quizzen påvirkes ikke.

### Indstillinger i Spotify (gælder altid)

Quiz-appen selv integrerer **ikke** med Spotify. Musikken spiller fra Spotify-appen på din Mac, fra spillelisten i `PLAYLIST.md`.

- **Shuffle**: fra
- **Crossfade**: fra (Indstillinger → Afspilning)
- **Automix**: fra
- **Autoplay**: fra, så der ikke kommer en ekstra sang efter listen
- **Sangnotifikationer**: fra (Indstillinger → Visning → "Vis meddelelser på skrivebordet, når sangen skifter"). Ellers afslører macOS titlen på projektoren.
- Spotify skal køre på en anden skærm end projektoren, eller være minimeret.
- Medietasterne (F8 play/pause, F9 næste) styrer stadig Spotify, mens browseren har fokus. Storskærmen bruger kun Web Audio og hverken `<audio>` eller Media Session. Effekterne er slået helt fra, mens en sang spiller.

### Manuelt (nødplan)

Flow pr. sang uden scriptet:
1. Start sangen i Spotify (`F8`/`F9` eller fra telefonen via Spotify Connect).
2. `Space` viser spørgsmålet, og timeren starter med det samme. I runde 1 står hintet fra pensum der fra start.
3. Spørgsmålet lukker og afslører selv.
4. Sæt Spotify på pause, når året er afsløret.

## 4. Tjekliste til generalprøven

- [ ] `.env` har det rigtige `EXPIRES_AT` med tidszone, og `./start.sh` siger, at nedlukningen er planlagt.
- [ ] `./start.sh` viser en adresse **uden** rød "svarer IKKE udefra"-boks. Ellers: navngiven tunnel (se ovenfor).
- [ ] `http://localhost:3001` virker gennem SSH-tunnelen, og QR-koden vises.
- [ ] To telefoner på **mobildata** (ikke wifi) kan scanne QR-koden og joine.
- [ ] Åbn adressen uden `?k=…`: du skal få "du er ikke inviteret".
- [ ] `curl http://<vm-ip>:3000` og `curl http://<vm-ip>:3001` udefra fejler begge.
- [ ] Genindlæs en telefon: samme navn og hold.
- [ ] Del hold (`Space` i lobbyen), vælg kaptajner, og prøv `1` + `C`.
- [ ] Spil én sang i hver runde. Tjek, at titlen ikke ses nogen steder før afsløringen, heller ikke i Spotify-notifikationer.
- [ ] `node spotify-helper.js` kører og skifter nummer, når du trykker `Space` til næste sang. Medietasterne virker stadig som nødplan.
- [ ] `docker compose restart quiz` midt i et spørgsmål: spillet fortsætter.
- [ ] `node bots.js --n 30 --drive` mod en kørende test (se nedenfor) kører hele vejen til finalen.
- [ ] Slet `data/state.json` (eller kør `./stop.sh && rm data/state.json && ./start.sh`), før gæsterne kommer.
- [ ] Projektor i 16:9, Chrome i fuld skærm (`F`), dvale og pauseskærm slået fra på Mac'en.

### Test med bots

```bash
# lokalt uden Docker:
npm ci
PUBLIC_URL=http://localhost:3000 EXPIRES_AT=2099-01-01T00:00:00Z node server.js
# i et andet vindue:
node bots.js --n 30 --drive --delay 800
```

Storskærmen på http://localhost:3001 kan følges imens.

## 5. Nødplan: kør lokalt på Mac'en

Hvis VM'en eller tunnelen driller, kører det samme setup på Mac'en med Docker Desktop:

```bash
cd julequiz
cp .env.example .env     # sæt EXPIRES_AT
./start.sh
```

Gå direkte til **http://localhost:3001** (ingen SSH). Quick Tunnel virker også fra Mac'en, så telefonerne bruger stadig en trycloudflare-adresse fra QR-koden.

Vil du tage stillingen med fra VM'en, så kopiér `data/state.json` over før start: `scp bruger@vm:julequiz/data/state.json data/`. Join-tokenet følger med, men den nye tunnel giver en ny adresse, så alle skal scanne igen. De får deres plads tilbage.

macOS kan ikke planlægge nedlukningen automatisk. Det advarer `start.sh` om. Kør `./stop.sh` efter festen.

Helt uden Docker (`brew install cloudflared`):

```bash
npm ci
cloudflared tunnel --metrics localhost:2000 --url http://localhost:3000 &
CLOUDFLARED_METRICS=http://localhost:2000 EXPIRES_AT=2026-12-20T06:00:00+01:00 node server.js
```
