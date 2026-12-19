// Én scene pr. trintype. Hver scene: factory(s, root, app) → { update(s, prev), tick?(), joke?(), destroy() }.
//
// root  = #scene: fast indholdsområde 1704×784 px (overflow: hidden). Scener tegner KUN herinde;
//         topbar, holdbadges, BPMN-fremdrift og reaktioner har egne zoner udenfor.
// app   = { sfx,            // lydeffekter: sfx.play(navn, sekunder?) — spiller kun uden for sange
//           burst(),        // konfetti
//           toast(tekst),   // kort besked i topbarens højre felt
//           state(),        // seneste state fra serveren
//           snow(on) }      // kraftig sne til/fra
//
// Runde 2-scener (intro2, yearQ, gangsterBackdrop) og graferne (tableauChart) kommer fra round2.js og charts.js.
// De indlæses dynamisk, så en fejl i dem aldrig vælter resten af storskærmen.
import { el, tpl, shell, stage, hash, teamColor, fitText, HAT, TROPHY, GWAGON, tagsOf, tagIcon } from "./util.js";
import { universeQ } from "./universes.js";
import { newsQ, brancoIntro } from "./news.js";

const gsap = window.gsap;
const load = (path) => import(path).catch((e) => { console.error(`${path} kunne ikke indlæses`, e); return null; });
export const R2 = await load("./round2.js");
export const CHARTS = await load("./charts.js");

export function sceneKey(s) {
  if (s.ended) return "ended";
  const st = s.step || { type: "lobby" };
  if (st.type === "q") return "q:" + st.qid;
  if (st.type === "intro") return "intro:" + st.round;
  if (st.type === "standings") return "standings:" + st.i;
  return st.type;
}

export function makeScene(s, root, app) {
  const type = s.ended ? "ended" : s.step?.type;
  let f = { lobby, teams, captains, intro, standings, final, ended }[type];
  if (type === "intro" && s.round?.theme === "gilli") f = R2?.intro2 || intro;
  if (type === "intro" && s.round?.theme === "branco") f = brancoIntro;
  if (type === "q") f = !s.question ? waiting : s.question.kind === "year" ? R2?.yearQ || waiting : s.question.universe === "funfact" ? newsQ : universeQ;
  return (f || waiting)(s, root, app);
}

const teamById = (s, id) => s.teams.find((t) => t.id === id);
// Stillingens tag-linje (graferne har ikke plads til mærker): "☕ Pensionisterne: Hold X · 🚙 G-Wagon bilisterne: Hold Y"
export const tagLine = (s) => s.teams.flatMap((t) => tagsOf(t).map((g) => `${tagIcon(g)} ${g}: ${t.name}`)).join("   ·   ");

/* ── Kåring (CONTRACT v7c): generisk ud fra award.title; lægges som lag over scenen, resten skjules imens (intet overlap) ── */
function awardLayer(sc, root, app, a, winners, onDone) {
  const title = a.title || "Kåring";
  const L = el("div", "award");
  const top = el("div", "awtop");
  top.append(el("span", "awtag", "KÅRING"), el("span", "awhead", "Og tagget går til…"));
  const row = el("div", "awrow");
  const cards = winners.map((t) => {
    const card = teamColor(el("div", "awcard"), t.color);
    // Temakrølle pr. titel (egen SVG/emoji): G-Wagon kører ind, kaffekop/skoletaske popper op
    const icon = /g-?wagon/i.test(title) ? tpl("div", "awicon car", GWAGON) : el("div", "awicon", /pension/i.test(title) ? "☕🧓" : /niende|9\./i.test(title) ? "🎒 9.B" : "🏆");
    const nm = el("div", "awname", t.name); // holdnavnet bevares; tagget kommer oveni
    const got = el("div", "awgot", `får tagget «${title}»`);
    const cnt = el("div", "awcount", "0 point i runden");
    card.append(icon, nm, got, cnt);
    row.append(card);
    return { card, nm, cnt, icon, got };
  });
  L.append(top, row, el("div", "awtitle", `${tagIcon(title)} ${title}`));
  if (a.subtitle) L.append(el("div", "awsub", a.subtitle));
  root.append(L);
  root.classList.add("awarding");
  for (const c of cards) fitText(c.nm, winners.length > 2 ? 48 : 64, 20); // 5 vindere + "Kirstens Forretningsmodeller" kræver ned til ~22 px
  app.sfx.play("drumroll", 1.6);
  sc.anim(() => {
    const tl = gsap.timeline({ onComplete: () => { root.classList.remove("awarding"); L.remove(); onDone(); } });
    tl.from(top, { x: -900, duration: 0.5, ease: "power3.out" })
      .from(cards.map((c) => c.card), { y: 300, opacity: 0, duration: 0.6, stagger: 0.15, ease: "back.out(1.5)" }, 1.4)
      .add(() => { app.burst(); app.sfx.play("fanfare"); }, 1.6)
      .from(cards.map((c) => c.icon), /g-?wagon/i.test(title) ? { x: -1400, duration: 1.0, ease: "power3.out" } : { scale: 0, rotation: -30, duration: 0.6, ease: "back.out(2.5)" }, 1.9)
      .from(cards.map((c) => c.got), { scale: 2.5, opacity: 0, duration: 0.35, ease: "power4.in" }, 2.9);
    for (const c of cards) {
      const p = { v: 0 };
      tl.to(p, { v: a.points || 0, duration: 1.2, ease: "power2.out", onUpdate: () => { c.cnt.textContent = `${Math.round(p.v).toLocaleString("da-DK")} point i runden`; } }, 2.3);
    }
    tl.from(L.querySelector(".awtitle"), { scale: 0.3, opacity: 0, duration: 0.6, ease: "back.out(1.8)" }, 3.2)
      .to(L, { autoAlpha: 0, duration: 0.5 }, 5.2);
  });
}

