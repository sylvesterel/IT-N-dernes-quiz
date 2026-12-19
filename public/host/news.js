// Branco-runden (CONTRACT §10.6/v7f): BRANCO HAR HACKET QUIZZEN. Fun facts er "lækkede filer" i hans terminal;
// svarene "dekrypteres" ét ad gangen (optionsInMs/presentMs), "bounty" falder efter x^speedCurve, afsløring = ACCESS GRANTED.
// Minimalt: ingen instruktions-/statustekster i læse-/præsentationsfasen — spørgsmålet står der bare.
import { el, tpl, shell, stage, teamColor, fitText } from "./util.js";

const gsap = window.gsap;
const PROMPT = "branco@julefrokost-prod:~#";
const GLY = "01#$%&@!?<>/|=+*░▒▓";

const splitName = (name) => {
  const m = String(name || "BABA BUSINESS").match(/^(.*?BUSINESS)\s*(.*)$/i);
  return m ? [m[1], m[2]] : [String(name), ""];
};

let NOISE = null; // støjtekstur til glitch/"sne"
function noise() {
  if (NOISE) return NOISE;
  const c = document.createElement("canvas");
  c.width = c.height = 180;
  const x = c.getContext("2d"), img = x.createImageData(180, 180);
  for (let i = 0; i < img.data.length; i += 4) { const v = (Math.random() * 255) | 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0);
  return (NOISE = c.toDataURL());
}

// Payload-titel (fx "BABA BUSINESS" + stempel "3 (DELUXE)")
function logo(name, big) {
  const [base, suf] = splitName(name);
  const L = el("div", "bblogo" + (big ? " big" : ""));
  const box = el("div", "bbbox", ">_");
  const nm = el("div", "bbname", base);
  L.append(box, nm);
  const stamp = suf ? el("div", "bbstamp", suf) : null;
  if (stamp) L.append(stamp);
  return { L, box, nm, stamp };
}

// Tekst der "dekrypteres": tilfældige tegn låses op fra venstre (samme længde → samme layout)
function decrypt(sc, node, text, dur = 0.7) {
  const o = { p: 0 };
  sc.anim(() => gsap.to(o, {
    p: 1, duration: dur, ease: "none",
    onUpdate() { const k = Math.floor(text.length * o.p); node.textContent = text.slice(0, k) + Array.from(text.slice(k), (c) => (c === " " ? " " : GLY[(Math.random() * GLY.length) | 0])).join(""); },
    onComplete() { node.textContent = text; },
  }));
}

// Diskret matrix-regn i baggrunden (tegnes fra scenens tick)
function matrix(root) {
  const cv = el("canvas", "mrain");
  cv.width = 1704; cv.height = 784;
  root.append(cv);
  const g = cv.getContext("2d"), cols = Array.from({ length: 71 }, () => Math.random() * -40);
  let last = 0;
  return (t) => {
    if (t - last < 70) return;
    last = t;
    g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 0, 1704, 784);
    g.fillStyle = "#1aff66"; g.font = "20px JetBrains Mono, monospace";
    cols.forEach((y, i) => { g.fillText(GLY[(Math.random() * GLY.length) | 0], i * 24, y * 24); cols[i] = y * 24 > 784 && Math.random() > 0.95 ? 0 : y + 1; });
  };
}

