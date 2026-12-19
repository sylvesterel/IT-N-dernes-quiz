// Storskærm: socket, tastatur, scene-skift, holdbadges, BPMN-fremdrift, effekter og overlays.
// Faste zoner (se index.html) — intet element placeres oven i en anden zone.
import { io } from "/socket.io/socket.io.esm.min.js";
import * as sfx from "./sfx.js";
import { el, tpl, stage, teamColor, HAT, NISSE404, tagsOf, tagIcon } from "./util.js";
import { sceneKey, makeScene, R2, CHARTS, tagLine } from "./scenes.js";

const gsap = window.gsap;
const $ = (id) => document.getElementById(id);
const sceneEl = $("scene"), flowEl = $("flow"), laneEl = $("lane"), badgesEl = $("badges"), bgEl = $("bg");

/* ── skalering af 1920×1080-scenen ── */
function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.dataset.scale = k;
  stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
}
addEventListener("resize", fit);
fit();

/* ── sne (baggrund) ── */
const snowCv = $("snow"), sctx = snowCv.getContext("2d");
let heavySnow = false, snowHidden = false;
const flakes = Array.from({ length: 220 }, () => ({ x: Math.random() * 1920, y: Math.random() * 1080, r: 1 + Math.random() * 2.5, v: 0.4 + Math.random() * 1.1, w: Math.random() * 6 }));
function drawSnow(t) {
  sctx.clearRect(0, 0, 1920, 1080);
  if (snowHidden) return;
  sctx.fillStyle = "rgba(255,255,255,.7)";
  const n = heavySnow ? flakes.length : 80;
  for (let i = 0; i < n; i++) {
    const f = flakes[i];
    f.y += f.v * (heavySnow ? 2 : 1);
    if (f.y > 1085) { f.y = -5; f.x = Math.random() * 1920; }
    sctx.beginPath();
    sctx.arc(f.x + Math.sin(t / 1300 + f.w) * 12, f.y, f.r, 0, 6.283);
    sctx.fill();
  }
}

/* ── konfetti ── */
const fire = window.confetti.create($("confetti"), { resize: true, useWorker: false });
function burst() {
  const colors = ["#e63946", "#2bb673", "#ffd166", "#f8f9fa", "#4cc9f0"];
  fire({ particleCount: 180, spread: 100, origin: { y: 0.35 }, colors, scalar: 1.4 });
  setTimeout(() => fire({ particleCount: 120, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors, scalar: 1.3 }), 250);
  setTimeout(() => fire({ particleCount: 120, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors, scalar: 1.3 }), 400);
}

/* ── toast (i topbarens højre felt) ── */
let toastT = 0;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ── state + scener ── */
let S = null, cur = null, curKey = null;

// app gives scenes (også runde 2-scenerne i round2.js) adgang til fælles ting. Se kommentar i scenes.js.
const app = { sfx, burst, toast, state: () => S, snow: (on) => { heavySnow = on; } };

let backdrop = null, wasHacked = false;
// Kort "SYSTEM RESTORED"-glitch når Branco-hacket slutter (fuldskærm, fjernes af sig selv)
function restored() {
  const L = el("div", "restored");
  L.append(el("div", "rsbig", "✔ SYSTEM RESTORED"));
  stage.append(L);
  stage.dataset.rs = "1"; // scenen bag skjules imens (intet overlap)
  sfx.play("glitch");
  gsap.timeline({ onComplete: () => { L.remove(); delete stage.dataset.rs; } })
    .to(L, { x: () => Math.random() * 24 - 12, duration: 0.05, repeat: 9, yoyo: true })
    .to(L, { autoAlpha: 0, duration: 0.4 }, "+=0.7");
}
function render(prev) {
  const s = S;
  const type = s.ended ? "ended" : s.step?.type || "lobby";
  sfx.setPhase(type);
  const r2 = !s.ended && s.round?.theme === "gilli" && type !== "final"; // styres af tema, ikke rundenummer
  document.body.classList.toggle("r2", r2);
  // Branco-runden: hele chromen er "hacket" (intro + spørgsmål); stillingen efter runden = systemet gendannet
  const hacked = !s.ended && s.round?.theme === "branco" && (type === "intro" || type === "q");
  if (wasHacked && !hacked && !s.ended) restored();
  wasHacked = hacked;
  document.body.classList.toggle("hacked", hacked);
  snowHidden = hacked || r2; // dækket af hack-/gangster-baggrunden
  if (r2 && !backdrop && R2?.gangsterBackdrop) { try { backdrop = R2.gangsterBackdrop(bgEl); } catch (e) { console.error(e); } }
  if (!r2 && backdrop) { try { backdrop.destroy(); } catch {} backdrop = null; bgEl.replaceChildren(); }

  const key = sceneKey(s);
  let stale = false;
  try { stale = !!cur?.stale?.(s); } catch {}
  if (key !== curKey || stale) {
    try { cur?.destroy(); } catch {}
    sceneEl.replaceChildren();
    sceneEl.className = "scene";
    curKey = key;
    app.boot = !prev; // første state efter (gen)indlæsning: scener viser slutstilling i stedet for lange animationer
    try { cur = makeScene(s, sceneEl, app); } catch (e) { console.error(e); cur = null; }
  } else {
    try { cur?.update(s, prev); } catch (e) { console.error(e); }
  }
  updateAuto(s);
  updateTop(s);
  updateBadges(s);
  updateFlow(s);
  if (!$("ov-standings").hidden) openStandings(true);
  if (!$("ov-players").hidden) openPlayers(true);
}

