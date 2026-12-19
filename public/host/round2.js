// Gilli-runden (theme "gilli", nu runde 3): "Gangster-jul". Scene-factories (s, root, app) → { update(s, prev), tick(), stale(s), destroy() }.
// Scenerne fylder den scene-boks, host.css giver (#scene, 1704×784). Holdbadges ligger i værtens egen zone.
// Fotos kun fra /host/private (værtsporten); ingen covers, logoer, sangtekster, våben eller stoffer. Holdnavne kun via textContent.
import { el, tpl, shell as baseShell } from "./util.js";

const gsap = window.gsap;

// Fælles scene-skal (util.js) + en centreret wrapper til runde 2-layoutet.
function shell(root, cls) {
  const sc = baseShell(root, "r2 " + cls);
  const wrap = el("div", "r2-wrap");
  root.append(wrap);
  return { ...sc, wrap };
}
// Kort form i smalle celler (sidste kolonne klippes af scenekanten).
const guessText = (res, narrow) => (!res || typeof res.value !== "number" ? "intet svar" : res.diff === 0 ? `${res.value} · præcis` : `${res.value} · ${res.diff} år${narrow ? "" : " fra"}`);
const sleepText = (res, narrow) => (narrow ? "💤 → " : "💤 Sov → ") + res.value;
const activeTeams = (s) => s.teams.filter((t) => t.memberIds?.length);
const teamById = (s, id) => s.teams.find((t) => t.id === id);
const short = (name, max) => (name.length > max ? name.slice(0, max - 1) + "…" : name);
const fmt = (v) => Math.round(v).toLocaleString("da-DK");

/* ───────── egne SVG-skabeloner (konstante) ───────── */
const SLEIGH = `<svg viewBox="0 0 520 230" class="sleigh" aria-hidden="true">
  <path class="bounce-front" d="M40 120 C 40 60, 120 40, 170 70 L 430 70 C 470 70, 490 100, 480 140 L 470 160 L 60 160 C 45 160, 38 140, 40 120 Z" fill="#b3122e" stroke="#ffd34d" stroke-width="8"/>
  <path d="M90 100 L 440 100" stroke="#ffd34d" stroke-width="5" stroke-dasharray="14 10"/>
  <rect x="300" y="20" width="110" height="60" rx="12" fill="#1c1c1c" stroke="#ffd34d" stroke-width="5"/>
  <path d="M320 20 L 330 0 M 390 20 L 380 0" stroke="#ffd34d" stroke-width="5"/>
  <path d="M310 48 h90" stroke="#e63946" stroke-width="8"/>
  <path d="M20 182 C 60 200, 470 200, 505 175" fill="none" stroke="#ffd34d" stroke-width="9" stroke-linecap="round"/>
  <g class="rim"><circle cx="130" cy="178" r="38" fill="#111" stroke="#ffd34d" stroke-width="8"/><g stroke="#ffd34d" stroke-width="4"><path d="M130 144 V212 M96 178 H164 M106 154 L154 202 M154 154 L106 202"/></g><circle cx="130" cy="178" r="9" fill="#ffd34d"/></g>
  <g class="rim"><circle cx="400" cy="178" r="38" fill="#111" stroke="#ffd34d" stroke-width="8"/><g stroke="#ffd34d" stroke-width="4"><path d="M400 144 V212 M366 178 H434 M376 154 L424 202 M424 154 L376 202"/></g><circle cx="400" cy="178" r="9" fill="#ffd34d"/></g>
</svg>`;