export function newsQ(s, root, app) {
  const q0 = s.question;
  const seg = q0.segment || { name: "BABA BUSINESS", index: 1, count: 1, first: false };
  const deluxe = /deluxe/i.test(seg.name);
  const sc = shell(root, "hackq" + (deluxe ? " deluxe" : ""));
  const PTS = s.round?.points ?? 300, BONUS = s.round?.speedBonus ?? 700;
  const LBL = q0.optionLabels?.length === 4 ? q0.optionLabels : ["A", "B", "C", "D"];
  const rain = matrix(root);

  // ── statuslinje: bounty + kurve + ASCII-timer ("⚠ SYSTEM OVERTAGET" står i topbaren)
  const bar = el("div", "hqbar");
  const curve = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  curve.setAttribute("viewBox", "0 0 140 56");
  curve.setAttribute("class", "ucurve");
  const pts = Array.from({ length: 29 }, (_, i) => { const t = i / 28; return `${(4 + t * 132).toFixed(1)},${(52 - (1 - t) ** (q0.speedCurve || 1) * 46).toFixed(1)}`; }).join(" ");
  curve.innerHTML = `<polyline points="${pts}" class="cl"/><circle r="6" class="cd" cx="4" cy="6"/>`; // konstant skabelon (tal)
  const cdot = curve.querySelector(".cd");
  const val = el("div", "hqbounty");
  const timer = el("div", "hqtimer");
  const right = el("div", "uright");
  right.append(curve, val, timer);
  bar.append(right);

  // ── payload + terminal
  const pay = el("div", "hqpay");
  const lg = logo(seg.name);
  pay.append(lg.L);
  const term = el("div", "hqterm");
  const p1 = el("div", "hqprompt", `${PROMPT} cat leaked/fun_fact_${seg.index}.txt`);
  const head = el("div", "hqhead", q0.text || "");
  const p2 = el("div", "hqprompt p2", `${PROMPT} ./decrypt --answers fun_fact_${seg.index}.enc`);
  const grid = el("div", "nopts");
  const foot = el("div", "hqlog");
  term.append(p1, head, p2, grid, foot);

  root.append(bar, pay, term);

  let q = q0, deadline = 0, optDeadline = 0, revealed = false, phase = 0, optEls = [], shown = [];
  const PRESENT = q0.presentMs ?? 2500, WIN = q0.answerWindowMs ?? q0.durationMs ?? 1, CURVE = q0.speedCurve || 1;
  const optLeft = () => (q.optionsInMs == null ? 0 : q.paused ? q.optionsInMs : Math.max(0, optDeadline - performance.now()));

  function fitHead() { fitText(head, phase === 2 ? (revealed ? 52 : 46) : 72, 28); }

  function buildOpts() {
    grid.replaceChildren();
    optEls = (q.options || []).map((txt, i) => {
      const o = el("div", "nopt pend"); // dekrypteres ét ad gangen (present)
      o.append(el("div", "olab", `[${LBL[i]}]`), el("div", "otext", txt), el("div", "odots"));
      grid.append(o);
      return o;
    });
    for (const o of optEls) fitText(o.querySelector(".otext"), 42, 24);
  }

  function present(i, animate) {
    const o = optEls[i];
    if (!o || shown[i]) return;
    shown[i] = true;
    o.classList.remove("pend");
    if (!animate) return;
    decrypt(sc, o.querySelector(".otext"), q.options[i], 0.8);
    sc.anim(() => gsap.fromTo(o, { boxShadow: "0 0 0 6px #33ff66" }, { boxShadow: "0 0 0 0 #33ff6600", duration: 0.7 }));
  }

  function setPhase(p, animate) {
    if (p === phase) return;
    const k = parseFloat(stage.dataset.scale) || 1;
    const before = head.getBoundingClientRect();
    phase = p;
    root.classList.toggle("p1", p === 1);
    root.classList.toggle("p2", p === 2);
    if (p === 2) { buildOpts(); shown = optEls.map(() => false); }
    fitHead();
    if (!animate) return;
    const after = head.getBoundingClientRect();
    sc.anim(() => gsap.from(head, { y: (before.top - after.top) / k, duration: 0.5, ease: "power3.out" }));
  }

  function reveal() {
    revealed = true;
    const r = q.reveal;
    root.classList.add("revealed");
    if (phase !== 2) setPhase(2, false);
    optEls.forEach((_, i) => present(i, false));
    p1.textContent = `${PROMPT} ./crack --verify fun_fact_${seg.index}`;
    head.textContent = `ACCESS GRANTED: [${LBL[r.correctIndex] ?? "?"}] ${r.answerText ?? q.options?.[r.correctIndex] ?? ""}`;
    fitHead();
    optEls.forEach((o, i) => { o.classList.toggle("ok", i === r.correctIndex); o.classList.toggle("dim", i !== r.correctIndex); });
    for (const res of r.results || []) {
      const t = s.teams.find((x) => x.id === res.teamId), o = optEls[res.value];
      if (!t || !o) continue;
      const d = teamColor(el("i", "tdot"), t.color);
      d.title = t.name;
      o.querySelector(".odots").append(d);
    }
    const song = [r.artist, r.title].filter(Boolean).join(" – "); // aldrig årstal
    foot.textContent = song ? `[log] ♪ Musikken var: ${song}` : "";
    timer.textContent = "[ACCESS GRANTED]";
    val.textContent = "";
    sc.anim(() => {
      gsap.from(head, { opacity: 0, x: -40, duration: 0.4 });
      const dots = root.querySelectorAll(".tdot"); // tom hvis ingen hold svarede
      if (dots.length) gsap.from(dots, { scale: 0, duration: 0.4, stagger: 0.06, ease: "back.out(2)" });
    });
  }

  function update(s2) {
    q = s2.question;
    s = s2;
    const now = performance.now();
    deadline = now + (q.remainingMs ?? q.durationMs ?? 0);
    optDeadline = q.optionsInMs != null ? now + q.optionsInMs : 0;
    if (q.status === "revealed" && q.reveal) { if (!revealed) reveal(); return; }
    setPhase(q.options ? 2 : 1, phase === 1);
  }

  function tick() {
    rain(performance.now());
    if (revealed) return;
    const st = q.status;
    const left = st === "open" ? (q.paused ? q.remainingMs : Math.max(0, deadline - performance.now())) : 0;
    const ol = st === "open" ? optLeft() : 0, opened = st !== "open" || ol <= 0;
    // Svarmulighederne dekrypteres ét ad gangen: svar i vises når optionsInMs <= (n-1-i)*presentMs
    if (phase === 2) for (let i = 0; i < optEls.length; i++) {
      const thr = (optEls.length - 1 - i) * PRESENT;
      if (!shown[i] && ol <= thr) present(i, thr - ol < 900); // sprang vi langt forbi (genindlæsning), vis uden animation
    }
    // Bounty + ASCII-timer følger svarvinduet; før åbning står de stille på max
    const x = opened ? Math.min(1, left / WIN) : 1;
    const sec = Math.ceil((opened ? left : WIN) / 1000);
    const n = Math.round(x * 12);
    const tt = st === "closed" ? "[LOCKED]" : `[${"█".repeat(n)}${"░".repeat(12 - n)}] ${sec}s`;
    if (timer.textContent !== tt) timer.textContent = tt;
    timer.classList.toggle("hurry", st === "open" && opened && sec <= 5 && !q.paused);
    timer.classList.toggle("wait", !opened);
    const v = st === "closed" ? "" : `bounty: ${PTS + Math.round(BONUS * x ** CURVE)}`;
    if (val.textContent !== v) val.textContent = v;
    cdot.setAttribute("cx", (4 + (1 - x) * 132).toFixed(1));
    cdot.setAttribute("cy", (52 - x ** CURVE * 46).toFixed(1));
  }

  update(s);
  tick();

  // Ny lækage: kort glitch i læsefasen, mens spørgsmålet "skrives" ind
  const readLeft = q0.status === "open" && !q0.options ? (q0.optionsInMs ?? 0) - ((q0.optionLabels?.length || 4) - 1) * (q0.presentMs ?? 0) : 0;
  if (readLeft > 3000) {
    const g = el("div", "hqglitch", `⚡ NY LÆKAGE: fun_fact_${seg.index}.txt`);
    root.append(g);
    root.classList.add("glitching");
    sc.anim(() => gsap.timeline()
      .to(g, { x: () => Math.random() * 30 - 15, skewX: () => Math.random() * 20 - 10, duration: 0.06, repeat: 9, yoyo: true })
      .to(g, { autoAlpha: 0, duration: 0.2, onComplete: () => { g.remove(); root.classList.remove("glitching"); } })
      .from(head, { clipPath: "inset(0 100% 0 0)", duration: 1.1, ease: "steps(40)" }));
  } else if (phase === 1) sc.anim(() => gsap.from(head, { clipPath: "inset(0 100% 0 0)", duration: 0.8, ease: "steps(30)" }));

  // ← / R tilbage til fase 1 eller fra afsløret: byg forfra.
  const stale = (s2) => (revealed && s2.question?.status !== "revealed") || (phase === 2 && !s2.question?.options && s2.question?.status === "open");
  return { update, tick, stale, destroy: sc.destroy };
}