const BRAND = $("brand").innerHTML; // konstant skabelon
function updateTop(s) {
  const st = s.step || {};
  let label = "";
  const hacked = document.body.classList.contains("hacked"), gilli = document.body.classList.contains("r2");
  const brand = hacked ? "branco@julefrokost-prod:~#" : null;
  if (brand) { if ($("brand").textContent !== brand) $("brand").textContent = brand; }
  else if ($("brand").innerHTML !== BRAND) $("brand").innerHTML = BRAND;
  // Kun runde-kontekst under spørgsmål og stilling; lobby/hold/intro/finale har titlen i selve scenen.
  if (hacked) label = "⚠ SYSTEM OVERTAGET"; // indslagets navn står i scenen
  else if (s.round && ["q", "standings"].includes(st.type)) {
    label = gilli ? s.round.title : `Runde ${s.round.index} · ${s.round.title}`;
    if (st.song) label += gilli ? ` · ${st.song}/${s.round.songCount}` : ` · sang ${st.song}/${s.round.songCount}`;
  }
  $("roundLabel").textContent = label;
}

/* ── auto-stilling: ~5 s efter en afsløring glider stillingen ind i scene-zonen (virker for alle spørgsmålsscener) ── */
const AUTO_MS = 5000;
let autoT = 0, autoKey = null, autoLayer = null, autoChart = null, autoScores = "";
const scoreKey = (s) => s.teams.map((t) => t.score).join(",");
function seqNo(s) { // spørgsmålets løbenummer 1–22, så graftypen roterer
  const st = s.step;
  return (s.flow || []).filter((f) => f.kind === "task" && f.round < st.round).length + st.song;
}
// Gilli-runden kan have en længere afsløring (B's "sov i timen"-akt); vent på den, så stillingen ikke afbryder den.
function autoDelay(s) {
  const d = s.question?.kind === "year" ? R2?.revealDuration?.(s) : 0;
  return d > 0 ? Math.max(AUTO_MS, d + 3000) : AUTO_MS; // afsløringens animation + læsetid
}
function clearAuto() {
  clearTimeout(autoT);
  autoT = 0;
  try { autoChart?.destroy(); } catch {}
  autoChart = null;
  autoLayer?.remove();
  autoLayer = null;
  delete sceneEl.dataset.auto;
}
function drawAuto(s) {
  const box = autoLayer.querySelector(".chartbox");
  try { autoChart?.destroy(); } catch {}
  autoChart = null;
  box.replaceChildren();
  autoScores = scoreKey(s);
  if (CHARTS?.tableauChart) { try { autoChart = CHARTS.tableauChart(box, s, { n: seqNo(s) }); } catch (e) { console.error(e); } }
}
function showAuto() {
  const s = S;
  if (!s || s.step?.type !== "q" || s.step.qid !== autoKey) return;
  autoLayer = el("div", "autost");
  const seg = s.question?.segment;
  const label = seg ? seg.name : s.round?.theme === "gilli" ? `Gilli-sang ${s.step.song}` : `sang ${s.step.song}`;
  autoLayer.append(el("h1", "stitle", `Stilling efter ${label}`), el("p", "sub", tagLine(s)), el("div", "chartbox"));
  sceneEl.append(autoLayer);
  sceneEl.dataset.auto = "1";
  drawAuto(s);
  gsap.from(autoLayer, { y: 60, opacity: 0, duration: 0.6, ease: "power2.out" });
}
function updateAuto(s) {
  const rev = !s.ended && s.step?.type === "q" && s.question?.status === "revealed";
  const key = rev ? s.step.qid : null;
  if (key !== autoKey) {
    clearAuto();
    autoKey = key;
    if (key) autoT = setTimeout(showAuto, autoDelay(s));
  } else if (autoLayer && scoreKey(s) !== autoScores) drawAuto(s); // fx manuel pointjustering
}