const VINYL = `<svg viewBox="0 0 200 200" class="r2-vinyl" aria-hidden="true">
  <circle cx="100" cy="100" r="98" fill="#0b0b0c"/>
  <g fill="none" stroke="#232326" stroke-width="1.5"><circle cx="100" cy="100" r="88"/><circle cx="100" cy="100" r="78"/><circle cx="100" cy="100" r="68"/><circle cx="100" cy="100" r="58"/><circle cx="100" cy="100" r="48"/></g>
  <path d="M40 40 A 85 85 0 0 1 100 15" stroke="rgba(255,211,77,.35)" stroke-width="6" fill="none" stroke-linecap="round"/>
  <circle cx="100" cy="100" r="34" fill="#ffd34d"/><circle cx="100" cy="100" r="26" fill="#b3122e"/>
  <text x="100" y="106" text-anchor="middle" font-size="16" font-family="Permanent Marker" fill="#ffd34d">G-JUL</text>
  <circle cx="100" cy="100" r="4" fill="#000"/></svg>`;

// Gangster-nisse: nissehue, solbriller, guldkæde. Kroppen farves med holdfarven (--c).
const GNISSE = `<svg viewBox="0 0 60 70" class="gnisse" aria-hidden="true">
  <path d="M12 26 C 16 6, 40 0, 52 14 C 44 14, 38 18, 36 26 Z" fill="#e63946"/><circle cx="52" cy="14" r="5" fill="#fff"/>
  <rect x="8" y="24" width="38" height="8" rx="4" fill="#fff"/>
  <circle cx="27" cy="40" r="12" fill="#f6c9a8"/>
  <rect x="15" y="35" width="24" height="7" rx="3" fill="#111"/>
  <path d="M10 70 C 10 54, 44 54, 44 70 Z" class="body"/>
  <path d="M17 56 Q 27 66 37 56" fill="none" stroke="#ffd34d" stroke-width="3"/></svg>`;


// Revne hen over tidslinjen (konstant skabelon).
const CRACK = `<svg viewBox="0 0 1680 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70 L120 52 L190 84 L300 40 L380 78 L470 30 L560 88 L640 46 L760 92 L840 38 L930 80 L1040 34 L1110 86 L1230 44 L1310 90 L1420 36 L1500 80 L1600 48 L1680 66" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="bevel"/><path d="M0 70 L120 52 L190 84 L300 40 L380 78 L470 30 L560 88 L640 46 L760 92 L840 38 L930 80 L1040 34 L1110 86 L1230 44 L1310 90 L1420 36 L1500 80 L1600 48 L1680 66" fill="none" stroke="#ff2e88" stroke-width="2" transform="translate(0 4)"/></svg>`;

// Afsløringens varighed: akt 1 ~2,3 s; med sovende hold kommer akt 2 fra 2,6 s og er færdig ~4,3 s.
const ACT2_AT = 2600;
export function revealDuration(s) {
  return (s?.question?.reveal?.results || []).some((x) => x.auto) ? 4400 : 2400;
}

/* ───────── baggrund ───────── */
export function gangsterBackdrop(host) {
  const bg = el("div", "r2-bg");
  const glitter = el("div", "r2-glitter");
  for (let i = 0; i < 46; i++) {
    const g = el("i");
    g.style.left = ((i * 37) % 100) + "%";
    g.style.animationDelay = -((i * 7) % 13) + "s";
    g.style.animationDuration = 9 + (i % 6) + "s";
    glitter.append(g);
  }
  bg.append(glitter);
  host.append(bg);
  return { destroy: () => bg.remove() };
}

/* ───────── pointregler fra quiz.json ───────── */
function rules(r = {}) {
  const sc = r.scoring || [];
  const away = (d) => (d === 0 ? "Rigtigt år" : `${d} år fra`);
  const parts = sc.map((x, i) => {
    const lo = i ? sc[i - 1].maxDiff + 1 : 0;
    return (lo === x.maxDiff ? away(x.maxDiff) : `${lo}–${x.maxDiff} år fra`) + ": " + fmt(x.points);
  });
  const lines = ["Tast årstallet på telefonen. Jo tættere, jo flere point."];
  if (parts.length) lines.push(parts.join(" · "));
  const bonus = r.speedBonus ? `Svarer I hurtigt og højst ${r.bonusMaxDiff ?? 0} år fra, får I op til +${fmt(r.speedBonus)} ekstra` : "";
  const secs = r.seconds ? `${r.seconds} sekunder pr. sang` : "";
  if (bonus || secs) lines.push([bonus, secs].filter(Boolean).join(" · "));
  return lines;
}

