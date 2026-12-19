// Simulerer spillere (default 30) som rigtige telefoner: state via Socket.IO, handlinger over HTTP. Kan selv styre værten (--drive).
// Brug: node bots.js [--n 30] [--url http://localhost:3000] [--host http://localhost:3001] [--drive] [--delay 1500]
// Kræver at appen kører, og at port 3001 kan nås (ssh -L eller lokalt).
import { io } from "socket.io-client";

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith("--") ? true : v;
};
const N = Number(arg("n", 30));
const URL_ = arg("url", "http://localhost:3000");
const HOST = arg("host", "http://localhost:3001");
const DRIVE = !!arg("drive", false);
const DELAY = Number(arg("delay", 1500));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const NAMES = ["Anna", "Bo", "Cecilie", "Dennis", "Emil", "Freja", "Gustav", "Hannah", "Ida", "Jonas",
  "Karla", "Lars", "Maja", "Nikolaj", "Olivia", "Peter", "Rikke", "Sofus", "Tilde", "Ulrik", "Vera", "William", "Xenia", "Yasmin", "Zaki"];

// ---- vært ----
const host = io(HOST, { extraHeaders: { origin: HOST }, transports: ["websocket"] });
let hostState = null;
host.on("state", (s) => (hostState = s));
host.on("connect_error", (e) => console.error("vært: kan ikke forbinde:", e.message));
const cmd = (c) => host.emit("cmd", c);

async function waitFor(pred, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (hostState && pred(hostState)) return true; await sleep(100); }
  return false;
}

async function api(path, token, body) {
  const res = await fetch(URL_ + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", origin: URL_, ...(token ? { "x-player-token": token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

// ---- én bot ----
async function bot(i, k) {
  const name = NAMES[i % NAMES.length] + (i >= NAMES.length ? i : "");
  const j = await api("/api/join", null, { k, name });
  if (j.status !== 200) return console.error(`${name}: join fejlede`, j.status, j.data);
  const token = j.data.token;
  const sock = io(URL_, { auth: { token }, transports: ["websocket"], extraHeaders: { origin: URL_ } });
  let pushed = null;
  sock.on("state", (st) => (pushed = st));
  const answered = new Set();
  let lastReact = 0;
  socks.push(sock);
  while (!stop) {
    await sleep(rnd(300, 600));
    let s = sock.connected ? pushed : null;
    if (!s) { // som play.js: poll, når socket er nede
      let r;
      try { r = await api("/api/state", token); } catch { continue; }
      if (r.status !== 200) { if (r.status === 401) return console.log(`${name}: smidt ud`); continue; }
      s = r.data;
    }
    if (s.screen !== "play") return;
    if (s.team && s.team.captainId == null && s.step.type === "captains") await api("/api/captain", token, {});
    if (s.team?.canRename && !s.team.nameChosen) await api("/api/teamname", token, { name: `Bot-banden ${s.team.id + 1}` });
    if (!s.me.isCaptain) {
      if (Math.random() < 0.02 && Date.now() - lastReact > 2000) { lastReact = Date.now(); await api("/api/react", token, { emoji: rnd(0, 4) }); }
      continue;
    }
    const q = s.questions.find((q) => q.id === s.liveQid);
    if (!q || q.status !== "open" || answered.has(q.id) || (q.kind !== "year" && (!q.options || q.optionsInMs))) continue; // Branco: vent til alle svar er præsenteret
    answered.add(q.id);
    // Halvdelen svarer hurtigt på gehør, resten "regner hintet ud" og svarer senere.
    const wait = Math.random() < 0.5 ? rnd(1000, 5000) : rnd(8000, 20000);
    // Svar i baggrunden, så en bot der "tænker" længe ikke misser næste spørgsmål.
    setTimeout(async () => {
      const value = q.kind === "year" ? rnd(q.minYear ?? 2010, q.maxYear ?? 2026) : rnd(0, q.options.length - 1);
      const a = await api("/api/answer", token, { qid: q.id, value }).catch(() => ({ status: 0 }));
      if (a.status !== 200 && a.data?.error !== "closed") console.error(`${name}: svar fejlede`, a.status, a.data);
    }, Math.max(0, Math.min(wait, q.remainingMs - 1500)));
  }
}

let stop = false;
const socks = [];
await waitFor(() => true, 10000);
if (!hostState) { console.error("Ingen værtsstate — kører appen, og er port 3001 tilgængelig?"); process.exit(1); }
const k = arg("k", hostState.joinUrl && new URL(hostState.joinUrl).searchParams.get("k"));
if (!k || k === true) { console.error("Kender ikke join-token. Sæt PUBLIC_URL eller giv --k <token>."); process.exit(1); }
console.log(`Starter ${N} bots mod ${URL_}`);
const bots = Array.from({ length: N }, (_, i) => sleep(i * 150).then(() => bot(i, k)));

if (DRIVE) {
  await waitFor((s) => s.players.length >= N);
  let last = -1;
  while (hostState.step.type !== "final") {
    const s = hostState.step;
    if (s.i !== last) { console.log(`trin ${s.i}: ${s.type}${s.qid ? " " + s.qid + " " + s.sub : ""}`); last = s.i; }
    if (s.type === "captains") await waitFor((h) => h.teams.every((t) => !t.memberIds.length || (t.captainId != null && t.nameChosen)), 20000);
    if (s.sub === "open" || s.sub === "closed") { await sleep(200); continue; } // auto close/reveal
    await sleep(DELAY);
    cmd({ type: "next" });
    await waitFor((h) => h.step.i !== s.i, 5000);
  }
  console.log("Finale nået. Stilling:");
  for (const t of hostState.teams.filter((t) => t.memberIds.length).sort((a, b) => b.score - a.score))
    console.log(`  ${String(t.score).padStart(6)}  ${t.name}`);
  await sleep(3000);
  stop = true;
  await Promise.all(bots);
  for (const s of socks) s.close();
  host.close();
  process.exit(0);
}