// Runde-intro for Branco-runden (theme "branco", CONTRACT §10.10): storskærmen bliver "HACKET" i fuld skærm, og runden overtager.
// Tidslinjen synkroniseres med serverens stepMs (genindlæsning hopper til rigtigt sted). Navnet vises tidligst ved 6,0 s
// (telefonerne afslører det samtidig). Al tilstand sættes med gsap-sets, så spring (seek) giver det rigtige billede.
const HACK_TOTAL = 11.2, NAME_AT = 6.0;
const TERM = [
  ["$ ssh root@julefrokost.local", ""], ["root@julefrokost.local's password: ********", "dim"], ["ACCESS GRANTED", "ok"],
  ["$ sudo rm -rf julefrokost/kvalitet", ""], ["removing julefrokost/kvalitet/humor … done", "dim"], ["removing julefrokost/kvalitet/sangvalg … done", "dim"],
  ["$ kubectl delete namespace julestemning --force", ""], ['namespace "julestemning" deleted', "dim"], ["$ chmod 000 /quiz/runde1", ""],
  ["$ cat /etc/shadow | grep nisse", ""], ["Segmentation fault (core dumped)", "bad"], ["$ ./overtag.sh --hele-quizzen", ""],
  ["[██████████░░░░] 71 %", "ok"], ["[██████████████] 100 % – overtagelse fuldført", "ok"],
];
const POPS = [
  ["⚠ gløgg.exe svarer ikke", "Programmet holdt op med at virke. [Afslut] [Vent]"],
  ["404: Julemand Not Found", "Julemanden er flyttet til en ukendt adresse."],
  ["Sikkerhedsadvarsel", "37 nisser kører med administratorrettigheder."],
  ["Dine point er krypteret 🔒", "Betal 3 kasser øl for at låse dem op."],
];