/* ───────── INTRO: hemmelig runde → stor afsløring (ca. 9 s, afbrydelig) ─────────
   Akt 1 (0–2,6 s): KLASSIFICERET-dossier "RUNDE n: ???" + trommehvirvel, kodelåsen drejer.
   Akt 2 (2,6–5,2 s): bækken → dossieret sprænges, fotoet i guldramme afsløres midt på og glider til venstre,
                     neon "GANGSTER-JUL" flimrer tændt.
   Akt 3 (5,2–7,6 s): "GILLI-RUNDEN" sprayes på, lowrider-kanen hopper ind.
   Akt 4 (7,6–8,3 s): reglerne fra s.round. */
const LOCK = `<svg viewBox="0 0 120 120" class="lock" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="#1b1b1b" stroke="#ffd34d" stroke-width="6"/>
  <g class="dial"><circle cx="60" cy="60" r="40" fill="#2a2a2a" stroke="#888" stroke-width="3"/>
  <g stroke="#ffd34d" stroke-width="3">${Array.from({ length: 12 }, (_, i) => `<line x1="60" y1="24" x2="60" y2="32" transform="rotate(${i * 30} 60 60)"/>`).join("")}</g>
  <path d="M60 30 L66 52 L54 52 Z" fill="#e63946"/></g><circle cx="60" cy="60" r="8" fill="#ffd34d"/></svg>`;

const SANTA_HAT = `<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M10 74 C 22 26, 70 0, 108 22 C 92 26, 78 40, 74 74 Z" fill="#e63946"/>
  <path d="M10 74 C 22 26, 70 0, 108 22" fill="none" stroke="#a4161a" stroke-width="4"/><rect x="2" y="66" width="80" height="20" rx="10" fill="#f8f9fa"/><circle cx="108" cy="23" r="12" fill="#f8f9fa"/></svg>`;

// Fotos (kun på værtsporten, gitignored mappe) oprettes først her, så de aldrig ligger i DOM'en før runden afsløres.
// Mangler billedet (404), fjernes `gone` (rammen eller hele blokken), og alt andet virker uden foto.
function photo(cls, src, gone) {
  const f = el("div", cls);
  const img = document.createElement("img");
  img.alt = "Gilli";
  img.decoding = "async";
  img.addEventListener("error", () => (gone || f).remove());
  img.src = src;
  f.append(img);
  return f;
}
const BIG = "/host/private/gilli.jpg", CURATOR = "/host/private/gilli2.jpg";

