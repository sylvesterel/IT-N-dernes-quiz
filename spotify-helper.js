// Lokal Spotify-styring til macOS. Kører på den Mac, hvor Spotify-appen kører.
// Bruger kun AppleScript mod Spotify-appen (ingen Spotify API, SDK eller embed), og quiz-appen kender intet til det.
// Starter aldrig Spotify og henter den aldrig i front: under quizzen bruges kun play/pause/next/previous,
// som ikke flytter fokus ("play track" gør, så den bruges kun af --learn før festen).
//
//   node spotify-helper.js --learn   én gang: gennemgår spillelisten lydløst og gemmer numrenes ID'er
//   node spotify-helper.js           følger storskærmen: ny sang → afspil nummer N, stilling/intro/finale → pause
//
// Spillelisten tages fra SPOTIFY_PLAYLIST i .env (link eller spotify:playlist:…), eller --playlist <link>.
// Storskærmen nås på --host eller QUIZ_HOST_URL (default http://localhost:3001, også via ssh -L).
// Bag Cloudflare Access: sæt CF_ACCESS_CLIENT_ID/CF_ACCESS_CLIENT_SECRET (service token) i .env, så kræves ingen SSH.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { io } from "socket.io-client";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(ROOT, ".env")); } catch {}
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? d : process.argv[i + 1] ?? true; };
const HOST = arg("host", process.env.QUIZ_HOST_URL || "http://localhost:3001");
const CACHE = path.join(ROOT, "data", "spotify-tracks.json");

const raw = String(arg("playlist", process.env.SPOTIFY_PLAYLIST || ""));
const pid = raw.match(/playlist[:/]([A-Za-z0-9]{10,40})/)?.[1];
if (!pid) { console.error("Mangler spilleliste: sæt SPOTIFY_PLAYLIST i .env eller giv --playlist <link>."); process.exit(1); }
const PLAYLIST = `spotify:playlist:${pid}`;

const osa = (script) => new Promise((res, rej) =>
  execFile("osascript", ["-e", script], { timeout: 60_000 }, (e, out, err) => (e ? rej(new Error(err || e.message)) : res(out.trim()))));
const tell = (body) => osa(`tell application "Spotify"\n${body}\nend tell`);
// "application … is running" starter ikke appen; det gør "tell application" — så tjek altid først.
const running = async () => (await osa('return application "Spotify" is running')) === "true";

// ---------- --learn ----------
if (arg("learn", false)) {
  if (!(await running())) { console.error("Start Spotify-appen først (scriptet starter den ikke selv)."); process.exit(1); }
  const quiz = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "quiz.json"), "utf8"));
  const songs = quiz.rounds.flatMap((r) => r.songs);
  const n = songs.length;
  console.log(`Lærer ${n} numre fra spillelisten (lyden er slået fra imens)…`);
  // Spotify fortsætter spillelisten dér, hvor man sidst slap, så vi starter et tilfældigt sted:
  // repeat til, så listen løber rundt, og drej den bagefter, så den starter ved quizzens sang 1.
  const out = await tell(`
    set shuffling to false
    set repeating to true
    set v to sound volume
    set sound volume to 0
    play track "${PLAYLIST}"
    delay 2
    set ids to ""
    repeat ${n + 2} times
      set ids to ids & (id of current track) & tab & (name of current track) & linefeed
      next track
      delay 0.8
    end repeat
    pause
    set repeating to false
    set sound volume to v
    return ids`);
  // n+2 numre: spillelisten er [ventemusik?] + quizzens n sange + [We Are The Champions?]. Den løber rundt (repeat),
  // så dubletter fjernes, og efter drejningen ligger ekstranumrene til sidst: [Champions?, ventemusik?].
  const seen = new Set();
  const rows = out.split("\n").filter((l) => l.trim()).map((l) => l.split("\t")).filter(([id]) => !seen.has(id) && seen.add(id));
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 5);
  const start = rows.findIndex(([, name]) => norm(name) === norm(songs[0].title));
  const got = start < 0 ? rows : [...rows.slice(start), ...rows.slice(0, start)];
  const extra = got.length > n ? got.splice(n) : [];
  const ids = got.map(([id]) => id.trim());
  const bad = ids.filter((id) => !/^spotify:track:[A-Za-z0-9]+$/.test(id));
  if (start < 0 || ids.length !== n || bad.length || new Set(ids).size !== n) {
    console.error(`Fik ${ids.length} numre (${new Set(ids).size} forskellige), forventede ${n}${start < 0 ? `, og fandt ikke "${songs[0].title}"` : ""}. Tjek at spillelisten har præcis ${n} numre i rækkefølge.`);
    process.exit(1);
  }
  const wrong = got.map(([, name], i) => (norm(name) === norm(songs[i].title) ? null : `  nr. ${i + 1}: Spotify har "${name}", quizzen forventer "${songs[i].title}"`)).filter(Boolean);
  if (wrong.length) {
    console.error(`Spillelistens rækkefølge passer ikke med content/quiz.json:\n${wrong.join("\n")}\nRet rækkefølgen i Spotify og kør --learn igen.`);
    process.exit(1);
  }
  await tell(`
    set v to sound volume
    set sound volume to 0
    play track "${ids[0]}" in context "${PLAYLIST}"
    delay 1
    pause
    set player position to 0
    set sound volume to v`);
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  const fin = extra.find(([, name]) => /champions/i.test(name));
  const wait = extra.findLast(([, name]) => !/champions/i.test(name)); // ligger lige før quizzens sang 1 (nr. 1 på spillelisten)
  if (extra.length > 2) console.error(`⚠️  Spillelisten har ${extra.length} ekstra numre; jeg forventer højst ventemusik først og We Are The Champions sidst.`);
  const finale = fin ? fin[0].trim() : null, lobby = wait ? wait[0].trim() : null;
  fs.writeFileSync(CACHE, JSON.stringify({ playlist: PLAYLIST, ids, finale, lobby }, null, 2));
  console.log(`✓ ${n} quiznumre gemt i data/spotify-tracks.json · ventemusik: ${lobby ? "ja (nr. 1)" : "nej"} · finalesang: ${finale ? "ja (sidst)" : "nej"}.`);
  console.log("Spotify står klar på quizzens første sang (pause).");
  console.log("Start nu: node spotify-helper.js");
  process.exit(0);
}