/* ── holdbadges: én række i egen zone; lyser op når holdet har svaret, viser point ved afsløring ── */
let badgeKey = "";
const BADGES = new Map();
function updateBadges(s) {
  const q = s.question, show = !s.ended && s.step?.type === "q" && !!q;
  const teams = s.teams.filter((t) => t.memberIds.length);
  badgesEl.hidden = !show || !teams.length;
  if (badgesEl.hidden) return;
  const key = teams.map((t) => t.id + t.name + tagsOf(t).join()).join("|");
  if (key !== badgeKey) {
    badgeKey = key;
    BADGES.clear();
    badgesEl.replaceChildren();
    for (const t of teams) {
      const b = teamColor(el("div", "badge"), t.color);
      const name = el("span", "bname", t.name), info = el("span", "binfo");
      b.append(el("i", "bdot"), name);
      if (tagsOf(t).length) { const tg = el("span", "btag", tagsOf(t).map(tagIcon).join("")); tg.title = tagsOf(t).join(", "); b.append(tg); } // tags ved navnet
      b.append(info);
      badgesEl.append(b);
      BADGES.set(t.id, { b, info });
    }
  }
  const res = q.reveal?.results || [];
  for (const t of teams) {
    const o = BADGES.get(t.id);
    if (!o) continue;
    const answered = q.answeredTeamIds.includes(t.id);
    o.b.classList.toggle("on", answered);
    let info = "";
    if (q.status === "revealed") {
      const r = res.find((x) => x.teamId === t.id);
      info = r ? (r.points > 0 ? `+${r.points}` : "0") : "–";
      o.b.classList.toggle("won", !!r && r.points > 0);
    } else {
      info = answered && !document.body.classList.contains("hacked") ? "✓" : ""; // hacket chrome viser [✓] foran navnet
      o.b.classList.remove("won");
    }
    if (o.info.textContent !== info) o.info.textContent = info;
  }
}
function pingBadge(teamId) {
  const o = BADGES.get(teamId);
  if (!o) return;
  o.b.classList.remove("ping");
  void o.b.offsetWidth; // genstart CSS-animationen
  o.b.classList.add("ping");
}

/* ── BPMN-fremdrift ── */
let flowKey = "", flowNodes = [], flowEls = [], token = null, tokenAt = -1;
function updateFlow(s) {
  const flow = s.flow || [];
  const key = flow.map((f) => f.kind + f.label + (f.funfact ? "ff" : "") + (f.theme || "")).join("|");
  const W = 1824, H = 108, cy = 46, X0 = 48;
  if (key !== flowKey) {
    flowKey = key;
    tokenAt = -1;
    const n = flow.length || 1, gap = W / n;
    let svg = `<svg viewBox="0 0 1920 ${H}" width="1920" height="${H}">`;
    svg += `<line x1="${X0 + gap / 2}" y1="${cy}" x2="${X0 + W - gap / 2}" y2="${cy}" class="wire"/>`;
    for (let x = X0 + gap / 2 + 12; x < X0 + W - gap / 2; x += 26) svg += `<circle cx="${x}" cy="${cy + 8}" r="4" class="lb l${Math.round(x / 26) % 4}"/>`;
    flowNodes = flow.map((f, i) => {
      const x = X0 + gap / 2 + i * gap;
      if (f.kind === "start" || f.kind === "end") svg += `<circle class="node ${f.kind}" cx="${x}" cy="${cy}" r="18"/>`;
      else if (f.kind === "gateway") svg += `<path class="node gateway" d="M${x} ${cy - 22} L${x + 22} ${cy} L${x} ${cy + 22} L${x - 22} ${cy} Z"/>`;
      else svg += `<rect class="node task${f.funfact && f.theme !== "secret" ? " ff" : ""}${f.theme === "secret" ? " secret" : ""}" x="${x - 24}" y="${cy - 18}" width="48" height="36" rx="8"/>`;
      return x;
    });
    svg += `</svg>`;
    flowEl.innerHTML = svg; // konstant skabelon; labels indsættes som tekst nedenfor
    const svgEl = flowEl.querySelector("svg");
    flow.forEach((f, i) => {
      // Startevent har ingen etiket (BPMN-cirklen siger det selv); gateways hedder kort "Runde n", så intet støder sammen.
      // Branco-indslag (funfact) markeres med 📺 i stedet for sangnummeret.
      // Hemmelige runder (theme "secret") afslører intet: "?" / "???".
      const secret = f.theme === "secret";
      let txt = f.kind === "task" ? (secret ? "?" : f.funfact ? "📺" : String(f.label).match(/\d+/)?.[0] ?? "") : secret && f.kind === "gateway" ? "???" : f.kind === "gateway" ? `Runde ${f.round ?? ""}`.trim() : f.kind === "end" ? "Finale" : "";
      if (!txt) return;
      const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
      const inner = f.kind === "task";
      t.setAttribute("x", f.kind === "end" ? flowNodes[i] + 22 : flowNodes[i]);
      t.setAttribute("y", inner ? cy + 8 : cy + 48);
      t.setAttribute("class", inner ? "tl" : "ol");
      if (f.kind === "end") t.style.textAnchor = "end";
      t.textContent = txt;
      svgEl.append(t);
    });
    token = tpl("div", "token", HAT);
    flowEl.append(token);
    flowEls = [...flowEl.querySelectorAll(".node")];
  }
  const at = Math.max(0, Math.min(s.flowIndex ?? 0, flowNodes.length - 1));
  flowEls.forEach((n, i) => {
    n.classList.toggle("done", i < at);
    n.classList.toggle("now", i === at);
  });
  if (at !== tokenAt && flowNodes.length) {
    const x = flowNodes[at] - 18;
    if (tokenAt < 0) gsap.set(token, { x, y: 0 });
    else gsap.timeline().to(token, { x, duration: 0.5, ease: "power1.inOut" }, 0).to(token, { y: -14, duration: 0.25, ease: "power2.out", yoyo: true, repeat: 1 }, 0);
    tokenAt = at;
  }
}

