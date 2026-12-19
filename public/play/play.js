// Mobilsiden. Al tilstand kommer fra serveren (CONTRACT.md §7.2). Handlinger går over HTTP, push over Socket.IO.
import { io } from "/socket.io/socket.io.esm.min.js";

const REACTIONS = ["🎄", "🔥", "😂", "👏", "🎅"];

// Universer (CONTRACT §10.1): navn + lille konstant ikon. Selve stilen ligger i CSS (.uni-<navn>).
const UNI = {
  swot: ["SWOT-universet", '<rect x="2" y="2" width="17" height="17" rx="3" fill="#2bb673"/><rect x="21" y="2" width="17" height="17" rx="3" fill="#e63946"/><rect x="2" y="21" width="17" height="17" rx="3" fill="#4cc9f0"/><rect x="21" y="21" width="17" height="17" rx="3" fill="#f4a261"/>'],
  tows: ["TOWS-universet", '<rect x="2" y="2" width="36" height="36" rx="4" fill="none" stroke="#c9a7ff" stroke-width="3"/><path d="M20 2v36M2 20h36" stroke="#c9a7ff" stroke-width="3"/><path d="M8 32 32 8" stroke="#ffd166" stroke-width="3"/>'],
  bpmn: ["BPMN-universet", '<circle cx="6" cy="20" r="5" fill="none" stroke="#fff" stroke-width="2.5"/><rect x="14" y="13" width="12" height="14" rx="3" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M33 13l6 7-6 7-6-7z" fill="none" stroke="#ffd166" stroke-width="2.5"/>'],
  bmc: ["Business Model Canvas", '<g fill="#ffe873"><rect x="2" y="2" width="7" height="24"/><rect x="11" y="2" width="7" height="11"/><rect x="11" y="15" width="7" height="11"/><rect x="20" y="2" width="7" height="24" fill="#ffd166"/><rect x="29" y="2" width="9" height="24"/><rect x="2" y="28" width="17" height="10"/><rect x="21" y="28" width="17" height="10"/></g>'],
  sipoc: ["SIPOC-universet", '<g fill="#8ecae6"><rect x="1" y="6" width="6" height="28" rx="2"/><rect x="9" y="6" width="6" height="28" rx="2"/><rect x="17" y="6" width="6" height="28" rx="2" fill="#ffd166"/><rect x="25" y="6" width="6" height="28" rx="2"/><rect x="33" y="6" width="6" height="28" rx="2"/></g>'],
  regression: ["Regressions-universet", '<path d="M3 37h34M3 37V3" stroke="#a9b8d6" stroke-width="2"/><g fill="#4cc9f0"><circle cx="9" cy="30" r="2.5"/><circle cx="15" cy="27" r="2.5"/><circle cx="21" cy="20" r="2.5"/><circle cx="28" cy="16" r="2.5"/><circle cx="34" cy="9" r="2.5"/></g><path d="M5 33 37 7" stroke="#ffd166" stroke-width="2.5"/>'],
  docker: ["Docker-universet", '<rect x="1" y="5" width="38" height="30" rx="5" fill="#05070d" stroke="#2bb673" stroke-width="2"/><path d="M8 14l6 6-6 6M17 27h12" stroke="#8dffb3" stroke-width="3" fill="none" stroke-linecap="round"/>'],
  network: ["Netværks-universet", '<path d="M20 9 8 31M20 9l12 22M8 31h24" stroke="#4cc9f0" stroke-width="2.5"/><circle cx="20" cy="9" r="6" fill="#ffd166"/><circle cx="8" cy="31" r="5" fill="#4cc9f0"/><circle cx="32" cy="31" r="5" fill="#4cc9f0"/>'],
  layers: ["Lagdelt arkitektur", '<rect x="8" y="3" width="24" height="9" rx="3" fill="#ff9aa8"/><rect x="5" y="15" width="30" height="9" rx="3" fill="#ffe6b3"/><rect x="2" y="27" width="36" height="10" rx="3" fill="#c58b5b"/>'],
  funfact: ["Fun fact", '<rect x="3" y="5" width="34" height="30" rx="3" fill="#f3efe4"/><rect x="7" y="9" width="26" height="6" fill="#e63946"/><path d="M7 20h12M7 24h12M7 28h12" stroke="#333" stroke-width="2"/><rect x="22" y="19" width="11" height="11" fill="#999"/>'],
  http: ["HTTP-universet", '<path d="M4 13h28l-6-6M36 27H8l6 6" stroke="#8dffb3" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
};

// Konstant SVG (ingen brugerdata) — derfor ok med innerHTML.
const NISSE = `<svg viewBox="0 0 120 150" class="nisse" aria-hidden="true">
<path d="M22 60 Q55 -12 104 44 L98 58 Z" fill="#e63946"/><circle cx="104" cy="46" r="10" fill="#fff"/>
<rect x="16" y="54" width="88" height="16" rx="8" fill="#fff"/><circle cx="60" cy="92" r="30" fill="#ffd9c0"/>
<circle cx="49" cy="87" r="4" fill="#1b1b1b"/><circle cx="71" cy="87" r="4" fill="#1b1b1b"/>
<circle cx="41" cy="97" r="5" fill="#ff9aa8"/><circle cx="79" cy="97" r="5" fill="#ff9aa8"/>
<path d="M28 98 Q60 160 92 98 Q76 112 60 108 Q44 112 28 98Z" fill="#fff"/>
<path d="M51 104 Q60 110 69 104" stroke="#b23" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
const CONTAINER = `<svg viewBox="0 0 200 120" aria-hidden="true"><g class="ship">
<rect x="30" y="40" width="140" height="56" rx="6" fill="var(--team, #2496ed)"/>
<g stroke="rgba(0,0,0,.25)" stroke-width="4"><line x1="55" y1="46" x2="55" y2="90"/><line x1="80" y1="46" x2="80" y2="90"/><line x1="105" y1="46" x2="105" y2="90"/><line x1="130" y1="46" x2="130" y2="90"/><line x1="155" y1="46" x2="155" y2="90"/></g>
<path d="M120 42 Q150 -4 182 30 L176 40 Z" fill="#e63946"/><circle cx="182" cy="31" r="8" fill="#fff"/><rect x="114" y="36" width="70" height="10" rx="5" fill="#fff"/>
<path d="M10 100 H190 L170 116 H30 Z" fill="#13294f"/></g></svg>`;
// Kane med hydraulik: ingen personer, kun køretøj + gave + guldkæde.
const SLEIGH = `<svg viewBox="0 0 240 110" aria-hidden="true" class="sleigh"><g class="body">
<path d="M14 66 Q10 40 40 40 H150 Q170 40 182 54 L228 58 Q236 60 232 70 L224 76 H22 Q12 76 14 66Z" fill="#b3122a" stroke="#ffd166" stroke-width="4"/>
<path d="M40 40 Q40 18 64 18 H96" fill="none" stroke="#ffd166" stroke-width="6" stroke-linecap="round"/>
<rect x="104" y="14" width="34" height="28" rx="4" fill="#2bb673" stroke="#ffd166" stroke-width="3"/><path d="M121 14v28M104 28h34" stroke="#ffd166" stroke-width="4"/>
<path d="M30 60 H200" stroke="#ffd166" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/></g>
<g class="wheel w1"><circle cx="58" cy="84" r="18" fill="#111" stroke="#ffd166" stroke-width="4"/><circle cx="58" cy="84" r="6" fill="#ffd166"/></g>
<g class="wheel w2"><circle cx="190" cy="84" r="18" fill="#111" stroke="#ffd166" stroke-width="4"/><circle cx="190" cy="84" r="6" fill="#ffd166"/></g></svg>`;

const $ = (s) => document.querySelector(s);
const view = $("#view");

// ---- tokens
// localStorage kan kaste eller være null (Safari "Bloker alle cookies", nogle in-app-browsere): så lever token i URL'ens #t=,
// så en genindlæsning af fanen stadig er samme spiller. store() returnerer null ved fejl.
const store = (op, k, v) => { try { return localStorage[op](k, v); } catch { return null; } };
const params = new URLSearchParams(location.search);
if (params.get("k")) store("setItem", "jq.k", params.get("k"));
const joinKey = params.get("k") || store("getItem", "jq.k") || "";
let token = store("getItem", "jq.token") || new URLSearchParams(location.hash.slice(1)).get("t");
// AbortSignal.timeout findes først fra iOS 16; uden timeout kan en hængende fetch blokere polling for altid.
const timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };

// ---- lokal tilstand
let S = null;            // seneste spillervisning
let kicked = false, ended = false;
let joinErr = "", joinBusy = false;
const draft = { name: "", team: null }; // team: kaptajnens holdnavn-kladde (null = brug nuværende)
const digits = {};       // qid -> indtastede cifre (runde 2)
const sending = {};      // qid -> svar der er på vej til serveren (vises med det samme)
const optionsAt = {};    // qid -> lokalt tidspunkt hvor indslagets svar kommer (fase 1 → 2)
const segSeen = new Set(), optsSeen = new Set(), openTimer = new Set(); // engangs-ting for indslag
const deadlines = {};    // qid -> lokal deadline (Date.now()-baseret)
let introSeen = false;
let stepStart = Date.now(); // lokal tid hvor det aktuelle trin startede (fra serverens stepMs)
// Runde 2 er hemmelig: første gang intro'en vises, kører en kort "klassificeret → kodelås knækker → bum"-sekvens.
const REVEAL_MS = 3400;
let revealUntil = 0, introAnim = true;
let finalAt = 0, confettiDone = false, reactUntil = 0, lastSig = "";
// Storskærmens finale (scenes.js final()): podiet falder ind 3. → 2. → 1., og nr. 1 lander ≈ 12,25 + 0,8 × pladser (højst 3) s
// efter finalens start (målt: 2 hold ≈ 14 s, 3+ hold ≈ 14,6 s). Telefonen afslører placeringen først dér — samme tal som spotify-helper.js.
const placeMs = () => 12250 + 800 * Math.min(3, Math.max(1, S?.final?.teamCount ?? S?.team?.teamCount ?? 3));
let socket = null, pollT = null, bannerT = null, hiddenAt = 0, refreshing = false, fx = null;

// ---- små hjælpere
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
const svg = (html, cls = "") => { const d = h("div", { class: "art " + cls }); d.innerHTML = html; return d; };
// Vibrér kun efter brugerens første tryk (ellers blokerer browseren og logger en fejl).
const buzz = (p = 30) => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch {} };
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2600);
}
const ERR = {
  badkey: "Invitationen er ugyldig. Scan QR-koden igen.", locked: "Lobbyen er låst 🔒 Sig til værten.",
  full: "Fuldt booket. Ligesom grupperummene.", name: "Navnet skal være 1–20 tegn.",
  slow: "Rolig. Serveren kører på SU. Prøv igen om lidt.", early: "Vent lidt — værten åbner for kaptajnvalg", taken: "For sent — holdet har allerede en kaptajn.",
  notcaptain: "Kun kaptajnen kan det.", late: "For sent — quizzen er gået i gang", closed: "For sent — spørgsmålet er lukket 🔒", value: "Ugyldigt svar.",
};

// ---- HTTP
async function api(path, body) {
  const res = await fetch(path, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "content-type": "application/json", "x-player-token": token || "" },
    body: body ? JSON.stringify(body) : undefined,
    signal: timeout(10000), // dårligt mobilnet: hellere en fejl end en evig "Sender…"
  });
  if (res.status === 410) { ended = true; stop(); render(); throw new Error("ended"); }
  if (res.status === 401 && token) { lostToken(); throw new Error("unknown"); }
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "http"), { code: data.error });
  if (data.state) apply(data.state);
  return data;
}
async function refresh() {
  if (!token || refreshing) return; // aldrig flere hængende polls oven i hinanden
  refreshing = true;
  try { apply(await api("/api/state")); } catch {} finally { refreshing = false; }
}
// Sæt token = null / ended = true FØR stop(), så socketens disconnect-event ikke starter polling igen.
function stop() {
  socket?.disconnect(); socket = null;
  clearInterval(pollT); pollT = null;
  clearTimeout(bannerT); $("#banner").hidden = true;
}
function lostToken() {
  if (S) kicked = true;
  token = null; S = null;
  store("removeItem", "jq.token");
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  stop();
  render();
}

// ---- forbindelse: push over socket; poll kun mens socketten er nede
function setOnline(on) {
  clearTimeout(bannerT);
  if (on) { clearInterval(pollT); pollT = null; $("#banner").hidden = true; return; }
  if (!token || ended) return;
  bannerT = setTimeout(() => { $("#banner").hidden = false; }, 1500); // korte udfald skal ikke blinke
  pollT ??= setInterval(refresh, 3000);
}
function connect() {
  if (!token) return;
  socket?.disconnect();
  socket = io({ auth: { token } });
  socket.on("connect", () => setOnline(true)); // serveren sender selv state ved forbindelse
  socket.on("disconnect", () => setOnline(false));
  socket.on("connect_error", () => setOnline(false));
  socket.on("state", apply);
  socket.on("kicked", () => { kicked = true; lostToken(); });
}

function apply(st) {
  if (!st || !st.screen) return;
  if (st.screen === "ended") { ended = true; stop(); render(); return; }
  if (st.screen === "unknown") { lostToken(); return; }
  const now = Date.now();
  for (const q of st.questions) {
    if (q.status === "open" && !q.paused) {
      deadlines[q.id] = now + q.remainingMs;
      if (q.optionsInMs > 0) {
        optionsAt[q.id] = now + q.optionsInMs;
        if (q.options && !openTimer.has(q.id)) { openTimer.add(q.id); setTimeout(rerender, q.optionsInMs + 30); } // åbn knapperne lokalt
      } else delete optionsAt[q.id];
    }
  }
  if (st.step.type === "captains" && S?.step.type !== "captains") buzz([80, 50, 80]); // folk skal kigge på telefonen
  if (st.stepMs != null) stepStart = now - st.stepMs; else if (S?.step.i !== st.step.i) stepStart = now;
  if (st.step.type === "final") { if (!finalAt) { finalAt = stepStart; for (const ms of [8000, placeMs()]) setTimeout(render, Math.max(0, finalAt + ms - now) + 100); } }
  else { finalAt = 0; confettiDone = false; }
  S = st;
  render();
}

// ---- wake lock
let wakeLock = null;
async function keepAwake() {
  try {
    if (!wakeLock && document.visibilityState === "visible" && "wakeLock" in navigator) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    }
  } catch {}
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  keepAwake();
  // Efter skærmlås kan socketten være død uden at vide det (ping-timeout er ~45 s): genforbind, så kommer state med det samme.
  if (socket && Date.now() - hiddenAt > 10000) connect(); else refresh();
});
document.addEventListener("click", keepAwake);

// ---- timer (kører uafhængigt af render)
function msLeft(q) { return q.paused ? q.remainingMs : Math.max(0, (deadlines[q.id] ?? Date.now()) - Date.now()); }
function tick() {
  if (document.hidden) return;
  const pres = view.querySelector(".opts.presenting");
  if (pres) {
    const q = S.questions.find((x) => x.id === S.liveQid);
    const left = (optionsAt[q?.id] ?? 0) - Date.now(), n = q?.options?.length || 4, step = q?.presentMs || 2500;
    pres.querySelectorAll(".opt:not(.shown)").forEach((b) => { if (left <= (n - 1 - Number(b.dataset.i)) * step) { b.classList.add("shown"); buzz(20); } });
  }
  const term = view.querySelector(".hackterm");
  if (term) {
    const t = hackT(), lines = HACK_LINES.filter(([ms]) => t >= ms);
    for (const [, x] of lines.slice(term.childElementCount)) term.append(h("p", { class: x.startsWith("⚠") ? "warn" : "" }, x)); // kun nye linjer animeres
    view.querySelector(".hacked")?.classList.toggle("alarm", t >= 1800);
  }
  const dial = view.querySelector(".dial");
  if (dial) {
    const t = REVEAL_MS - (revealUntil - Date.now());
    dial.textContent = t < 2000 ? String(Math.floor(Math.random() * 10000)).padStart(4, "0") : "✓✓✓✓";
  }
  if (!S) return;
  const el = view.querySelector(".timer");
  if (el) {
    const q = S.questions.find((x) => x.id === el.dataset.qid);
    if (q) {
      const left = q.status === "open" ? msLeft(q) : 0;
      el.querySelector(".timer-fill").style.width = (100 * left) / q.durationMs + "%";
      el.querySelector(".timer-txt").textContent = q.status === "open" ? (q.paused ? "⏸ " : "") + Math.ceil(left / 1000) : "";
      el.classList.toggle("hurry", q.status === "open" && left < 5000);
    }
  }
}
setInterval(tick, 100);

// ---- render
// Udseende styres af rundens tema, aldrig rundenummer. De hemmelige runders temanavne skrives bevidst ikke
// i denne (offentlige) fil: årstalsrunden kendes på type/kind "year", nyhedsrunden på "hverken semester eller år".
const isYearRound = (r) => r?.type === "year";
const isNewsRound = (r) => !!r?.theme && r.theme !== "semester" && r.type !== "year";
// Telefonen er "overtaget" (hacker-tema) fra rundens intro til sidste afsløring.
const isPwned = () => !!S && isNewsRound(S.round) && (S.step.type === "intro" || S.step.type === "q");
function isR2() {
  if (!S) return false;
  return isYearRound(S.round) && S.step.type !== "final" && Date.now() >= revealUntil; // temaet springer først frem efter afsløringen
}
const rerender = () => { lastSig = ""; render(); };
function render() {
  const finalReady = finalAt ? [8000, placeMs()].filter((ms) => Date.now() - finalAt >= ms).length : 0; // 0 trommer, 1 kåring, 2 placering
  const sig = JSON.stringify([S, kicked, ended, joinErr, joinBusy, finalReady, Date.now() < revealUntil,
    S && digits[S.liveQid], S && sending[S.liveQid], Date.now() < reactUntil, S && S.step.type === "intro" && hackT() < HACK_MS], (k, v) => (k === "remainingMs" || k === "serverNow" || k === "optionsInMs" || k === "stepMs" ? undefined : v));
  if (sig === lastSig) return;
  lastSig = sig;

  document.body.classList.toggle("r2", isR2());
  document.body.classList.toggle("pwned", isPwned());
  document.body.classList.toggle("hackmode", !!S && S.step.type === "intro" && isNewsRound(S.round) && hackT() < HACK_MS);
  document.body.style.setProperty("--team", S?.team?.color || "#ffd166");
  $("#top").replaceChildren(...(S && !ended ? header() : []));
  let screen;
  if (ended) screen = endedScreen();
  else if (!S) screen = kicked ? kickedScreen() : token ? connectingScreen() : joinKey ? joinScreen() : notInvited();
  else screen = page();
  // Bevar fokus og markør i et inputfelt, så en ny state ikke afbryder tastning.
  const act = document.activeElement, focusId = act?.tagName === "INPUT" ? act.id : null, sel = focusId && [act.selectionStart, act.selectionEnd];
  view.replaceChildren(screen);
  if (focusId) { const f = document.getElementById(focusId); if (f) { f.focus(); try { f.setSelectionRange(...sel); } catch {} } }
  if (S) tick();
}

function header() {
  const t = S.team;
  if (!t) return [h("div", { class: "brand" }, "🎄 Julefrokost i GBG-E212"), h("div", { class: "who" }, S.me.name)];
  return [
    h("div", { class: "chip" }, h("span", { class: "dot" }), h("span", { class: "name" }, t.name), S.me.isCaptain ? h("span", { class: "badge" }, "Kaptajn") : null),
    h("div", { class: "score" }, t.score.toLocaleString("da-DK"), h("small", {}, " p")),
    // Tags (rundepriser) på egen linje under navnet — aldrig i stedet for navnet.
    t.tags?.length ? h("div", { class: "tags" }, t.tags.map((x) => h("span", { class: "tag" }, "🏷 " + x))) : null,
  ].filter(Boolean);
}

// Telefonen viser altid det aktuelle trin (følger storskærmen).
function page() {
  const q = S.questions.find((x) => x.id === S.liveQid);
  const el = q ? questionPage(q) : screenPage();
  // Årstalsrunden: lille fremdrift i rundens stil (guldkæde-perler), kun mens der spilles sange.
  if (isR2() && q) { const n = S.round?.songCount || 10; el.prepend(h("p", { class: "chainbar", "aria-label": "Sang " + q.song + " af " + n }, Array.from({ length: n }, (_, i) => h("i", { class: i < q.song ? "on" : "" })))); }
  return el;
}

// ---- skærme uden for spørgsmål
function screenPage() {
  const st = S.step, t = S.team, r = S.round || {};
  if (st.type === "lobby" || (!t && st.type !== "final")) {
    return h("section", { class: "screen center" },
      svg(CONTAINER, "boot"),
      h("p", { class: "kicker" }, "Container kører ✓"),
      h("h1", {}, "Du er med, ", S.me.name, "! 🎉"),
      h("p", { class: "big dots" }, st.type === "lobby" ? "Værten deler snart hold" : "Venter på et hold", h("span", {}, "...")),
      h("p", { class: "small" }, "Lad skærmen være tændt — telefonen følger storskærmen."));
  }
  if (st.type === "teams") { // kun "find jeres hold" — kaptajnvalget åbner først på næste trin
    return h("section", { class: "screen teamscreen" },
      h("p", { class: "kicker" }, "Dit hold"),
      h("h1", { class: "teamname" }, t.name),
      h("p", { class: "big" }, "Find dit hold. Nej, I kan ikke bytte 👀"),
      h("p", { class: "members" }, t.memberNames.join(" · ")));
  }
  if (st.type === "captains") {
    const naming = S.me.isCaptain && t.canRename;
    return h("section", { class: "screen teamscreen" },
      naming ? null : h("p", { class: "kicker" }, "Dit hold"),
      naming ? null : h("h1", { class: "teamname" }, t.nameChosen || !t.captainId ? t.name : "Kaptajnen vælger navn…"),
      captainBlock(),
      naming ? nameForm(t) : null,
      h("p", { class: "members" }, t.memberNames.join(" · ")),
      reactBar());
  }
  if (st.type === "intro" && isNewsRound(r)) return newsIntro(r);
  if (st.type === "intro" && isYearRound(r)) {
    if (!introSeen) { // første gang: afsløringssekvens, derefter selve intro'en
      introSeen = true;
      revealUntil = Date.now() + REVEAL_MS;
      buzz([90, 60, 90, 60, 90]);
      setTimeout(() => { buzz([300]); }, 2500);
      setTimeout(rerender, REVEAL_MS + 20); // revealUntil sættes under render (efter signaturen), så tving en ny
    }
    if (Date.now() < revealUntil) return classifiedScreen();
    const anim = introAnim; // spray-animationen kører én gang lige efter afsløringen
    introAnim = false;
    return h("section", { class: "screen center r2-intro" + (anim ? " anim" : "") },
      h("div", { class: "neon-sign" }, h("span", { class: "neon small" }, "Runde " + (r.index || "")), h("h1", { class: "graffiti spray" }, r.title || "Runde " + (r.index || ""))),
      svg(SLEIGH, "ride"),
      h("p", { class: "voice" }, r.subtitle || ""),
      rulesBox(r), captainBlock(), reactBar());
  }
  if (st.type === "intro") {
    return h("section", { class: "screen center" },
      h("p", { class: "kicker" }, "Runde " + (r.index || 1)), h("h1", {}, r.title || ""), h("p", { class: "big" }, r.subtitle || ""),
      captainBlock(), reactBar());
  }
  if (st.type === "standings" && S.award?.mine) return awardScreen(S.award, st, t);
  if (st.type === "standings") {
    return h("section", { class: "screen center" },
      isNewsRound(r) ? h("p", { class: "restored" }, "✅ SYSTEM GENDANNET") : null,
      h("p", { class: "kicker" }, isR2() ? "Bandens rangliste 💰" : "Stilling 📊"),
      h("h1", { class: "place" }, "Nr. " + t.place), h("p", { class: "big" }, "af " + t.teamCount + " hold · " + t.score.toLocaleString("da-DK") + " point"),
      reactBar());
  }
  if (st.type === "final") {
    if (!finalAt || Date.now() - finalAt < (S.award?.mine ? 8000 : placeMs())) {
      return h("section", { class: "screen center" }, h("p", { class: "drum" }, "🥁"), h("h1", {}, "Trommehvirvel…"), h("p", {}, "Kig op på storskærmen!"));
    }
    if (S.award?.mine && Date.now() - finalAt < placeMs()) return awardScreen(S.award, st, t);
    const f = S.final || { place: t?.place, teamCount: t?.teamCount, score: t?.score };
    fireConfetti(f.place);
    return h("section", { class: "screen center final" },
      h("p", { class: "trophy" }, f.place === 1 ? "🏆" : f.place === 2 ? "🥈" : f.place === 3 ? "🥉" : "🎄"),
      h("h1", { class: "place" }, "Nr. " + f.place),
      h("p", { class: "big" }, (t ? t.name : "") + " · " + (f.score ?? 0).toLocaleString("da-DK") + " point"),
      h("p", { class: "big" }, f.place === 1 ? "I er nu Senior Julearkitekter!" : "Det var en læringsoplevelse. Glædelig jul."));
  }
  return h("section", { class: "screen center" }, h("p", {}, "npm install julestemning…"));
}

function classifiedScreen() {
  const skip = () => { revealUntil = 0; rerender(); };
  return h("section", { class: "screen center classified", onclick: skip },
    h("p", { class: "stamp" }, "🔒 KLASSIFICERET"),
    h("div", { class: "lock" }, h("div", { class: "shackle" }), h("div", { class: "lockbody" }, h("span", { class: "dial" }, "0000"))),
    h("p", { class: "decrypt" }, h("span", { class: "d1" }, "Dekrypterer næste runde…"), h("span", { class: "d2" }, "ADGANG GIVET 🔓")),
    h("p", { class: "small" }, "Tryk for at springe over"),
    h("div", { class: "flash", "aria-hidden": "true" }));
}

function captainBlock() {
  const t = S.team;
  if (!t) return null;
  if (!t.captainId) {
    return h("div", { class: "captain" },
      h("button", { class: "btn huge cta", type: "button", onclick: claimCaptain }, "📱 Vi bruger min telefon"),
      h("p", { class: "small" }, "Første tryk vinder. Kaptajnen svarer – og tager skylden."));
  }
  if (S.me.isCaptain) return h("div", { class: "captain me" }, "🎅 Du er kaptajn. Alt er din skyld nu.");
  return h("div", { class: "captain" }, "Kaptajn: ", h("b", {}, t.captainName || "?"));
}
// Kaptajnen navngiver holdet (kun mens canRename). Navnet er brugerdata → kun value/textContent.
function nameForm(t) {
  const val = draft.team ?? (t.nameChosen ? t.name : "");
  const input = h("input", { id: "teamname", maxlength: 24, autocomplete: "off", autocapitalize: "words", enterkeyhint: "done", placeholder: "Holdnavn", value: val });
  input.addEventListener("input", () => { draft.team = input.value; });
  const pick = (n) => { draft.team = n; input.value = n; buzz(10); };
  return h("form", { class: "nameform", onsubmit: (e) => { e.preventDefault(); saveTeamName(); } },
    h("label", { for: "teamname", class: "lbl" }, t.nameChosen ? "Holdnavn (kan ændres)" : "Giv jeres hold et navn"), input,
    (S.nameSuggestions || []).length ? h("div", { class: "sugg" }, S.nameSuggestions.slice(0, 4).map((n) => h("button", { type: "button", class: "chipbtn", onclick: () => pick(n) }, n))) : null,
    h("button", { type: "submit", class: "btn save" }, t.nameChosen ? "Gem nyt navn" : "Gem navn ✓"));
}
async function saveTeamName() {
  const name = (draft.team ?? "").trim();
  if (!name || name.length > 24) return toast("Holdnavnet skal være 1–24 tegn.");
  try { await api("/api/teamname", { name }); draft.team = null; buzz([50, 30, 50]); toast("Holdnavn gemt ✓"); }
  catch (e) { toast(e.code === "taken" ? "Navnet er taget" : e.code === "name" ? "Holdnavnet skal være 1–24 tegn." : ERR[e.code] || "Det gik ikke. Prøv igen."); refresh(); }
}
async function claimCaptain() {
  buzz(40);
  try { await api("/api/captain", {}); buzz([60, 40, 60]); }
  catch (e) { toast(ERR[e.code] || "Det gik ikke. Prøv igen."); refresh(); }
}

function reactBar() {
  if (!S.team || S.me.isCaptain) return null;
  const cool = Date.now() < reactUntil;
  return h("div", { class: "react" },
    REACTIONS.map((e, i) => h("button", { type: "button", class: "emoji", disabled: cool, "aria-label": "Reaktion " + e, onclick: () => react(i) }, e)));
}
async function react(i) {
  if (Date.now() < reactUntil) return;
  reactUntil = Date.now() + 1500; buzz(15); render();
  setTimeout(render, 1550);
  try { await api("/api/react", { emoji: i }); } catch (e) { if (e.code === "slow") toast(ERR.slow); }
}

// Pointregler fra quiz.json (via round), så teksten følger indholdet.
function rulesBox(r) {
  if (!r.scoring) return null;
  const n = (x) => x.toLocaleString("da-DK");
  const rows = r.scoring.map((x) => (x.maxDiff === 0 ? "Rigtigt år" : x.maxDiff + " år fra") + ": " + n(x.points));
  const fra = r.bonusMaxDiff === 0 ? "på rigtigt år" : "højst " + r.bonusMaxDiff + " år fra";
  return h("div", { class: "rules" },
    h("p", {}, "Tast årstallet. Jo tættere, jo flere point."),
    h("p", { class: "rows" }, rows.map((x) => h("span", {}, x))),
    h("p", { class: "small" }, [r.speedBonus ? "Hurtigt svar " + fra + ": op til +" + n(r.speedBonus) + " ekstra" : null, r.seconds ? r.seconds + " sek. pr. sang" : null].filter(Boolean).join(" · ")));
}

// ---- spørgsmål
function questionPage(q) {
  const r2 = q.kind === "year";
  const presenting = q.segment && q.options && optionsAt[q.id] > Date.now(); // svarene præsenteres stadig ét ad gangen
  const canAnswer = q.status === "open" && S.me.isCaptain && !presenting;
  const uni = !r2 && UNI[q.universe];
  const sec = h("section", { class: `q uni-${q.universe || "none"} status-${q.status}` });
  const add = (...n) => sec.append(...n.filter(Boolean));
  const seg = q.segment;
  if (seg && !q.options && q.status === "open") return breakingScreen(q, seg);
  if (seg) {
    sec.classList.add("segment");
    add(h("div", { class: "qhead" }, h("span", { class: "kicker seg-name" + (/deluxe/i.test(seg.name) ? " deluxe" : "") }, "> " + seg.name)));
  } else if (!r2) add(h("div", { class: "qhead" }, // årstalsrunden har guldperle-fremdrift i stedet
    uni ? svg(`<svg viewBox="0 0 40 40">${uni[1]}</svg>`, "uni-ico") : null,
    h("span", { class: "kicker" }, uni ? uni[0] : "Sang " + q.song),
    uni ? h("span", { class: "songno" }, "Sang " + q.song) : null));
  if (q.universe === "funfact" && q.status !== "revealed") add(seg ? h("div", { class: "ff-q leak" }, h("span", { class: "leak-k" }, "📁 lækket_fil.txt"), h("span", {}, q.text)) : h("p", { class: "ff-q" }, q.text));
  if (q.status === "revealed" && q.reveal) add(revealBox(q)); // resultatet øverst
  else {
    if (!S.team?.captainId) add(captainBlock());
    add(h("div", { class: "timer", "data-qid": q.id }, h("div", { class: "timer-fill" }), h("span", { class: "timer-txt" })));
    const done = q.status === "open" && q.answer && !(q.id in sending);
    add(h("p", { class: "status" + (done ? " ok" : "") }, presenting ? "" : statusText(q)));
  }
  if (!r2) {
    const o = options(q, canAnswer);
    if (presenting) o.classList.add("presenting");
    else if (seg && q.status === "open" && !optsSeen.has(q.id)) { optsSeen.add(q.id); buzz([60, 40, 60]); } // nu kan der svares
    add(o);
  } else if (q.status !== "revealed") add(yearPad(q, canAnswer));
  if (q.status !== "open") add(reactBar());
  return sec;
}

// Indslag fase 1: kun "breaking" + nedtælling til svarene; spørgsmålet står på storskærmen.
// Runde-intro for nyhedsindslaget (hemmelig runde): kort splash. Navn og regler kommer kun fra serveren.
let newsSeen = false;
// "Hacket"-intro: 0–6 s glitch og terminal uden noget navn; præcis ved 6 s (samme tid som storskærmen) afsløres rundens titel.
const HACK_MS = 6000;
const HACK_LINES = [[0, "> forbindelse oprettet…"], [600, "> omgår firewall [████░░░░] 47%"], [1200, "> omgår firewall [████████] 100%"],
  [1800, "⚠ ADGANG OVERTAGET"], [2600, "> overtager skærmen…"], [3400, "> kaptajner: hold telefonen klar"], [4200, "> uploader brainrot til jeres telefoner…"], [5000, "> sender om 1…"]];
let hackStep = -1;
const hackT = () => Date.now() - stepStart;
function newsIntro(r) {
  if (S.step.type === "intro" && hackT() < HACK_MS) {
    if (hackStep !== S.step.i) { // én gang pr. trin: planlæg vibrationer og afsløringen
      hackStep = S.step.i;
      const t = hackT();
      if (t < 600) buzz([50, 30, 50, 30, 50, 30, 200]);
      if (t < 1800) setTimeout(() => buzz([300, 100, 300]), 1800 - t);
      setTimeout(render, HACK_MS - t + 30);
    }
    return h("section", { class: "screen hacked" },
      h("div", { class: "hackterm", "aria-live": "off" }),
      h("p", { class: "hackalert" }, "⚠ ADGANG OVERTAGET"));
  }
  const first = !newsSeen;
  if (first) { newsSeen = true; buzz([120, 60, 120, 60, 240]); }
  const n = (x) => Number(x).toLocaleString("da-DK");
  return h("section", { class: "screen termscreen" + (first ? " splash" : "") },
    h("p", { class: "tline" }, "> afsender identificeret:"),
    h("h1", { class: "payload" }, r.title || "Runde " + (r.index || "")),
    r.subtitle ? h("p", { class: "tline" }, "> " + r.subtitle) : null,
    h("div", { class: "tbox" },
      r.points ? h("p", {}, "> rigtigt svar: " + n(r.points) + (r.speedBonus ? " + op til " + n(r.speedBonus) + " for fart" : "")) : null,
      r.seconds ? h("p", {}, "> svartid: " + r.seconds + " sek. — point falder hurtigt") : null),
    captainBlock(), reactBar());
}

function breakingScreen(q, seg) {
  const first = seg.first && !segSeen.has(q.id);
  if (!segSeen.has(q.id)) { segSeen.add(q.id); buzz(first ? [120, 60, 120, 60, 240] : [80, 40, 80]); }
  return h("section", { class: "screen termscreen" + (first ? " splash" : "") },
    h("h1", { class: "payload" + (/deluxe/i.test(seg.name) ? " deluxe" : "") }, seg.name),
    h("p", { class: "tline big" }, "> kig op 👀"),
    !S.team?.captainId ? captainBlock() : null);
}

function statusText(q) {
  const r2 = q.kind === "year";
  if (q.status === "closed") return r2 ? "🔒 Bossen tæller op…" : "🔒 Tiden er gået — afsløring om lidt";
  if (q.paused) return "⏸ Pause";
  if (!S.me.isCaptain) {
    if (q.answer) return "✅ Kaptajnen har svaret";
    return S.team?.captainName ? "👀 Kun kaptajnen (" + S.team.captainName + ") svarer — hjælp til!" : "Ingen kaptajn endnu";
  }
  if (q.id in sending) return "📤 Sender…";
  if (q.answer) return r2 ? "✅ Svar sendt — tryk Slet for at rette" : q.segment ? "> svar sendt ✓" : "✅ Svar sendt — du kan nå at skifte";
  return r2 ? "Tast hele årstallet" : q.segment ? "> vælg et svar" : q.universe === "funfact" ? "Vælg et svar" : "Hvilket år udkom sangen?";
}

function options(q, canAnswer) {
  const r = q.status === "revealed" ? q.reveal : null;
  const labels = q.optionLabels || ["A", "B", "C", "D"];
  return h("div", { class: "opts" },
    (q.options || []).map((o, i) => {
      let cls = "opt";
      if ((sending[q.id] ?? q.answer?.value) === i) cls += " picked";
      if (r && i === r.correctIndex) cls += " ok";
      else if (r && q.answer?.value === i) cls += " bad";
      return h("button", { type: "button", class: cls, disabled: !canAnswer, "data-i": i, onclick: () => answer(q, i) },
        h("span", { class: "letter" }, q.segment ? "[" + (labels[i] ?? "") + "]" : labels[i] ?? ""), h("span", { class: "val" }, o));
    }));
}

async function answer(q, value) {
  if ((sending[q.id] ?? q.answer?.value) === value) return; // samme svar igen (dobbelttryk) sendes ikke
  sending[q.id] = value; buzz(25); render();
  try { await api("/api/answer", { qid: q.id, value }); }
  catch (e) { if (e.message !== "unknown") toast(ERR[e.code] || "Svaret kom ikke igennem — prøv igen."); }
  finally { if (sending[q.id] === value) delete sending[q.id]; render(); }
}

// Runde 2: hele årstallet tastes (4 cifre) og sendes automatisk ved 4. ciffer.
function yearPad(q, canAnswer) {
  const d = digits[q.id] || "";
  const shown = d ? d.padEnd(4, "_") : q.answer ? String(q.answer.value) : "____";
  const sent = q.answer && !(q.id in sending) && (d === "" || Number(d) === q.answer.value);
  const left = 4 - d.length;
  const box = h("div", { class: "yearbox" + (sent ? " sent" : "") },
    h("div", { class: "year" + (shown === "____" ? " empty" : "") }, shown),
    h("div", { class: "yearnote" }, sent ? "Sendt ✓" : q.id in sending ? "Sender…" : d && left ? left + (left === 1 ? " ciffer" : " cifre") + " mere…" : ""));
  if (!S.me.isCaptain || q.status !== "open") return box;
  const key = (label, fn, cls = "") => h("button", { type: "button", class: "key " + cls, disabled: !canAnswer, onclick: fn }, label);
  const pad = h("div", { class: "pad" },
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(String(n), () => press(q, n))),
    key("⌫ Slet", () => { digits[q.id] = ""; buzz(15); render(); }, "del"),
    key("0", () => press(q, 0)));
  return h("div", { class: "yearwrap" }, box, pad);
}
async function press(q, n) {
  const d = digits[q.id] || "";
  if (d.length >= 4) return;
  const nd = d + n;
  digits[q.id] = nd; buzz(12); render();
  if (nd.length < 4) return;
  const y = Number(nd); // ingen interval-tjek: alt 4-cifret sendes
  sending[q.id] = y; render();
  try { await api("/api/answer", { qid: q.id, value: y }); buzz([40, 30, 80]); }
  catch (e) { digits[q.id] = ""; if (e.message !== "unknown") toast(ERR[e.code] || "Svaret kom ikke igennem — prøv igen."); }
  finally { delete sending[q.id]; render(); }
}

function revealBox(q) {
  const r = q.reveal;
  const song = h("p", { class: "song" }, h("b", {}, r.artist || ""), " – ", r.title || "");
  const pts = r.points ?? 0;
  const bonus = r.bonus ? h("p", { class: "bonusline" }, "⚡ heraf +" + r.bonus + " for fart") : null;
  if (q.segment) {
    return h("div", { class: "reveal term " + (r.correct ? "good" : "meh") },
      h("p", { class: "access" }, r.correct ? "ACCESS GRANTED" : "ACCESS DENIED"),
      h("p", { class: "ff-a" }, r.answerText || q.options?.[r.correctIndex] || ""),
      h("p", { class: "pts" }, r.correct ? "+" + pts + " point" : q.answer ? "0 point" : "Intet svar · 0 point"), bonus,
      r.title ? h("p", { class: "small" }, "> baggrundsmusik: " + (r.artist || "") + " – " + r.title) : null);
  }
  if (q.universe === "funfact") {
    return h("div", { class: "reveal " + (r.correct ? "good" : "meh") },
      h("p", { class: "kicker" }, "Rigtigt svar"), h("p", { class: "ff-a" }, r.answerText || q.options?.[r.correctIndex] || ""),
      h("p", { class: "pts" }, r.correct ? "+" + pts + " point" : q.answer ? "Forkert · 0 point" : "Intet svar · 0 point"), bonus,
      r.title ? h("p", { class: "small" }, "Musikken var: " + (r.artist || "") + " – " + r.title) : null);
  }
  if (q.kind !== "year") {
    return h("div", { class: "reveal " + (r.correct ? "good" : "meh") },
      h("p", { class: "bigyear" }, String(r.year)), song,
      h("p", { class: "pts" }, r.correct ? "+" + pts + " point" : q.answer ? "Forkert · 0 point" : "Intet svar · 0 point"), bonus);
  }
  const guess = r.value ?? q.answer?.value;
  const diffTxt = r.auto ? "⏰ Intet svar, så vi genererede et: " + guess + ". Ligesom jeres afleveringer."
    : guess == null ? "Intet bud." : r.diff === 0 ? "Præcist. +1000 aura 💎" : "I bød " + guess + " · " + r.diff + " år fra";
  return h("div", { class: "reveal gold " + (pts ? "good" : "meh") },
    h("p", { class: "bigyear" }, String(r.year)), song,
    h("p", {}, diffTxt), h("p", { class: "pts graffiti" }, "+" + pts + " point"), bonus);
}

// Rundens kåring (fx efter nyhedsrunden): kun på vindernes telefoner. Titel og tekst kommer fra serveren.
let awardFiredAt = -1;
function awardScreen(a, st, t) {
  if (awardFiredAt !== st.i) {
    awardFiredAt = st.i; buzz([100, 50, 100, 50, 300]);
    const fire = confettiFx();
    if (fire) {
      for (let i = 0; i < 3; i++) setTimeout(() => fire({ particleCount: 110, spread: 100, origin: { y: 0.65 }, colors: ["#ffd166", "#ffffff", "#2bb673", "#9c7a14"] }), i * 500);
    }
  }
  return h("section", { class: "screen center award" + (st.type === "final" ? " final-award" : "") },
    h("p", { class: "kicker" }, "I vandt runden 🏆"),
    h("p", { class: "big" }, "Jeres hold får tagget"),
    h("h1", { class: "award-title" }, a.title || ""),
    h("p", {}, (t.name || "") + " beholder navnet — tagget følger med resten af aftenen"),
    a.subtitle ? h("p", { class: "small" }, a.subtitle) : null,
    a.points ? h("p", { class: "pts" }, "+" + Number(a.points).toLocaleString("da-DK") + " point i runden") : null,
    h("p", {}, "Samlet: nr. " + t.place + " af " + t.teamCount + " · " + t.score.toLocaleString("da-DK") + " point"));
}

const confettiFx = () => (fx ??= window.confetti?.create($("#confetti"), { resize: true, useWorker: false }));
function fireConfetti(place) {
  const fire = confettiFx();
  if (confettiDone || !fire) return;
  confettiDone = true;
  const n = place === 1 ? 4 : 1;
  for (let i = 0; i < n; i++) setTimeout(() => fire({ particleCount: 120, spread: 90, origin: { y: 0.7 }, colors: ["#e63946", "#2bb673", "#ffd166", "#ffffff"] }), i * 600);
}

// ---- join, smidt ud, slut
function joinScreen() {
  const name = h("input", { id: "name", maxlength: 20, autocomplete: "off", autocapitalize: "words", enterkeyhint: "go", placeholder: "Dit navn", value: draft.name });
  name.addEventListener("input", () => { draft.name = name.value; });
  return h("form", { class: "screen join center", onsubmit: (e) => { e.preventDefault(); join(); } },
    svg(CONTAINER, "boot"),
    h("h1", {}, "Julefrokost i GBG-E212 🎄"),
    h("label", { for: "name", class: "lbl" }, "Hvad hedder du?"), name,
    joinErr ? h("p", { class: "err" }, joinErr) : null,
    h("button", { type: "submit", class: "btn huge cta", disabled: joinBusy }, joinBusy ? "Building…" : "Docker compose up --build"));
}
async function join() {
  if (joinBusy) return;
  const name = draft.name.trim();
  if (!name || name.length > 20) { joinErr = ERR.name; render(); return; }
  joinBusy = true; joinErr = ""; render();
  try {
    const res = await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k: joinKey, name }), signal: timeout(10000) });
    if (res.status === 410) { ended = true; return; }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { joinErr = ERR[data.error] || "Noget gik galt. Prøv igen."; return; }
    token = data.token; kicked = false;
    if (store("setItem", "jq.token", token) === null) history.replaceState(null, "", "#t=" + token); // intet lager: token i fanens URL
    buzz([50, 30, 50]);
    connect();
    apply(data.state);
  } catch { joinErr = "Ingen forbindelse. Prøv igen."; }
  finally { joinBusy = false; render(); }
}
function kickedScreen() {
  return h("section", { class: "screen center" }, svg(NISSE), h("p", { class: "code" }, "404"), h("h1", {}, "Du er smidt ud"),
    h("p", {}, "Spiller not found. Spørg værten."),
    joinKey ? h("button", { class: "btn huge", type: "button", onclick: () => { kicked = false; render(); } }, "Join igen") : null);
}
function connectingScreen() {
  return h("section", { class: "screen center" }, svg(CONTAINER, "boot"), h("h1", {}, "npm install julestemning"),
    h("p", { class: "dots" }, "Ignorerer 13 vulnerabilities", h("span", {}, "...")));
}
function notInvited() {
  return h("section", { class: "screen center" }, svg(NISSE), h("h1", {}, "Du er ikke inviteret 🎅"), h("p", {}, "Scan QR-koden på storskærmen."));
}
function endedScreen() {
  return h("section", { class: "screen center" }, svg(NISSE), h("h1", {}, "Festen er slut"), h("p", { class: "big" }, "Drik vand. Glædelig jul. 🎄"));
}

// ---- start
render();
if (token) connect();