// ---------- følg storskærmen ----------
let cache;
try { cache = JSON.parse(fs.readFileSync(CACHE, "utf8")); } catch {}
if (!cache || cache.playlist !== PLAYLIST) { console.error("Kør først: node spotify-helper.js --learn"); process.exit(1); }
const ids = cache.ids;
// Spillelistens rækkefølge: [ventemusik] + quizzens sange + [finalesang]. Slot-numre er pladser i nav (1-baseret).
const nav = [...(cache.lobby ? [cache.lobby] : []), ...ids, ...(cache.finale ? [cache.finale] : [])];
const OFF = cache.lobby ? 1 : 0;
const LOBBY = cache.lobby ? 1 : null;
const FIN = cache.finale ? nav.length : null;
// Finalen (scenes.js final()): alle målere på barometeret stiger sammen fra 0,6 s i 9 s med power1.in (v = max·p²) og stopper
// ved deres holds point. Vinderen overhaler den sidste modstander, når nr. 2's måler stopper:
//   0,6 + 9·√(point nr. 2 / point nr. 1) s efter finalens start (uafgjort/1 hold: 9,6 s, når vinderen kåres).
// Sangen startes, så den står på FINALE_AT s præcis dér. LEAD = Spotifys opstartsforsinkelse.
// Kalibrér med --finale-hit (fast sekundtal, ignorerer pointene) og --finale-lead.
const hitAt = (podium) => {
  const fixed = arg("finale-hit", null);
  if (fixed != null) return Number(fixed);
  const sc = (podium || []).map((p) => Math.max(0, p.score)).sort((a, b) => b - a);
  if (sc.length < 2 || sc[1] >= sc[0]) return 9.6;
  return 0.6 + 9 * Math.sqrt(sc[1] / Math.max(1, sc[0]));
};
const FINALE_AT = Number(arg("finale-at", 33)), LEAD = Number(arg("finale-lead", 0.3));
let lastState = { stepMs: 0, at: Date.now(), podium: null };

// Hvilket nummer (1-baseret) skal spille på dette trin? null = pause.
function slot(s) {
  const st = s?.step;
  if (!st || s.ended) return null;
  if (st.type === "final") return FIN; // We Are The Champions (eller pause, hvis spillelisten ikke har den)
  if (["lobby", "teams", "captains"].includes(st.type)) return LOBBY; // ventemusik, til spillet går i gang
  if (st.type !== "q") return null; // intro, stilling
  const before = (s.flow || []).filter((f) => f.kind === "task" && f.round && f.round < st.round).length;
  return OFF + before + st.song;
}

// Lydstyrke: ventemusik og afsløringer (point/stilling på skærmen) på halv styrke (--duck), ellers fuld.
// "Fuld" = Spotifys lydstyrke lige før der skrues ned, så værten selv stiller niveauet i Spotify.
const DUCK = Number(arg("duck", 0.5)), BRANCO = Number(arg("branco", 0.75)); // Branco-runden (fun facts) kører på 75 %
const levelOf = (s) => {
  const t = s?.step?.type;
  if (["lobby", "teams", "captains"].includes(t) || (t === "q" && s.step.sub === "revealed")) return DUCK;
  if (t === "q" && s.question?.universe === "funfact") return BRANCO;
  return 1;
};
let level = 1, fullVol = null;
async function setLevel(l) {
  if (l === level || !(await running())) return;
  const cur = Number(await tell("return sound volume"));
  if (level === 1) fullVol = cur;
  const target = Math.round((fullVol ?? cur) * l);
  level = l;
  await tell(`set a to sound volume
    repeat with i from 1 to 6
      set sound volume to (round (a + (${target} - a) * i / 6))
      delay 0.1
    end repeat`); // ~0,6 s blød overgang
}