/* ───────────────────────── LOBBY ───────────────────────── */
const BAUBLE = ["#e63946", "#2bb673", "#ffd166", "#4cc9f0", "#9b5de5", "#ff8fab", "#f4a261"];

function lobby(s, root, app) {
  const sc = shell(root, "lobby");
  const qrbox = el("div", "qrbox");
  const img = el("img", "qr");
  img.alt = "QR-kode til at joine";
  const wait = el("div", "qrwait");
  wait.append(el("div", "spinner"), el("div", null, "Container starter…"), el("small", null, "venter på tunnel-adressen"));
  qrbox.append(img, wait);
  const left = el("div", "qrcol");
  left.append(qrbox, el("div", "scan", "📱 Scan og join festen"));

  const right = el("div", "lobbyright");
  const h = el("h1", "deploy", "git push --force julestemning…");
  const meta = el("div", "lmeta");
  const count = el("div", "count");
  const lock = el("div", "lockpill");
  // Holdvælger: klik (eller tast 2–5) før holdene deles
  const teams = el("div", "teampick");
  teams.append(el("span", null, "👥 Hold"));
  const tbtns = Array.from({ length: (s.teamsMax || 5) - 1 }, (_, i) => {
    const n = i + 2, b = el("button", "tbtn", String(n));
    b.addEventListener("click", () => { b.blur(); app.cmd?.({ type: "setTeams", n }); });
    teams.append(b);
    return b;
  });
  meta.append(count, teams, lock);
  const names = el("div", "names");
  right.append(h, meta, names);
  root.append(left, right);

  const nodes = new Map();
  let lastUrl;
  function update(s, prev) {
    if (s.joinUrl !== lastUrl) {
      lastUrl = s.joinUrl;
      img.hidden = !s.joinUrl;
      wait.hidden = !!s.joinUrl;
      if (s.joinUrl) img.src = "/qr.svg?u=" + encodeURIComponent(s.joinUrl);
    }
    const n = s.players.length;
    count.textContent = n === 0 ? "Venter på de første NPC'er…" : `${n} ${n === 1 ? "nisse" : "nisser"} online`;
    lock.textContent = s.lobbyLocked ? "🔒 Låst" : "🔓 Åben";
    tbtns.forEach((b, i) => b.classList.toggle("on", i + 2 === s.teamsWanted));
    lock.classList.toggle("locked", !!s.lobbyLocked);
    const ids = new Set(s.players.map((p) => p.id));
    for (const [id, node] of nodes) {
      if (ids.has(id)) continue;
      nodes.delete(id);
      node.remove();
    }
    for (const p of s.players) {
      let node = nodes.get(p.id);
      if (!node) {
        node = el("div", "bauble", p.name);
        node.style.setProperty("--c", BAUBLE[hash(p.id) % BAUBLE.length]);
        names.append(node);
        nodes.set(p.id, node);
        if (prev) {
          sc.anim(() => gsap.from(node, { scale: 0, duration: 0.6, ease: "elastic.out(1,0.5)" }));
          app.sfx.play("pop");
        }
      }
      node.classList.toggle("off", !p.connected);
    }
    fitText(names, 36, 18); // mange/lange navne: alle kugler skrumper, så ingen række skæres af
  }
  update(s, null);
  sc.anim(() => gsap.from(qrbox, { scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(1.6)" }));
  return { update, destroy: sc.destroy };
}

/* ───────────────────────── HOLD + KAPTAJNER ───────────────────────── */
// "teams": første visning af en ny holddeling → load balancer-fordeling, slutbillede "Find dit hold". Ingen kaptajn-opfordring.
// "captains": samme holdbræt med status pr. hold og instruks om kaptajn-telefon. Ingen fordeling igen.
const teams = (s, root, app) => teamBoard(s, root, app, false);
const captains = (s, root, app) => teamBoard(s, root, app, true);

function teamBoard(s, root, app, capMode) {
  const sc = shell(root, "teams" + (capMode ? " caps" : " nocap"));
  const head = el("div", "thead");
  const h1 = el("h1", null, capMode ? "Find jeres kaptajn-telefon 📱" : "Find dit hold. Nej, I kan ikke bytte.");
  head.append(h1);
  const row = el("div", "trow");
  root.append(head, row);
  const cards = new Map();

  function build(t) {
    const card = teamColor(el("div", "tcont"), t.color);
    const members = el("div", "tmembers");
    const cap = el("div", "tcap");
    const name = el("div", "tname");
    card.append(tpl("div", "that", HAT), name, members, cap);
    row.append(card);
    const c = { card, name, members, cap, chips: new Map() };
    cards.set(t.id, c);
    return c;
  }

  // Opdaterer DOM til state; returnerer nye chips. animate=false ved første opbygning.
  function update(s, prev, animate = true) {
    const fresh = [];
    for (const t of s.teams) {
      const c = cards.get(t.id) || build(t);
      const ids = new Set(t.memberIds);
      for (const [id, chip] of c.chips) if (!ids.has(id)) { chip.remove(); c.chips.delete(id); }
      for (const id of t.memberIds) {
        if (c.chips.has(id)) continue;
        const p = s.players.find((x) => x.id === id);
        const chip = el("div", "chip", p ? p.name : "?");
        c.members.append(chip);
        c.chips.set(id, chip);
        fresh.push({ chip, team: t.id, idx: t.memberIds.indexOf(id) });
      }
      for (const [id, chip] of c.chips) chip.classList.toggle("captain", capMode && id === t.captainId);
      // Holdnavnet er brugerdata (valgt af kaptajnen): kun textContent.
      if (c.name.textContent !== t.name) { c.name.textContent = t.name; fitText(c.name, 32, 20); } // standardnavne kan være op til ~28 tegn
      c.name.classList.toggle("draft", !t.nameChosen);
      c.cap.textContent = !t.captainName ? "📱 Venter på kaptajn…" : !t.nameChosen ? `👑 ${t.captainName} · ✏️ vælger navn…` : `👑 Kaptajn: ${t.captainName}`;
      c.cap.classList.toggle("waiting", !t.captainName || !t.nameChosen);
    }
    if (animate && fresh.length) sc.anim(() => gsap.from(fresh.map((f) => f.chip), { y: -200, scale: 1.5, opacity: 0, duration: 0.7, stagger: 0.08, ease: "back.out(1.3)", onStart: () => app.sfx.play("pop") }));
    return fresh;
  }

  const celebrate = (teamId, node) => {
    const c = cards.get(teamId);
    if (!c) return;
    app.sfx.play("ding");
    sc.anim(() => gsap.timeline()
      .fromTo(node(c), { scale: 0.4, rotation: -8 }, { scale: 1, rotation: 0, duration: 0.8, ease: "elastic.out(1,0.4)" })
      .fromTo(c.card, { boxShadow: "inset 0 0 0 0 #ffd166" }, { boxShadow: "inset 0 0 0 14px #ffd16600", duration: 0.9 }, 0)); // inset: yderkortene står helt ude ved scenens kant
  };

  const fresh = update(s, null, false);
  // Rækkefølge: round-robin (hold 0, 1, 2 … igen), som en load balancer.
  const order = fresh.slice().sort((a, b) => a.idx - b.idx || a.team - b.team);
  if (capMode || app.boot || !order.length) {
    sc.anim(() => gsap.from(row.children, { y: 120, opacity: 0, duration: 0.5, stagger: 0.06 }));
  } else balance(order);

  function balance(order) {
    const n = order.length, gap = Math.min(0.4, Math.max(0.12, 7 / n));
    const k = parseFloat(stage.dataset.scale) || 1;
    const rootR = root.getBoundingClientRect();
    const local = (r) => ({ x: (r.left - rootR.left + r.width / 2) / k, y: (r.top - rootR.top + r.height / 2) / k });

    // Load balancer-boksen er midlertidig og fjernes til sidst, så slutlayoutet aldrig overlapper.
    const lb = el("div", "lbal");
    const leds = el("div", "leds");
    for (const t of s.teams) leds.append(teamColor(el("i"), t.color));
    const term = el("div", "lbterm", "$ kubectl scale deployment julefrokost --replicas=" + s.teams.length);
    const queue = el("div", "lbqueue", `${n} requests i kø`);
    lb.append(el("div", "lbtitle", "LOAD BALANCER · round-robin"), leds, term, queue);
    root.append(lb);
    root.classList.add("dealing");
    const h1Text = h1.textContent;
    h1.textContent = "Tvungent gruppearbejde…";
    const lbC = { x: 852, y: 60 };
    for (const f of order) gsap.set(f.chip, { opacity: 0 });
    let left = n;
    app.sfx.play("drumroll", 1.4 + n * gap);

    sc.anim(() => {
      const tl = gsap.timeline({ onComplete: finish });
      tl.from(lb, { scale: 0.3, opacity: 0, duration: 0.45, ease: "back.out(1.8)" })
        .from(term, { clipPath: "inset(0 100% 0 0)", duration: 0.8, ease: "steps(30)" }, 0.3);
      order.forEach((f, i) => {
        tl.call(() => {
          const card = cards.get(f.team);
          const to = local(f.chip.getBoundingClientRect());
          const fly = el("div", "chip flying", f.chip.textContent);
          root.append(fly);
          gsap.set(fly, { left: lbC.x, top: lbC.y, xPercent: -50, yPercent: -50 });
          const mid = { x: (lbC.x + to.x) / 2, y: Math.max(20, Math.min(lbC.y, to.y) - 60) };
          gsap.timeline()
            .to(fly, { left: mid.x, top: mid.y, duration: 0.28, ease: "power1.out" })
            .to(fly, { left: to.x, top: to.y, duration: 0.27, ease: "power1.in" })
            .add(() => {
              fly.remove();
              gsap.set(f.chip, { opacity: 1 });
              gsap.fromTo(f.chip, { scaleX: 1.25, scaleY: 0.6 }, { scaleX: 1, scaleY: 1, duration: 0.5, ease: "elastic.out(1,0.4)" });
              gsap.fromTo(card.card, { rotation: f.team % 2 ? 1.5 : -1.5 }, { rotation: 0, duration: 0.6, ease: "elastic.out(1,0.3)" });
              app.sfx.play("pop");
            });
          queue.textContent = `${--left} requests i kø`;
          if (leds.children[f.team]) gsap.fromTo(leds.children[f.team], { scale: 1.8 }, { scale: 1, duration: 0.3 });
        }, null, 1.4 + i * gap);
      });
      tl.to({}, { duration: 0.7 }); // lad de sidste lande
    });

    function finish() {
      for (const f of order) gsap.set(f.chip, { opacity: 1 });
      root.querySelectorAll(".flying").forEach((x) => x.remove());
      gsap.to(lb, { scale: 0.6, opacity: 0, duration: 0.3, onComplete: () => { lb.remove(); root.classList.remove("dealing"); } });
      h1.textContent = h1Text;
      gsap.fromTo(h1, { scale: 0.5 }, { scale: 1, duration: 0.7, ease: "elastic.out(1,0.45)" });
      app.sfx.play("ding");
      app.burst();
    }
  }

  return {
    update,
    teamname: (id) => celebrate(id, (c) => c.name),
    captain: (id) => celebrate(id, (c) => c.cap),
    destroy: sc.destroy,
  };
}

/* ───────────────────────── INTRO (runde 1; runde 2 kommer fra round2.js) ───────────────────────── */
function intro(s, root, app) {
  const r = s.round || { index: s.step.round, title: "", subtitle: "" };
  const sc = shell(root, "intro");
  const sec = r.seconds ?? 30, hint = r.hintAfterSeconds ?? 0, pts = r.points ?? 500, bonus = r.speedBonus ?? 200;
  root.append(el("div", "kicker", "RUNDE " + (r.index || 1)), el("h1", "big", r.title || ""), el("p", "sub", r.subtitle || ""));
  const rules = el("div", "rules");
  for (const [icon, title, text] of [
    ["🎵", "Lyt"],
    ["📅", `Gæt året · ${sec} sek`, `${pts} point + op til ${bonus} for fart`],
    ["💡", hint > 0 ? `Hint efter ${hint} sek` : "Hint fra pensum"],
  ]) {
    const c = el("div", "rule");
    c.append(el("div", "ricon", icon), el("b", null, title));
    if (text) c.append(el("span", null, text));
    rules.append(c);
  }
  root.append(rules);
  sc.anim(() => {
    gsap.from(root.querySelectorAll(".kicker, .big, .sub"), { y: -80, opacity: 0, stagger: 0.15, duration: 0.7, ease: "back.out(1.6)" });
    gsap.from(rules.children, { y: 160, opacity: 0, stagger: 0.15, delay: 0.5, duration: 0.7, ease: "back.out(1.4)" });
  });
  app.sfx.play("fanfare");
  return { update() {}, destroy: sc.destroy };
}

/* ───────────────────────── STILLING (+ evt. Baba Business-kåring) ───────────────────────── */
function standings(s, root, app) {
  const sc = shell(root, "standings");
  const n = s.step?.n || 1;
  root.append(el("h1", "stitle", "Stilling"), el("p", "sub", tagLine(s)));
  const box = el("div", "chartbox");
  root.append(box);
  let c = null;
  const draw = (st) => {
    try { c?.destroy(); } catch {}
    box.replaceChildren();
    c = null;
    if (CHARTS?.tableauChart) { try { c = CHARTS.tableauChart(box, st, { n }); return; } catch (e) { console.error(e); } }
    // Nødplan hvis charts.js ikke kunne indlæses: simpel liste.
    for (const t of st.teams.filter((t) => t.memberIds.length).sort((a, b) => b.score - a.score))
      box.append(teamColor(el("div", "fallrow", `${t.name} · ${t.score.toLocaleString("da-DK")}`), t.color));
  };
  let latest = s;
  const winners = (s.award?.teamIds || []).map((id) => teamById(s, id)).filter(Boolean);
  if (winners.length && !app.boot) awardLayer(sc, root, app, s.award, winners, () => { draw(latest); app.sfx.play("chime"); });
  else { draw(s); app.sfx.play("chime"); }

  return {
    update(s, prev) {
      latest = s;
      if (root.classList.contains("awarding")) return; // grafen tegnes med nyeste state når kåringen er færdig
      if (JSON.stringify(s.teams.map((t) => t.score)) !== JSON.stringify(prev.teams.map((t) => t.score))) draw(s);
    },
    joke: () => c?.joke?.(),
    destroy() { try { c?.destroy(); } catch {} sc.destroy(); },
  };
}

/* ───────────────────────── FINALE: spændingsbarometer → podie ───────────────────────── */
const LAYERS = ["Præsentationslaget", "Forretningslogikken", "Datalaget"];

function final(s, root, app) {
  const sc = shell(root, "final");
  const podium = (s.final?.podium || s.teams.map((t) => ({ teamId: t.id, score: t.score })).sort((a, b) => b.score - a.score).map((p, i) => ({ ...p, place: i + 1 })))
    .filter((p) => teamById(s, p.teamId)?.memberIds.length !== 0);
  const da = (n) => Math.round(n).toLocaleString("da-DK");

  // 1) Barometer: én lodret måler pr. hold (holdnavn er brugerdata → kun textContent)
  const baro = el("div", "baro");
  baro.append(el("h1", "btitle", "Hvem bliver Senior Julearkitekt?"));
  const row = el("div", "meters");
  const max = Math.max(1, ...podium.map((p) => p.score));
  const meters = podium.map((p) => {
    const t = teamById(s, p.teamId);
    const m = teamColor(el("div", "meter"), t.color);
    const tube = el("div", "tube"), fill = el("div", "fill"), val = el("div", "mval", "0");
    tube.append(fill);
    m.append(val, tube, el("div", "mname", tagsOf(t).map(tagIcon).join("") + (tagsOf(t).length ? " " : "") + t.name));
    row.append(m);
    return { p, m, fill, val, stopped: false };
  });
  baro.append(row);

  // 2) Podie som lagdelt arkitektur (vinderen er øverste lag)
  const stack = el("div", "fstack");
  const titleBox = el("div", "ftitle");
  titleBox.append(tpl("div", "trophywrap", TROPHY), el("div", "senior", "Senior Julearkitekt"));
  stack.append(titleBox);
  const layerEls = podium.slice(0, 3).map((p, i) => {
    const t = teamById(s, p.teamId);
    const L = teamColor(el("div", "flayer l" + i), t.color);
    const nw = el("div", "fnwrap"); // navn øverst, tags (pynt) under — aldrig i stedet for navnet
    nw.append(el("span", "fname", t.name));
    if (tagsOf(t).length) nw.append(el("span", "ftag", tagsOf(t).map((g) => `${tagIcon(g)} ${g}`).join("  ·  ")));
    L.append(el("span", "fplace", `${p.place}.`), nw, el("span", "flabel", LAYERS[i]), el("span", "fscore", da(p.score) + " p"));
    stack.append(L);
    return L;
  });
  const rest = podium.slice(3).map((p) => `${p.place}. ${teamById(s, p.teamId).name} · ${da(p.score)} p`).join("   ·   ");
  if (rest) stack.append(el("div", "frest", rest));
  const flash = el("div", "flash"); // vinder-blitz (dekoration, ingen tekst)
  root.append(baro, stack, flash);
  for (const n of row.querySelectorAll(".mname")) fitText(n, 26, 16); // lange holdnavne skrumper hellere end at knække midt i ordet

  const T = 9; // sekunder op ad barometeret
  app.snow(true);
  // Gilli-kåringen (award på finalen) kører før barometeret
  const winners = (s.award?.teamIds || []).map((id) => teamById(s, id)).filter(Boolean);
  if (winners.length && !app.boot) awardLayer(sc, root, app, s.award, winners, runBaro);
  else runBaro();
  function runBaro() {
  app.sfx.play("drumroll", T);
  sc.anim(() => {
    const prog = { v: 0 };
    const tl = gsap.timeline();
    tl.from(baro.children, { y: -40, opacity: 0, duration: 0.5, stagger: 0.1 }, 0)
      // Alle målere stiger i samme tempo (langsomt i starten, så de stopper én efter én)
      .to(prog, {
        v: max, duration: T, ease: "power1.in",
        onUpdate() {
          const live = meters.filter((x) => !x.stopped);
          for (const x of meters) {
            const v = Math.min(prog.v, x.p.score);
            x.fill.style.height = (Math.max(0, v) / max) * 100 + "%";
            x.val.textContent = da(v);
            if (!x.stopped && prog.v >= x.p.score && x.p.place !== 1) {
              x.stopped = true;
              x.m.classList.add("stopped");
              app.sfx.play("pop");
            }
          }
          row.classList.toggle("fight", live.length <= 2 && live.length > 1);
        },
      }, 0.6)
      .add(() => {
        row.classList.remove("fight");
        const w = meters.find((x) => x.p.place === 1);
        if (w) w.m.classList.add("winner");
        app.burst();
        app.sfx.play("fanfare");
      })
      .fromTo(flash, { opacity: 0.7 }, { opacity: 0, duration: 0.6, immediateRender: false }, "<")
      .to(baro, { autoAlpha: 0, scale: 0.94, duration: 0.5 }, "+=1.8")
      .set(stack, { autoAlpha: 1 });
    [...layerEls].reverse().forEach((L) => tl.from(L, { y: -400, opacity: 0, duration: 0.55, ease: "bounce.out" }, "+=0.25"));
    tl.from(titleBox, { scale: 0, rotation: -20, duration: 0.8, ease: "elastic.out(1,0.5)", onStart: () => { app.burst(); app.sfx.play("fanfare"); } }, "+=0.2");
    const fr = stack.querySelector(".frest");
    if (fr) tl.from(fr, { opacity: 0, y: 20, duration: 0.4 });
    tl.call(() => app.burst(), null, "+=2.5");
  });
  }
  return { update() {}, destroy() { app.snow(false); sc.destroy(); } };
}

/* ───────────────────────── diverse ───────────────────────── */
function ended(s, root) {
  shell(root, "ended");
  root.append(el("div", "bigicon", "🎄"), el("h1", null, "Festen er slut"), el("p", "sub", "Prod lukker ned. Eksamen gør ikke. Glædelig jul."));
  return { update() {}, destroy() {} };
}

function waiting(s, root) {
  shell(root, "waiting");
  root.append(el("div", "spinner"), el("h1", null, "Container starter…"));
  return { update() {}, destroy() {} };
}