export function brancoIntro(s, root, app) {
  const r = s.round || {};
  const sc = shell(root, "news brintro");
  const title = r.title || "BRANCO SPEED-RUNDEN";
  const n = r.songCount ?? 4, sec = r.seconds ?? 20, pts = r.points ?? 300, bonus = r.speedBonus ?? 700;
  const RULES = [["💾", `${n} lækkede filer`, "Sladder, fakta eller løgn?"], ["⏱", `${sec} sekunder`, "Spørgsmålet først – så svarene"], ["⚡", "Hurtigst vinder", `${pts} point + op til ${bonus} for fart`]];

  // Slutbilledet (normalt layout i scene-zonen): logo + regler
  const stack = el("div", "brstack");
  const big = logo(title, true);
  const rules = el("div", "brrules");
  for (const [icon, head, text] of RULES) {
    const c = el("div", "brrule");
    c.append(el("div", "bri", icon), el("b", null, head), el("span", null, text));
    rules.append(c);
  }
  stack.append(big.L, rules);
  root.append(stack);

  const t0 = Date.now() - (s.stepMs ?? 0);
  const at = (Date.now() - t0) / 1000;
  let hack = null;
  if (at < HACK_TOTAL - 0.3) hack = hackScreen(title, RULES, app, at); // også ved genindlæsning: hop til rigtigt sted
  if (!hack) sc.anim(() => gsap.from(stack.children, { y: 30, opacity: 0, duration: 0.4, stagger: 0.08 }));

  return { update() {}, destroy() { hack?.kill(); sc.destroy(); } };
}