/* ── emoji-reaktioner: flyver kun i den reserverede bane i højre kant ── */
function reaction(emoji) {
  if (laneEl.childElementCount > 12) return;
  const e = el("div", "react", emoji);
  laneEl.append(e);
  gsap.set(e, { x: 10 + Math.random() * 30, y: 700 });
  gsap.to(e, { y: Math.random() * 120, duration: 3 + Math.random(), ease: "power1.out", onComplete: () => e.remove() });
  gsap.to(e, { opacity: 0, duration: 0.8, delay: 2.4 });
}

/* ── overlays ── */
function closeOverlays() { for (const o of document.querySelectorAll(".overlay.ov")) o.hidden = true; }
function toggleOverlay(id, open) {
  const o = $(id), wasHidden = o.hidden;
  closeOverlays();
  if (wasHidden) { o.hidden = false; open?.(); }
}
let ovChart = null, ovStKey = "", ovPlKey = "";
function openStandings(refresh) {
  const key = S ? scoreKey(S) + S.teams.map((t) => t.name).join() : "";
  if (refresh && key === ovStKey) return;
  ovStKey = key;
  const box = $("ov-standings-chart");
  try { ovChart?.destroy(); } catch {}
  ovChart = null;
  box.replaceChildren();
  if (!S) return;
  if (CHARTS?.tableauChart) { try { ovChart = CHARTS.tableauChart(box, S, { n: 1 }); } catch (e) { console.error(e); } }
  else box.append(el("p", "ovhint", "Grafen kunne ikke indlæses."));
}
function openPlayers(refresh) {
  const key = S ? JSON.stringify([S.players, S.teams.map((t) => [t.name, t.color, t.captainId])]) : "";
  if (refresh && key === ovPlKey) return;
  ovPlKey = key;
  const box = $("ov-players-list");
  box.replaceChildren();
  if (!S) return;
  const groups = [...S.teams.map((t) => ({ t, ps: S.players.filter((p) => p.teamId === t.id) })), { t: null, ps: S.players.filter((p) => p.teamId == null) }];
  for (const { t, ps } of groups) {
    if (!ps.length) continue;
    const g = el("div", "pgroup" + (t ? "" : " wide")); // "Uden hold" = hele lobbyen før holddeling
    if (t) teamColor(g, t.color);
    g.append(el("h3", null, t ? t.name : "Uden hold"));
    for (const p of ps) {
      const b = el("button", "pbtn" + (p.connected ? "" : " off"), p.name + (t && t.captainId === p.id ? " 👑" : ""));
      b.addEventListener("click", () => { b.blur(); if (confirm(`Smid "${p.name}" ud af festen?`)) cmd({ type: "kick", playerId: p.id }); });
      g.append(b);
    }
    box.append(g);
  }
}