export function intro2(s, root, app) {
  const sc = shell(root, "r2-intro");
  const r = s.round || {};
  // Det endelige billede (skjult indtil akt 2/3/4)
  const neon = el("div", "neon", "GANGSTER-JUL");
  const title = el("h1", "g-title", r.title || "GILLI-RUNDEN");
  const sub = el("div", "g-sub", r.subtitle || "Dansk Kulturarv i rapform");
  const sleigh = tpl("div", "sleigh-wrap", SLEIGH);
  const plate = el("div", "g-rules");
  for (const l of rules(r)) plate.append(el("div", null, l));
  const leftCol = el("div", "g-left"), rightCol = el("div", "g-right");
  const frame = photo("g-photo", BIG, leftCol);
  const crop = el("div", "crop");
  crop.append(frame.firstChild);
  frame.append(crop);
  const hat = tpl("div", "g-hat", SANTA_HAT);
  frame.append(hat);
  const sign = el("div", "g-plate");
  sign.append(el("b", null, "Ugens værk: Gilli"));
  leftCol.append(frame, sign);
  rightCol.append(neon, title, sub, sleigh, plate);
  sc.wrap.append(leftCol, rightCol);
  // Dossieret (akt 1) ligger ovenpå og fjernes når det sprænges
  const dossier = el("div", "dossier");
  const tab = el("div", "d-tab", `SAG Nº ${r.index ?? "?"}`);
  const dk = el("div", "d-kicker", r.index ? `RUNDE ${r.index}` : "NÆSTE RUNDE");
  const dq = el("div", "d-q", "???");
  const stamp = el("div", "d-stamp", "KLASSIFICERET");
  const lock = tpl("div", "d-lock", LOCK);
  const dnote = el("div", "d-note", "Kun for kaptajner med julesweater");
  const left = el("div", "d-left"), right = el("div", "d-right");
  left.append(dk, dq, dnote);
  right.append(lock, stamp);
  dossier.append(tab, left, right);
  const flash = el("div", "r2-flash");
  sc.wrap.append(dossier, flash);

  app?.sfx?.play?.("drumroll", 2.6);
  sc.anim(() => {
    gsap.set([neon, title, sub, sleigh, plate, leftCol], { autoAlpha: 0 });
    const toCenter = () => (leftCol.isConnected ? root.clientWidth / 2 - (leftCol.offsetLeft + leftCol.offsetWidth / 2) : 0);
    const tl = gsap.timeline();
    // Akt 1
    tl.from(dossier, { y: 300, rotation: -6, autoAlpha: 0, duration: 0.6, ease: "back.out(1.4)" })
      .from(stamp, { scale: 3, autoAlpha: 0, duration: 0.25, ease: "power4.in" }, 0.7)
      .to(dossier, { x: 6, duration: 0.05, repeat: 3, yoyo: true }, 0.95)
      .to(lock.querySelector(".dial"), { rotation: 540, svgOrigin: "60 60", duration: 1.4, ease: "power2.inOut" }, 1.0)
      .to(dq, { scale: 1.15, duration: 0.12, repeat: 7, yoyo: true, ease: "sine.inOut" }, 1.2)
      .to(dossier, { x: () => gsap.utils.random(-10, 10), y: () => gsap.utils.random(-6, 6), duration: 0.04, repeat: 7, yoyo: true }, 2.2)
      // Akt 2: bækken → sprængning
      .to(flash, { opacity: 1, duration: 0.06 }, 2.6)
      .to(dossier, { scale: 1.8, rotation: 8, autoAlpha: 0, filter: "blur(8px)", duration: 0.45, ease: "power3.out", onComplete: () => dossier.remove() }, 2.6)
      .to(flash, { opacity: 0, duration: 0.5 }, 2.7)
      // Akt 2: fotoet i guldramme afsløres alene midt på scenen, nissehuen dumper ned, så glider det til venstre
      .fromTo(leftCol, { autoAlpha: 0, x: toCenter, scale: 0.3, rotation: -10 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.6, ease: "back.out(1.6)" }, 2.65)
      .from(hat, { y: -260, rotation: 60, autoAlpha: 0, duration: 0.6, ease: "bounce.out" }, 3.1)
      .to(leftCol, { x: 0, duration: 0.6, ease: "power3.inOut" }, 3.8)
      .set(neon, { autoAlpha: 1 }, 4.6)
      .fromTo(neon, { opacity: 0 }, { opacity: 1, duration: 0.07, repeat: 7, yoyo: true, ease: "none" }, 4.6)
      .set(neon, { opacity: 1 })
      // Akt 3
      .set(title, { autoAlpha: 1 }, 5.2)
      .from(title, { clipPath: "inset(0 100% 0 0)", duration: 0.9, ease: "power2.out" }, 5.2)
      .fromTo(sub, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 6.0)
      .fromTo(sleigh, { x: 260, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.8, ease: "power3.out" }, 6.2)
      .to(sleigh.querySelector(".bounce-front"), { y: -14, duration: 0.16, yoyo: true, repeat: 5, ease: "power1.inOut" }, 7.0)
      // Akt 4
      .fromTo(plate, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 7.6);
    gsap.to(sleigh.querySelectorAll(".rim"), { rotation: 720, transformOrigin: "50% 50%", duration: 1.0, delay: 6.2, ease: "power3.out" });
  });
  sc.later(2650, () => { app?.sfx?.play?.("whoosh"); app?.burst?.(); });
  sc.later(5200, () => app?.sfx?.play?.("fanfare"));
  sc.later(7000, () => app?.sfx?.play?.("bells"));
  return { update() {}, tick() {}, destroy: sc.destroy };
}