let want = null;        // nummer der skal spille nu (eller null)
let lastWarn = null;    // sidste advarsel (skrives kun én gang)
let busy = Promise.resolve();
const run = (fn) => (busy = busy.then(fn).catch((e) => console.error("Spotify:", e.message.split("\n")[0])));

async function apply(next) {
  if (next === want) return;
  const prev = want;
  want = next;
  if (!(await running())) return console.error("⚠️  Spotify kører ikke — start appen. Jeg starter den ikke selv.");
  if (next == null) {
    if (prev != null) { await tell("pause"); console.log("⏸  pause"); }
    return;
  }
  if (!nav[next - 1]) return console.error(`Intet nummer ${next} i spillelisten`);
  // Gå til nummer N i den aktuelle spilleliste med next/previous (lydløst), så Spotify aldrig kommer i front.
  const list = nav.map((id) => `"${id}"`).join(", ");
  const fin = next === FIN;
  const res = await tell(`
    set ids to {${list}}
    set v to sound volume
    set sound volume to 0
    try
      repeat 40 times
        set cur to id of current track
        set k to 0
        repeat with i from 1 to count of ids
          if item i of ids is cur then set k to i
        end repeat
        if k is ${next} then exit repeat
        if k is 0 then
          next track -- ukendt nummer (fx tilføjet efter --learn): spring lydløst videre til et kendt
        else if k < ${next} then
          next track
        else
          set player position to 0
          previous track
        end if
        delay 0.35
      end repeat
      set player position to 0
      set sound volume to v
      if id of current track is not item ${next} of ids then return "miss"
      ${fin ? "" : "play"}
      return "ok"
    on error
      set sound volume to v
      return "udenfor"
    end try`);
  if (res === "ok" && fin) {
    // Spol, så sangen rammer FINALE_AT, når nr. 1 vises. Er vi tidligt på den, ventes der, og sangen starter fra 0:00.
    const elapsed = (lastState.stepMs + Date.now() - lastState.at) / 1000;
    const pos = FINALE_AT - (hitAt(lastState.podium) - elapsed) + LEAD;
    if (pos < 0) await new Promise((r) => setTimeout(r, -pos * 1000));
    if (want !== FIN) return; // værten gik videre imens
    await tell(`set player position to ${Math.max(0, pos).toFixed(2)}\nplay`);
    lastWarn = null;
    return console.log(`▶  finale (fra ${Math.max(0, pos).toFixed(1)} s)`);
  }
  if (res === "ok") { lastWarn = null; return console.log(`▶  nummer ${next}`); } // aldrig titel: terminalen kan ses på projektoren
  want = null; // prøv igen ved næste state
  if (res === lastWarn) return; // skriv kun advarslen én gang
  lastWarn = res;
  console.error(res === "udenfor"
    ? "⚠️  Spotify spiller ikke fra quiz-spillelisten. Dobbeltklik et nummer i spillelisten og sæt på pause (eller kør --learn igen)."
    : `⚠️  Kunne ikke finde nummer ${next} — start det manuelt.`);
}

// Vagt (hvert 2. s): ventemusikken spoles til 0:00 under 3 s før slut, så Spotify aldrig glider videre til quizzens
// sang 1 (det ville afsløre den). Glider den alligevel videre, eller gør en quizsang, så hhv. tilbage til ventemusikken / pause.
setInterval(() => run(async () => {
  if (want == null || !(await running())) return;
  const out = await tell(`if player state is not playing then return ""
    if (id of current track) is "${nav[want - 1]}" and ${want === LOBBY} and (player position > ((duration of current track) / 1000 - 3)) then
      set player position to 0
      return "loop"
    end if
    return id of current track`);
  if (out === "loop") return console.log("🔁 ventemusik forfra");
  if (out && out !== nav[want - 1] && want === LOBBY) { want = null; await apply(LOBBY); return; } // nødplan: tilbage til ventemusikken
  if (out && out !== nav[want - 1]) { await tell("pause"); console.log(`⏸  nummer ${want} er slut, pauser`); }
}), 2000);

const { CF_ACCESS_CLIENT_ID: cid, CF_ACCESS_CLIENT_SECRET: csec } = process.env;
const access = cid && csec ? { "CF-Access-Client-Id": cid, "CF-Access-Client-Secret": csec } : {};
const sock = io(HOST, { extraHeaders: { origin: HOST, ...access }, transports: ["websocket"] });
sock.on("connect", () => console.log(`Forbundet til storskærmen på ${HOST}. Ctrl+C stopper.`));
sock.on("connect_error", (e) => console.error("Kan ikke nå storskærmen:", e.message));
sock.on("state", (s) => {
  lastState = { stepMs: s.stepMs ?? 0, at: Date.now(), podium: s.final?.podium ?? null };
  const n = slot(s), l = levelOf(s);
  // Ned: skru ned før skift (ventemusik starter aldrig højt). Op: skift først, så toner den nye sang op.
  run(async () => { if (l < level) { await setLevel(l); await apply(n); } else { await apply(n); await setLevel(l); } });
});
