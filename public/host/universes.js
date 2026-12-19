// Runde 1: ét fag-univers pr. sang (CONTRACT §10.1). Hele skærmen ER artefaktet; svarmulighederne (årstal) sidder i dets felter.
// Fælles for alle universer: header (sang · spørgsmål/afsløring · timer), hint-nedtælling + unlock, afsløring med holdprikker.
// Hvert univers bygger kun sin krop (1704×658 px) og returnerer { opts: [4 felter], hint: hint-felt }.
import { el, tpl, shell, teamColor, fitText, hash, VINYL } from "./util.js";

const gsap = window.gsap;
const SVGNS = "http://www.w3.org/2000/svg";

const NAMES = {
  swot: "SWOT-analyse", tows: "TOWS-matrix", bpmn: "BPMN-proces", docker: "docker compose", bmc: "Business Model Canvas",
  network: "Netværkstopologi", layers: "Lagdelt arkitektur", regression: "Regressionsanalyse", http: "HTTP-request", sipoc: "SIPOC",
};
const MONO = new Set(["docker", "http", "network"]); // timer + hint i terminal-stil

// Et svarfelt: etiket, valgfrit navn, årstal og plads til holdprikker.
function opt(cls, label, name) {
  const o = el("div", "opt " + (cls || ""));
  const head = el("div", "ohead");
  head.append(el("span", "olab", label));
  if (name) head.append(el("span", "oname", name));
  o.append(head, el("div", "oyear"), el("div", "odots"));
  return o;
}
function hintBox(cls, title) {
  const h = el("div", "hint " + cls);
  if (title) h.append(el("div", "htitle", title));
  h.append(el("div", "hbody"));
  return h;
}
const svg = (w, h, cls) => { const s = document.createElementNS(SVGNS, "svg"); s.setAttribute("viewBox", `0 0 ${w} ${h}`); s.setAttribute("class", cls || "wires"); return s; };
function line(s, x1, y1, x2, y2, cls = "w") {
  const l = document.createElementNS(SVGNS, "path");
  l.setAttribute("d", `M${x1} ${y1} L${x2} ${y2}`);
  l.setAttribute("class", cls);
  s.append(l);
  return l;
}
function poly(s, d, cls = "w") {
  const l = document.createElementNS(SVGNS, "path");
  l.setAttribute("d", d);
  l.setAttribute("class", cls);
  s.append(l);
}
function tableHead() { // kolonnerne flugter med svarrækkerne (host.css .termbody .thead)
  const h = el("div", "thead");
  h.append(el("span", null, "CONTAINER ID"), el("span", null, "IMAGE"), el("span", null, "STATUS"));
  return h;
}
const sideWith = (h) => { const d = el("div", "side"); d.append(h); return d; };
const at = (node, x, y, w, h) => { Object.assign(node.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" }); return node; };

/* ── universerne ── */
const BUILD = {
  swot(body, L) {
    const m = el("div", "matrix swot");
    const names = ["Styrker", "Svagheder", "Muligheder", "Trusler"];
    const opts = L.map((l, i) => opt("q" + i, l, names[i]));
    m.append(...opts);
    const hint = hintBox("sticky", "📝 Hint fra pensum");
    body.append(m, sideWith(hint));
    return { opts, hint };
  },

  tows(body, L) {
    const m = el("div", "matrix tows");
    m.append(el("div", "ax corner"), el("div", "ax top", "Styrker (S)"), el("div", "ax top", "Svagheder (W)"),
      el("div", "ax left", "Muligheder (O)"), el("div", "ax left r2", "Trusler (T)"));
    const POS = { SO: [2, 2], WO: [2, 3], ST: [3, 2], WT: [3, 3] };
    const opts = L.map((l, i) => {
      const o = opt("cell", l);
      const [r, c] = POS[l] || [2 + (i % 2), 2 + Math.floor(i / 2)];
      o.style.gridRow = r; o.style.gridColumn = c;
      return o;
    });
    m.append(...opts);
    const hint = hintBox("memo", "🧭 Strategi-memo");
    body.append(m, sideWith(hint));
    return { opts, hint };
  },

  bpmn(body, L) {
    const W = 1704, H = 658, s = svg(W, H);
    const pool = el("div", "pool");
    pool.append(el("div", "lane", "Julefrokost · quiz-proces"));
    const start = at(el("div", "ev start"), 96, 299, 60, 60);
    const task = at(el("div", "btask", "♪ Lyt til sangen"), 196, 259, 240, 140);
    const gw = at(el("div", "gw"), 486, 289, 80, 80);
    gw.append(el("span", null, "✕"));
    const opts = L.map((l, i) => at(opt("btask", l), 660, 22 + i * 158, 400, 130));
    const end = at(el("div", "ev end"), 1130, 299, 60, 60);
    const hint = at(hintBox("annot", "Tekstannotation"), 1250, 170, 420, 320);
    line(s, 156, 329, 196, 329); line(s, 436, 329, 486, 329);
    opts.forEach((o, i) => { const y = 22 + i * 158 + 65; poly(s, `M566 329 L610 329 L610 ${y} L660 ${y}`); poly(s, `M1060 ${y} L1100 ${y} L1100 329 L1130 329`); });
    poly(s, "M1250 200 L1210 200 L1210 8 L526 8 L526 289", "w dotted"); // association over toppen, krydser intet
    body.append(s, pool, start, task, gw, ...opts, end, hint);
    return { opts, hint };
  },

  docker(body, L, q) {
    const t = el("div", "term");
    const bar = el("div", "termbar");
    bar.append(el("i"), el("i"), el("i"), el("span", null, "nisse@julefrokost: ~/quiz"));
    const tb = el("div", "termbody");
    tb.append(el("div", "cmd", "$ docker compose up -d"),
      el("div", "log", `✔ Container sang-${q.song}           Started`),
      el("div", "cmd", "$ docker ps"),
      tableHead());
    const opts = L.map((l, i) => {
      const o = opt("row", l, "c0ffee0" + (i + 1));
      o.querySelector(".oyear").before(el("span", "img", "aarstal:"));
      o.append(el("span", "up", "Up " + (3 + i * 4) + " s"));
      return o;
    });
    tb.append(...opts);
    const hint = hintBox("comment");
    tb.append(hint);
    t.append(bar, tb);
    body.append(t);
    return { opts, hint };
  },

  bmc(body, L) {
    const c = el("div", "bmc");
    const blk = (cls, name, text) => { const b = el("div", "blk " + cls); b.append(el("div", "bkn", name)); if (text) b.append(el("div", "btext", text)); return b; };
    const opts = [
      opt("blk kp", L[0], "Nøglepartnere"), opt("blk ka", L[1], "Nøgleaktiviteter"),
      opt("blk cr", L[2], "Kunderelationer"), opt("blk cs", L[3], "Kundesegmenter"),
    ];
    const vp = blk("vp", "Værditilbud");
    vp.append(tpl("div", "vpv spin", VINYL), el("div", "btext", "Julestemning i produktion"));
    const hint = hintBox("blk rs");
    hint.prepend(el("div", "bkn", "Indtægtsstrømme · hint"));
    c.append(opts[0], opts[1], blk("kr", "Nøgleressourcer", "Spotify & gløgg"), vp, opts[2], blk("ch", "Kanaler", "Storskærm & telefoner"), opts[3],
      blk("cost", "Omkostningsstruktur", "0 kr · nisserne arbejder gratis"), hint);
    body.append(c);
    return { opts, hint };
  },

  network(body, L) {
    const s = svg(1704, 658);
    const cloud = at(hintBox("cloud", "🌐 Internet"), 0, 150, 440, 358);
    const router = at(el("div", "dev"), 520, 279, 200, 100);
    router.append(el("b", null, "Router"), el("span", null, "10.0.0.1"));
    const sw = at(el("div", "dev"), 790, 279, 200, 100);
    sw.append(el("b", null, "Switch"), el("span", null, "VLAN 24"));
    const opts = L.map((l, i) => at(opt("host", l, `10.0.24.${11 + i * 7}`), 1104, 8 + i * 164, 600, 148));
    line(s, 440, 329, 520, 329, "w cable"); line(s, 720, 329, 790, 329, "w cable");
    opts.forEach((o, i) => poly(s, `M990 329 L1050 329 L1050 ${8 + i * 164 + 74} L1104 ${8 + i * 164 + 74}`, "w cable"));
    body.append(s, cloud, router, sw, ...opts);
    return { opts, hint: cloud };
  },

  layers(body, L) {
    const st = el("div", "stack");
    const names = ["Præsentationslag", "Forretningslag", "Persistenslag", "Databaselag"];
    const opts = L.map((l, i) => opt("layer l" + i, l, names[i]));
    st.append(...opts);
    const hint = hintBox("archnote", "📐 Arkitektur-note");
    body.append(st, sideWith(hint));
    return { opts, hint };
  },

  regression(body, L, q) {
    const W = 1176, H = 658, P = { l: 90, r: 30, t: 20, b: 70 };
    const years = q.options.map(Number);
    const x0 = Math.min(...years) - 4, x1 = Math.max(...years) + 4;
    const X = (y) => P.l + ((y - x0) / (x1 - x0)) * (W - P.l - P.r);
    const Y = (v) => H - P.b - (v / 100) * (H - P.t - P.b);
    const fit = (yr) => 18 + ((yr - x0) / (x1 - x0)) * 70; // regressionslinjen
    const plot = el("div", "plot");
    const s = svg(W, H, "chart");
    for (const v of [0, 25, 50, 75, 100]) {
      line(s, P.l, Y(v), W - P.r, Y(v), "grid");
      const t = document.createElementNS(SVGNS, "text");
      t.setAttribute("x", P.l - 14); t.setAttribute("y", Y(v) + 8); t.setAttribute("class", "tick ty"); t.textContent = v;
      s.append(t);
    }
    const step = Math.max(1, Math.ceil((x1 - x0) / 7));
    for (let yr = Math.ceil(x0 / step) * step; yr <= x1; yr += step) {
      const t = document.createElementNS(SVGNS, "text");
      t.setAttribute("x", X(yr)); t.setAttribute("y", H - P.b + 36); t.setAttribute("class", "tick tx"); t.textContent = yr;
      s.append(t);
    }
    line(s, P.l, H - P.b, W - P.r, H - P.b, "axis"); line(s, P.l, P.t, P.l, H - P.b, "axis");
    for (let i = 0; i < 46; i++) { // grå datapunkter (deterministisk støj)
      const yr = x0 + ((hash("x" + i + q.id) % 1000) / 1000) * (x1 - x0);
      const v = Math.max(3, Math.min(97, fit(yr) + ((hash("y" + i + q.id) % 1000) / 1000 - 0.5) * 26));
      const c = document.createElementNS(SVGNS, "circle");
      c.setAttribute("cx", X(yr)); c.setAttribute("cy", Y(v)); c.setAttribute("r", 7); c.setAttribute("class", "pt");
      s.append(c);
    }
    line(s, X(x0), Y(fit(x0)), X(x1), Y(fit(x1)), "reg");
    plot.append(s);
    // Svar: fremhævede punkter på linjen; etiketterne står i hver sin række, så de aldrig overlapper.
    const opts = years.map((yr, i) => {
      const px = X(yr), py = Y(fit(yr)), row = 3 - i, by = 26 + row * 92;
      const dot = document.createElementNS(SVGNS, "circle");
      dot.setAttribute("cx", px); dot.setAttribute("cy", py); dot.setAttribute("r", 14); dot.setAttribute("class", "hp");
      line(s, px, by + 76, px, py - 14, "stem");
      s.append(dot);
      const o = at(opt("bubble", L[i]), Math.max(P.l + 6, Math.min(W - P.r - 230, px - 115)), by, 230, 76);
      plot.append(o);
      return o;
    });
    const hint = hintBox("r2box", "R² = 0,98");
    body.append(plot, sideWith(hint));
    return { opts, hint };
  },

  http(body, L, q) {
    const req = el("div", "req");
    req.append(el("div", "ptitle", "Request"),
      el("div", "hl method", `GET /sang/${q.song}/aarstal HTTP/1.1`),
      el("div", "hl", "Host: julefrokost.local"),
      el("div", "hl", "Accept: application/json"),
      el("div", "hl", "User-Agent: Nisse/1.0"));
    const hint = hintBox("xhint");
    req.append(hint);
    const res = el("div", "res");
    res.append(el("div", "ptitle", "Mulige responses"));
    const opts = L.map((l) => {
      const o = opt("resp", l, "200 OK");
      o.querySelector(".oyear").before(el("span", "json", '{ "år":'));
      o.querySelector(".oyear").after(el("span", "json", "}"));
      return o;
    });
    res.append(...opts);
    body.append(req, res);
    return { opts, hint };
  },

  sipoc(body, L) {
    const g = el("div", "sipoc");
    const col = (letter, name) => { const c = el("div", "col"); const h = el("div", "colh"); h.append(el("b", null, letter), el("span", null, name)); c.append(h); return c; };
    const cs = [col("S", "Leverandør"), col("I", "Input"), col("P", "Proces"), col("O", "Output"), col("C", "Kunde")];
    const opts = [0, 1, 3, 4].map((ci, i) => { const o = opt("card", L[i]); cs[ci].append(o); return o; });
    const steps = el("div", "steps");
    steps.append(el("div", null, "1. Lyt"), el("div", null, "2. Gæt"), el("div", null, "3. Svar"));
    const hint = hintBox("pcard", "Hint");
    cs[2].append(steps, hint);
    g.append(...cs);
    body.append(g);
    return { opts, hint };
  },
};

/* ── scenen ── */
export function universeQ(s, root, app) {
  const q0 = s.question;
  const U = BUILD[q0.universe] ? q0.universe : "swot";
  const sc = shell(root, `uq u-${U}`);
  const mono = MONO.has(U);

  // Header: sang · spørgsmål/afsløring · timer
  const head = el("div", "uhead");
  const kick = el("div", "ukick");
  const kt = el("div", "kt");
  kt.append(el("b", null, NAMES[U])); // sangnummeret står i topbaren og fremdriften
  kick.append(tpl("div", "kv spin", VINYL), kt);
  const mid = el("div", "umid");
  const qtext = el("div", "qtext", q0.text || "Hvilket år udkom sangen?");
  const status = el("div", "ustatus");
  mid.append(qtext, status);
  const timer = el("div", "utimer" + (mono ? " mono" : ""));
  const ring = tpl("div", "ring", `<svg viewBox="0 0 100 100"><circle class="tbg" cx="50" cy="50" r="44"/><circle class="tfg" cx="50" cy="50" r="44"/></svg>`);
  const tnum = el("div", "tnum");
  if (mono) timer.append(tnum); else { ring.append(tnum); timer.append(ring); }
  // Fart betyder meget: vis hvad et rigtigt svar er værd lige nu (tikker ned med timeren).
  const PTS = s.round?.points ?? 400, BONUS = s.round?.speedBonus ?? 600;
  const val = el("div", "uval");
  const right = el("div", "uright");
  right.append(val, timer);
  head.append(kick, mid, right);

  const body = el("div", "ubody");
  const L = q0.optionLabels?.length === 4 ? q0.optionLabels : ["A", "B", "C", "D"];
  root.append(head, body);
  const { opts, hint } = BUILD[U](body, L, q0);
  q0.options.forEach((y, i) => { if (opts[i]) opts[i].querySelector(".oyear").textContent = y; });
  const hbody = hint.querySelector(".hbody");
  let hbase = 0; // hintets standard-skriftstørrelse; lange hints skrumpes så de passer i feltet
  const fitHint = () => {
    if (!hint.classList.contains("open")) return;
    hbase = hbase || parseFloat(getComputedStyle(hbody).fontSize) || 30;
    fitText(hbody, hbase, 20);
  };
  document.fonts?.ready.then(fitHint); // mål igen når fontene er indlæst (reservefonten er smallere)
  const hpre = U === "docker" ? "# hint: " : U === "http" ? "X-Hint: " : "";

  const fg = ring.querySelector(".tfg"), C = 2 * Math.PI * 44;
  if (fg) fg.style.strokeDasharray = C;
  let q = q0, deadline = 0, hintDeadline = 0, hadHint = !!q0.hint, revealed = false;

  function setHint(animate) {
    hint.classList.remove("locked");
    hint.classList.add("open");
    hbody.textContent = hpre + q.hint.text;
    fitHint();
    if (animate) {
      app.sfx.play("ding");
      sc.anim(() => gsap.timeline()
        .fromTo(hint, { scale: 0.85, rotation: -3 }, { scale: 1, rotation: 0, duration: 0.7, ease: "elastic.out(1,0.45)" })
        .from(hbody, { clipPath: "inset(0 100% 0 0)", duration: 0.9, ease: "power1.inOut" }, 0.1));
    }
  }

  function reveal() {
    revealed = true;
    const r = q.reveal;
    root.classList.add("revealed");
    opts.forEach((o, i) => { o.classList.toggle("ok", i === r.correctIndex); o.classList.toggle("dim", i !== r.correctIndex); });
    for (const res of r.results || []) {
      const t = s.teams.find((x) => x.id === res.teamId);
      const o = opts[res.value];
      if (!t || !o) continue;
      const d = teamColor(el("i", "tdot"), t.color);
      d.title = t.name;
      o.querySelector(".odots").append(d);
    }
    qtext.textContent = `${r.artist ?? ""} – ${r.title ?? ""}`;
    qtext.classList.add("banner");
    fitText(qtext, 56, 28);
    // Point står i holdbadges; her kun hvem der var hurtigst
    const fast = (r.results || []).filter((x) => x.correct).sort((a, b) => (b.msLeft ?? 0) - (a.msLeft ?? 0))[0];
    const ft = fast && s.teams.find((t) => t.id === fast.teamId);
    status.textContent = ft ? `⚡ Hurtigst: ${ft.name}` : fast ? "" : "Ingen ramte plet";
    val.textContent = "";
    timer.classList.add("year");
    tnum.textContent = String(r.year ?? q.options[r.correctIndex] ?? "");
    app.sfx.play("chime");
    sc.anim(() => {
      const ok = opts[r.correctIndex];
      if (ok) gsap.fromTo(ok, { scale: 1 }, { scale: 1.04, duration: 0.35, yoyo: true, repeat: 1, ease: "power2.out" });
      gsap.from(qtext, { y: 30, opacity: 0, duration: 0.6, ease: "back.out(1.6)" });
      const dots = root.querySelectorAll(".tdot"); // tom hvis ingen hold svarede
      if (dots.length) gsap.from(dots, { scale: 0, duration: 0.4, stagger: 0.06, ease: "back.out(2)" });
    });
  }

  function update(s2) {
    q = s2.question;
    s = s2;
    const now = performance.now();
    deadline = now + (q.remainingMs ?? q.durationMs ?? 0);
    hintDeadline = q.hintInMs != null ? now + q.hintInMs : 0;
    root.dataset.st = q.status;
    if (q.hint && !hint.classList.contains("open")) setHint(!hadHint);
    hadHint = hadHint || !!q.hint;
    if (!q.hint) { hint.classList.add("locked"); hint.classList.remove("open"); }
    if (q.status === "revealed" && q.reveal) { if (!revealed) reveal(); return; }
    status.textContent = q.status === "open" && q.paused ? "⏸ Pause" : q.status === "closed" ? "🔒 Lukket" : ""; // holdbadges viser hvem der har svaret
  }

  function tick() {
    if (revealed) return;
    const st = q.status, dur = q.durationMs || 1;
    const left = st === "open" ? (q.paused ? q.remainingMs : Math.max(0, deadline - performance.now())) : 0;
    const sec = Math.ceil(left / 1000);
    if (mono) {
      const n = Math.round((left / dur) * 10);
      const txt = `[${"█".repeat(n)}${"░".repeat(10 - n)}] ${sec}s`;
      if (tnum.textContent !== txt) tnum.textContent = txt;
    } else {
      fg.style.strokeDashoffset = C * (1 - left / dur);
      if (tnum.textContent !== String(sec)) tnum.textContent = String(sec);
    }
    timer.classList.toggle("hurry", st === "open" && sec <= 5 && !q.paused);
    const v = st === "closed" ? "" : `Værdi nu +${PTS + Math.round(BONUS * left / dur)}`;
    if (val.textContent !== v) val.textContent = v;
    if (!q.hint) {
      // Hintet vises normalt fra start (hintAfterSeconds 0). Kun hvis quiz.json sætter en forsinkelse, tælles der ned.
      const ms = st === "open" && q.hintInMs != null ? (q.paused ? q.hintInMs : Math.max(0, hintDeadline - performance.now())) : null;
      const txt = ms != null ? `🔒 Hint om ${Math.ceil(ms / 1000)} s` : "🔒 Intet hint denne gang";
      const out = mono ? (U === "docker" ? "# " : U === "http" ? "X-Hint: " : "") + txt : txt;
      if (hbody.textContent !== out) hbody.textContent = out;
    }
  }

  update(s);
  tick();
  // Intro: artefaktet bygges op (afbrydes straks ved ny scene via gsap.context)
  sc.anim(() => {
    gsap.from(head.children, { y: -40, opacity: 0, duration: 0.5, stagger: 0.08, ease: "power2.out" });
    // Svarfelterne animeres for sig (to from-tweens på samme element ville efterlade det usynligt).
    gsap.from([...body.children].filter((c) => !opts.includes(c)), { scale: 0.92, opacity: 0, duration: 0.55, stagger: 0.07, delay: 0.15, ease: "back.out(1.5)" });
    gsap.from(opts, { y: 40, opacity: 0, duration: 0.5, stagger: 0.09, delay: 0.45, ease: "back.out(1.6)" });
  });
  // Tilbage fra "afsløret" (←): byg scenen forfra i stedet for at rulle afsløringen tilbage.
  const stale = (s2) => revealed && s2.question?.status !== "revealed";
  return { update, tick, stale, destroy: sc.destroy };
}