// Fuldskærms-"hack" på #stage (dækker topbar, badges og fremdrift). kill() fjerner alt igen.
function hackScreen(title, RULES, app, startAt) {
  const stage = document.getElementById("stage");
  const L = el("div", "hack");
  const bars = el("div", "hkbars");
  for (let i = 0; i < 9; i++) { const b = el("i"); b.style.top = (i * 120 + Math.random() * 60) + "px"; b.style.height = (10 + Math.random() * 50) + "px"; bars.append(b); }
  const banner = el("div", "hkbanner", "⚠ SYSTEM COMPROMISED ⚠");
  const term = el("div", "hkterm");
  const lines = TERM.map(([t, cls]) => { const d = el("div", "hkl " + cls, t); term.append(d); return d; });
  const pops = POPS.map(([h, b], i) => { const p = el("div", "hkpop p" + i); p.append(el("b", null, h), el("span", null, b)); return p; });
  const crash = el("div", "hkcrash");
  crash.append(el("div", "hkbig", "FATAL ERROR"), el("div", "hksmall", "julefrokost.exe er gået ned · core dumped"));
  const snow = el("div", "tvsnow hksnow");
  snow.style.backgroundImage = `url(${noise()})`;
  const take = el("div", "hktake");
  const tTitle = el("div", "hktitle", title);
  const tRules = el("div", "hkrules");
  for (const [icon, head, text] of RULES) { const c = el("div", "hkrule"); c.append(el("b", null, `${icon} ${head}`), el("span", null, text)); tRules.append(c); }
  take.append(el("div", "hkkick", "QUIZZEN ER OVERTAGET AF"), tTitle, tRules);
  L.append(bars, snow, banner, term, ...pops, crash, take);
  stage.append(L);

  const tl = gsap.timeline({ paused: true, onComplete: kill });
  // Akt A (0–1,3): skærmen "fryser" og glitcher; scenen er væk, topbar/fremdrift ryster
  tl.set(stage, { attr: { "data-hk": "a" } }, 0)
    .set([banner, term, ...pops, crash, take, snow], { autoAlpha: 0 }, 0)
    .set(lines, { display: "none" }, 0)
    .fromTo(bars.children, { xPercent: -30, opacity: 0.9 }, { xPercent: 30, duration: 0.08, repeat: 15, yoyo: true, stagger: 0.02 }, 0.1)
    .call(() => app.sfx.play("glitch"), null, 0.2)
    .call(() => app.sfx.play("glitch"), null, 0.9)
  // Akt B (1,3–4,6): sort terminal, falske kommandoer, popups og alarm
    .set(stage, { attr: { "data-hk": "b" } }, 1.3)
    .set(bars, { autoAlpha: 0 }, 1.3)
    .set(term, { autoAlpha: 1 }, 1.3);
  lines.forEach((d, i) => tl.set(d, { display: "block" }, 1.35 + i * 0.22));
  tl.set(banner, { autoAlpha: 1 }, 2.4)
    .to(banner, { opacity: 0.3, duration: 0.25, repeat: 7, yoyo: true }, 2.5)
    .call(() => app.sfx.play("alarm"), null, 2.4);
  pops.forEach((p, i) => tl.set(p, { autoAlpha: 1 }, 2.8 + i * 0.35).from(p, { scale: 0.6, duration: 0.15 }, 2.8 + i * 0.35));
  // Akt C (4,6–6,0): quizzen går ned
  tl.to([term, ...pops, banner], { x: () => Math.random() * 40 - 20, y: () => Math.random() * 30 - 15, duration: 0.05, repeat: 9, yoyo: true }, 4.6)
    .set([term, ...pops, banner], { autoAlpha: 0 }, 5.1)
    .set([snow, crash], { autoAlpha: 1 }, 5.1)
    .call(() => app.sfx.play("glitch"), null, 5.1)
    .set(crash, { autoAlpha: 0 }, 5.8)
  // Akt D (6,0–): overtagelsen — navnet tidligst her
    .set(snow, { autoAlpha: 0 }, NAME_AT)
    .set(take, { autoAlpha: 1 }, NAME_AT)
    .from(tTitle, { scale: 2.4, opacity: 0, duration: 0.5, ease: "power4.in" }, NAME_AT)
    .call(() => { app.sfx.play("glitch"); app.burst(); }, null, NAME_AT + 0.5)
    .from(tRules.children, { y: 120, opacity: 0, duration: 0.5, stagger: 0.25, ease: "back.out(1.5)" }, NAME_AT + 1.2)
    .to(L, { autoAlpha: 0, duration: 0.5 }, HACK_TOTAL - 0.5);
  tl.seek(Math.max(0, startAt), true);
  tl.play();

  let dead = false;
  function kill() {
    if (dead) return;
    dead = true;
    tl.kill();
    L.remove();
    stage.removeAttribute("data-hk");
  }
  return { kill };
}