/* ── socket ── */
const socket = io({ transports: ["websocket", "polling"] });
const cmd = (c) => { if (socket.connected) socket.emit("cmd", c); else toast("⚠️ Ingen forbindelse til serveren"); };
app.cmd = cmd; // scener med knapper (lobbyens holdvælger)
let connT = 0;
function connLost(lost) {
  clearTimeout(connT);
  if (!lost) { $("conn").hidden = true; return; }
  connT = setTimeout(() => {
    $("conn-title").textContent = "404: Julemand Not Found";
    $("conn-sub").textContent = "Serveren røg. Ingen rører noget. Forbinder igen…";
    $("conn-art").innerHTML = NISSE404;
    $("conn").hidden = false;
  }, 1200);
}
socket.on("connect", () => connLost(false));
socket.on("disconnect", () => connLost(true));
socket.on("connect_error", () => connLost(true));
socket.on("state", (s) => {
  const prev = S;
  S = s;
  $("conn").hidden = socket.connected;
  render(prev);
});
socket.on("fx", (f) => {
  if (!S) return;
  if (f.type === "answered") pingBadge(f.teamId);
  else if (f.type === "react") reaction(f.emoji);
  else if (f.type === "captain") { toast(`👑 ${f.name} er kaptajn!`); try { cur?.captain?.(f.teamId); } catch (e) { console.error(e); } }
  else if (f.type === "teamname") { toast(`✏️ Nyt holdnavn: ${f.name}`); try { cur?.teamname?.(f.teamId); } catch (e) { console.error(e); } }
});

/* ── tastatur ── */
let selTeam = null, selT = 0;
function selectTeam(i) {
  const t = S?.teams.find((x) => x.id === i);
  if (!t) return;
  selTeam = i;
  toast(`Valgt: ${t.name} · +/− point · C kaptajn · X navn`);
  clearTimeout(selT);
  selT = setTimeout(() => { selTeam = null; }, 10000);
}

addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  sfx.unlock();
  const k = e.key;
  let handled = true;
  if (k === " " || k === "ArrowRight" || k === "PageDown") cmd({ type: "next" });
  else if (k === "ArrowLeft" || k === "PageUp") cmd({ type: "back" });
  else if (k === "p" || k === "P") cmd({ type: "pause" });
  else if (k === "r" || k === "R") cmd({ type: "restart" });
  else if (k === "s" || k === "S") toggleOverlay("ov-standings", openStandings);
  else if (k === "h" || k === "H" || k === "?") toggleOverlay("ov-help");
  else if (k === "k" || k === "K") toggleOverlay("ov-players", openPlayers);
  else if (k === "Escape") closeOverlays();
  else if (k === "f" || k === "F") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  else if (k === "m" || k === "M") toast(sfx.toggle() ? "🔊 Lydeffekter til" : "🔇 Lydeffekter fra");
  else if (k === "n" || k === "N") { if (confirm("Lav nyt join-link? Gamle QR-links holder op med at virke (spillere der er med, beholder pladsen).")) { cmd({ type: "rotateKey" }); toast("🔑 Nyt join-link"); } }
  else if (k === "l" || k === "L") { cmd({ type: "toggleLock" }); toast(S?.lobbyLocked ? "🔓 Åbner lobbyen" : "🔒 Låser lobbyen"); }
  else if (k === "b" || k === "B") { try { if (!$("ov-standings").hidden) ovChart?.joke?.(); else if (autoChart) autoChart.joke?.(); else cur?.joke?.(); } catch (e) { console.error(e); } }
  else if (/^[1-9]$/.test(k) && S?.step?.type === "lobby") { if (Number(k) >= 2 && Number(k) <= (S.teamsMax || 5)) cmd({ type: "setTeams", n: Number(k) }); }
  else if (/^[1-5]$/.test(k)) selectTeam(Number(k) - 1);
  else if ((k === "+" || k === "=" || k === "-" || k === "_") && selTeam != null) {
    const delta = k === "-" || k === "_" ? -100 : 100;
    cmd({ type: "adjust", teamId: selTeam, delta });
    toast(`${S.teams.find((t) => t.id === selTeam)?.name}: ${delta > 0 ? "+" : ""}${delta}`);
  } else if ((k === "x" || k === "X") && selTeam != null) {
    cmd({ type: "resetTeamName", teamId: selTeam });
    toast(`Holdnavn nulstillet for ${S.teams.find((t) => t.id === selTeam)?.name}`);
  } else if ((k === "c" || k === "C") && selTeam != null) {
    cmd({ type: "resetCaptain", teamId: selTeam });
    toast(`Kaptajn nulstillet for ${S.teams.find((t) => t.id === selTeam)?.name}`);
  } else handled = false;
  if (handled) e.preventDefault();
});

/* ── animationsløkke ── */
function loop(t) {
  drawSnow(t);
  try { cur?.tick?.(); } catch {}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