/* ───────── ÅR-SPØRGSMÅL ───────── */
export function yearQ(s, root, app) {
  const sc = shell(root, "r2-q");
  const q0 = s.question;
  const main = el("div", "q-main");
  const deck = el("div", "deck");
  const disc = tpl("div", "disc", VINYL);
  const eq = el("div", "r2-eq");
  for (let i = 0; i < 12; i++) eq.append(el("span"));
  deck.append(disc, eq);
  const mid = el("div", "q-mid");
  const ask = el("div", "g-ask", "HVILKET ÅR?");
  const status = el("div", "q-status");
  mid.append(ask, status);
  const timer = tpl("div", "r2-timer", `<svg viewBox="0 0 200 200"><circle class="tbg" cx="100" cy="100" r="86"/><circle class="tfg" cx="100" cy="100" r="86"/></svg>`);
  const num = el("div", "tnum");
  timer.append(num);
  const side = el("div", "q-side");
  side.append(photo("curator", CURATOR), timer);
  main.append(deck, mid, side);
  sc.wrap.append(main);
  sc.anim(() => {
    gsap.from(disc, { scale: 0.5, opacity: 0, duration: 0.7, ease: "back.out(1.6)" });
    gsap.from(ask, { clipPath: "inset(0 100% 0 0)", duration: 0.8, delay: 0.2 });
  });

  const fg = timer.querySelector(".tfg"), C = 2 * Math.PI * 86;
  fg.style.strokeDasharray = C;
  let st = q0.status, paused = false, duration = q0.durationMs || 1, remaining = duration, deadline = 0, revealed = false;
  function tick() { // kaldes hver frame af værtens animationsløkke
    if (revealed) return;
    const left = st === "open" && !paused ? Math.max(0, deadline - performance.now()) : st === "open" ? remaining : st === "shown" ? duration : 0;
    fg.style.strokeDashoffset = C * (1 - left / duration);
    const txt = String(Math.ceil(left / 1000));
    if (num.textContent !== txt) num.textContent = txt;
    timer.classList.toggle("hurry", st === "open" && left <= 5000 && !paused);
  }

  function reveal(s) {
    revealed = true;
    const r = s.question.reveal;
    const minY = s.round?.minYear ?? s.question.minYear ?? 2010, maxY = s.round?.maxYear ?? s.question.maxYear ?? 2026;
    const out = el("div", "r2-reveal");
    const plaque = el("div", "plaque");
    plaque.append(el("div", "p-year", String(r.year)), el("div", "p-song", `${r.artist || ""} – »${r.title || ""}«`));
    // Tidslinje: nisser stables lodret pr. år; årstal-pille øverst over stablerne, ticks under aksen.
    // Aksen går fra x=160 til 1520 i en 1680 bred tidslinje; overløbskolonner ved 70 og 1610.
    const LO = 66, HI = 1614, X = (y) => 160 + ((y - minY) / Math.max(1, maxY - minY)) * 1360;
    const tl = el("div", "tline");
    const axis = el("div", "axis");
    tl.append(axis);
    const every = maxY - minY <= 20 ? 2 : 5;
    for (let y = minY; y <= maxY; y++) {
      const major = y === minY || y === maxY || ((y - minY) % every === 0 && maxY - y >= every);
      const tk = el("div", "tk" + (major ? " major" : ""));
      tk.style.left = X(y) + "px";
      if (major) tk.append(el("span", null, String(y)));
      tl.append(tk);
    }
    const truth = el("div", "truth");
    truth.style.left = X(r.year) + "px";
    truth.append(el("i", "star"));
    tl.append(truth);
    // Gæt stables lodret pr. år. Gæt uden for aksen lander i en overløbskolonne i hver ende med "← 1999"/"2087 →".
    const stack = {}, over = { lo: [], hi: [] }, pills = {};
    const sleepy = new Set();
    function place(list) {
      const added = [];
      for (const res of list) {
        const t = teamById(s, res.teamId);
        if (!t || typeof res.value !== "number") continue;
        const side = res.value < minY ? "lo" : res.value > maxY ? "hi" : null;
        const key = side || res.value;
        const k = (stack[key] = (stack[key] || 0) + 1) - 1;
        if (side) over[side].push(res.value);
        if (res.auto) sleepy.add(res.value);
        const n = tpl("div", "tn" + (res.auto ? " sleep" : ""), GNISSE);
        n.style.setProperty("--c", t.color);
        n.style.left = (side === "lo" ? LO : side === "hi" ? HI : X(res.value)) + "px";
        n.style.bottom = 70 + k * 62 + "px";
        tl.append(n);
        added.push(n);
      }
      for (const side of ["lo", "hi"]) {
        const v = [...new Set(over[side])].sort((a, b) => (side === "lo" ? b - a : a - b));
        if (!v.length) continue;
        pills[side]?.remove();
        const max = stack[side] >= 4 ? 1 : 2; // pillen skal kunne være over stablen
        const pill = (pills[side] = el("div", "over"));
        for (const y of v.slice(0, max)) pill.append(el("div", null, side === "lo" ? (sleepy.has(y) ? "←💤" : "← ") + y : y + (sleepy.has(y) ? "💤→" : " →")));
        if (v.length > max) pill.append(el("div", null, "…"));
        pill.style.left = (side === "lo" ? LO : HI) + "px";
        pill.style.bottom = 70 + stack[side] * 62 + 8 + "px";
        tl.append(pill);
        added.push(pill);
      }
      return added;
    }
    const all = r.results || [];
    const awake = all.filter((x) => !x.auto), asleep = all.filter((x) => x.auto);
    const nisser = place(awake);
    const names = (ids) => short(ids.map((id) => teamById(s, id)?.name).filter(Boolean).join(", ") || "–", 40);
    const awards = el("div", "awards");
    awards.append(el("span", null, "🎯 Tættest på: " + names(r.closest || [])), el("span", null, "⚡ Hurtigst: " + (r.fastest != null ? names([r.fastest]) : "–")));
    // Gætte-række: én celle pr. hold lige over holdets badge i værtens badge-zone (samme kolonner som host.css:
    // 1824 px bred række fra scenens venstre kant, 16 px mellemrum). Navn og point står i badgen, så her kun gættet.
    const row = el("div", "guesses");
    const sleepCells = [];
    const act = activeTeams(s), bw = (1824 - 16 * (act.length - 1)) / Math.max(1, act.length);
    act.forEach((t, i) => {
      const res = all.find((x) => x.teamId === t.id);
      const left = i * (bw + 16), w = Math.min(bw, 1704 - left), narrow = w < 270;
      const c = el("div", "guess", res?.auto ? "…" : guessText(res, narrow));
      c.style.setProperty("--c", t.color);
      c.style.left = left + "px";
      c.style.width = w + "px";
      if (res?.auto) sleepCells.push({ c, res, narrow });
      row.append(c);
    });
    out.append(plaque, tl, awards, row);
    main.remove();
    sc.wrap.append(out);
    // Akt 1: de hold der faktisk svarede (på plads efter ca. 2,3 s).
    sc.anim(() => {
      const a1 = gsap.timeline()
        .from(plaque, { y: -60, opacity: 0, duration: 0.4, ease: "back.out(1.5)" })
        .from(tl, { opacity: 0, y: 30, duration: 0.3 }, "-=0.1");
      if (nisser.length) a1.from(nisser, { y: -420, opacity: 0, stagger: 0.1, duration: 0.55, ease: "bounce.out" }); // tom hvis alle hold sov
      a1.from(truth, { scaleY: 0, transformOrigin: "50% 100%", duration: 0.3, ease: "back.out(2)" }, "-=0.2")
        .from([awards, ...row.children], { y: 40, opacity: 0, stagger: 0.04, duration: 0.3 }, "-=0.1");
    });
    if (!asleep.length) return;
    // Akt 2 (fra 2,6 s): grafen går i stykker, og de sovende hold dukker op med deres absurde autosvar.
    sc.later(ACT2_AT, () => {
      const crack = tpl("div", "crack", CRACK);
      tl.append(crack);
      tl.classList.add("broken");
      const labels = [...tl.querySelectorAll(".tk span")];
      const tlm = gsap.timeline();
      tlm.to(tl, { x: () => gsap.utils.random(-18, 18), y: () => gsap.utils.random(-8, 8), duration: 0.04, repeat: 9, yoyo: true, ease: "none" })
        .set(tl, { x: 0, y: 0 })
        .from(crack, { scaleX: 0, transformOrigin: "0% 50%", duration: 0.25, ease: "power4.in" }, 0.1)
        .to(axis, { scaleX: 1.12, duration: 0.18, ease: "power2.in" }, 0.2)
        .to(axis, { scaleX: 1, rotation: -1.5, duration: 0.3, ease: "back.out(3)" })
        .to(labels, { y: () => gsap.utils.random(60, 140), rotation: () => gsap.utils.random(-50, 50), opacity: 0, duration: 0.7, stagger: 0.03, ease: "power2.in" }, 0.35);
      const naps = place(asleep);
      tlm.from(naps, { y: -520, opacity: 0, stagger: 0.14, duration: 0.6, ease: "bounce.out" }, 0.75);
      for (const { c, res, narrow } of sleepCells) {
        c.textContent = sleepText(res, narrow);
        c.classList.add("sleep");
      }
      tlm.from(sleepCells.map((x) => x.c), { scale: 1.12, duration: 0.35, stagger: 0.06, ease: "back.out(3)" }, 0.95);
      const cur = el("div", "cur-react");
      const face = photo("curator small", CURATOR, cur);
      cur.append(face, el("div", "cur-say", "Kuratoren er skuffet"));
      out.append(cur);
      tlm.from(cur, { x: 300, autoAlpha: 0, duration: 0.4, ease: "back.out(1.6)" }, 0.9)
        .to(face, { rotation: 12, duration: 0.12, repeat: 5, yoyo: true, ease: "sine.inOut" }, 1.3)
        .set(face, { rotation: 0 });
    });
  }

  function update(s) {
    const q = s.question;
    if (!q) return;
    st = q.status; paused = !!q.paused; duration = q.durationMs || 1;
    remaining = q.remainingMs ?? duration;
    deadline = performance.now() + remaining;
    root.dataset.st = st;
    status.textContent = st === "open" && paused ? "⏸ Pause" : ""; // holdbadges viser hvem der har svaret
    main.classList.toggle("spinning", st === "shown" || st === "open");
    if (st === "revealed" && q.reveal && !revealed) reveal(s);
  }
  update(s);
  tick();
  return {
    update, tick,
    stale: (s) => revealed && s.question?.status !== "revealed",
    destroy: sc.destroy,
  };
}
