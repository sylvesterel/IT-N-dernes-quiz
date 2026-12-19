// Stilling som Tableau-hilsen: graftypen skifter for hver stilling (n). Ren SVG, holdnavne kun via textContent.
// tableauChart(container, s, { n }) → { joke(), destroy() }. Tegner i 1600×640 px (.chartbox); CSS står i host.css (.tchart).
const gsap = window.gsap;
const NS = "http://www.w3.org/2000/svg";
const W = 1600, H = 640, PT = 90; // top: plads til graftype-label og værdier over søjler

function S(tag, attrs = {}, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}
const fmt = (v) => Math.round(v).toLocaleString("da-DK");

// Bryd et navn i højst `lines` linjer à `max` tegn (ved ord); sidste linje afkortes på tegn med … hvis nødvendigt.
function wrap(name, max, lines = 2) {
  const cut = (str) => (str.length > max ? str.slice(0, max - 1).trimEnd() + "…" : str);
  const words = String(name).trim().split(/\s+/);
  const out = [];
  while (words.length && out.length < lines - 1) {
    let cur = words.shift();
    while (words.length && (cur + " " + words[0]).length <= max) cur += " " + words.shift();
    if (cur.length > max) { words.unshift(cur.slice(max - 1)); cur = cur.slice(0, max - 1) + "-"; }
    out.push(cur);
  }
  if (words.length) out.push(cut(words.join(" ")));
  return out;
}
// Flerlinjet tekst (tspans), brudt så den holder sig inden for width.
function text(parent, x, y, str, cls, { anchor = "middle", width = 260, size = 28, lines = 2, lh = 1.15 } = {}) {
  const ls = wrap(str, Math.max(4, Math.floor(width / (0.64 * size))), lines); // 0,64 em: også versaler og emoji
  const t = S("text", { x, y, class: cls, "text-anchor": anchor });
  ls.forEach((l, i) => t.append(S("tspan", { x, dy: i ? size * lh : 0 }, l)));
  parent.append(t);
  return t;
}
function niceStep(range) {
  const raw = Math.max(range, 1) / 5, p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw);
}
function scale(values, axisMin) {
  const max = Math.max(...values, 0), min = Math.min(...values, 0);
  const step = niceStep(max - (axisMin ?? min));
  const lo = axisMin ?? Math.floor(min / step) * step;
  const hi = Math.max(lo + step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = lo; v <= hi + 1e-6; v += step) ticks.push(v);
  return { lo, hi, ticks };
}
// Lodret forskydning af labels, så ingen står oveni hinanden (mindst gap px imellem, inden for [top, bottom]).
function dodge(items, gap, top, bottom) {
  const a = items.slice().sort((p, q) => p.y - q.y);
  for (let i = 1; i < a.length; i++) a[i].y = Math.max(a[i].y, a[i - 1].y + gap);
  const over = a.length ? a[a.length - 1].y - bottom : 0;
  if (over > 0) for (const it of a) it.y -= over;
  for (let i = 0; i < a.length; i++) a[i].y = Math.max(a[i].y, top + i * gap);
  return items;
}
function yAxis(g, sc, x0, x1, y, { title = "Point", left = x0 } = {}) {
  for (const v of sc.ticks) {
    const yy = y(v);
    g.append(S("line", { x1: x0, x2: x1, y1: yy, y2: yy, class: "gridl" }));
    g.append(S("text", { x: left - 16, y: yy + 8, class: "tick", "text-anchor": "end" }, fmt(v)));
  }
  g.append(S("line", { x1: x0, x2: x0, y1: y(sc.hi), y2: y(sc.lo), class: "axis" }));
  if (title) g.append(S("text", { x: 0, y: PT - 30, class: "axt", "text-anchor": "start" }, title.toUpperCase()));
}
function clip(svg, id, x, y, w, h) {
  const d = S("defs"), c = S("clipPath", { id });
  c.append(S("rect", { x, y, width: w, height: h }));
  d.append(c);
  svg.append(d);
  return `url(#${id})`;
}
let uid = 0;

/* ───────── graftyper: draw(svg, D, o, A) ─────────
   D = data, o = { axisMin, cheat }, A(fn) kører kun animationer ved første tegning. */

function bars(svg, D, o, A, { lolli = false, race = false } = {}) {
  const x0 = 150, x1 = W - 20, y0 = H - 80;
  const sc = scale(D.teams.map((t) => D.cur[t.id]), o.axisMin);
  const y = (v) => y0 - ((v - sc.lo) / (sc.hi - sc.lo)) * (y0 - PT);
  const g = S("g");
  svg.append(g);
  yAxis(g, sc, x0, x1, y);
  const cp = clip(svg, "c" + ++uid, x0, PT - 60, x1 - x0, y0 - PT + 60);
  const slot = (x1 - x0) / D.teams.length, bw = Math.min(190, slot * 0.6);
  const els = D.teams.map((t) => {
    const bar = lolli ? S("g") : S("rect", { fill: t.color, rx: 10, "clip-path": cp });
    let stem, dot;
    if (lolli) { stem = S("line", { stroke: t.color, "stroke-width": 10, "clip-path": cp }); dot = S("circle", { r: 26, fill: t.color, "clip-path": cp }); bar.append(stem, dot); }
    const val = S("text", { class: "val", "text-anchor": "middle" });
    const name = S("g");
    g.append(bar, val, name);
    return { t, bar, stem, dot, val, name };
  });
  function draw(scores, ranks) {
    for (const e of els) {
      const v = scores[e.t.id] || 0, cx = x0 + (ranks[e.t.id] + 0.5) * slot;
      const top = Math.min(y(v), y0), base = y(Math.max(sc.lo, Math.min(0, v)));
      if (lolli) {
        e.stem.setAttribute("x1", cx); e.stem.setAttribute("x2", cx); e.stem.setAttribute("y1", y0); e.stem.setAttribute("y2", top);
        e.dot.setAttribute("cx", cx); e.dot.setAttribute("cy", top);
      } else {
        e.bar.setAttribute("x", cx - bw / 2); e.bar.setAttribute("width", bw);
        e.bar.setAttribute("y", Math.min(top, base)); e.bar.setAttribute("height", Math.max(4, Math.abs(base - top)));
      }
      e.val.setAttribute("x", cx); e.val.setAttribute("y", Math.max(PT - 6, top - (lolli ? 40 : 14)));
      e.val.textContent = fmt(v);
      if (e.name.dataset.cx !== String(Math.round(cx))) {
        e.name.dataset.cx = Math.round(cx);
        e.name.replaceChildren();
        text(e.name, cx, y0 + 34, e.t.name, "name", { width: slot - 16 });
      }
    }
  }
  const rank = (scores) => Object.fromEntries(D.teams.slice().sort((a, b) => (scores[b.id] || 0) - (scores[a.id] || 0) || a.id - b.id).map((t, i) => [t.id, i]));
  const final = rank(D.cur);
  const frames = D.frames.slice(-7);
  if (!race || o.static || frames.length < 2) {
    draw(D.cur, final);
    A(() => gsap.from(els.map((e) => (lolli ? e.dot : e.bar)), { opacity: 0, y: 40, duration: 0.6, stagger: 0.08, ease: "back.out(1.6)" }));
    return;
  }
  const rks = frames.map(rank);
  draw(frames[0], rks[0]);
  const p = { t: 0 };
  A(() => gsap.to(p, {
    t: frames.length - 1, duration: 0.7 * (frames.length - 1), delay: 0.3, ease: "none",
    onUpdate() {
      const i = Math.min(Math.floor(p.t), frames.length - 2), f = p.t - i, e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      const sc2 = {}, rk = {};
      for (const t of D.teams) {
        sc2[t.id] = (frames[i][t.id] || 0) + ((frames[i + 1][t.id] || 0) - (frames[i][t.id] || 0)) * e;
        rk[t.id] = rks[i][t.id] + (rks[i + 1][t.id] - rks[i][t.id]) * e;
      }
      draw(sc2, rk);
    },
    onComplete: () => draw(D.cur, final),
  }));
}

function hbar(svg, D, o, A) {
  const nameW = 340, x0 = nameW + 20, x1 = W - 170, y1 = H - 50;
  const sorted = D.sorted;
  const sc = scale(sorted.map((t) => D.cur[t.id]), o.axisMin);
  const x = (v) => x0 + ((v - sc.lo) / (sc.hi - sc.lo)) * (x1 - x0);
  const g = S("g");
  svg.append(g);
  for (const v of sc.ticks) {
    g.append(S("line", { x1: x(v), x2: x(v), y1: PT - 10, y2: y1, class: "gridl" }));
    g.append(S("text", { x: x(v), y: y1 + 34, class: "tick", "text-anchor": "middle" }, fmt(v)));
  }
  g.append(S("text", { x: x1 + 160, y: y1 + 34, class: "axt", "text-anchor": "end" }, "POINT"));
  const cp = clip(svg, "c" + ++uid, x0, PT - 20, x1 - x0 + 160, y1 - PT + 20);
  const rowH = (y1 - PT) / sorted.length, bh = Math.min(64, rowH * 0.62);
  const rects = sorted.map((t, i) => {
    const cy = PT + (i + 0.5) * rowH, v = D.cur[t.id];
    const w = Math.max(4, x(Math.max(v, sc.lo)) - x0);
    const r = S("rect", { x: x0, y: cy - bh / 2, width: w, height: bh, rx: 10, fill: t.color, "clip-path": cp });
    g.append(r);
    g.append(S("text", { x: x0 + w + 14, y: cy + 11, class: "val" }, fmt(v)));
    const nm = text(g, nameW, cy + 8, t.name, "name", { anchor: "end", width: nameW, lines: rowH > 70 ? 2 : 1 });
    if (nm.children.length > 1) nm.setAttribute("y", cy - 6);
    return r;
  });
  g.append(S("line", { x1: x0, x2: x0, y1: PT - 10, y2: y1, class: "axis" }));
  A(() => gsap.from(rects, { attr: { width: 4 }, duration: 0.8, stagger: 0.08, ease: "power3.out" }));
}

// Fælles for linje- og arealdiagram: x over history-punkter, endelabels til højre.
function series(svg, D, o, A, { area = false } = {}) {
  const x0 = 150, x1 = W - 380, y0 = H - 80;
  const P = D.points, n = P.length;
  const stackOrder = D.sorted.slice().reverse(); // største øverst i stakken
  const cum = P.map((p) => { let acc = 0; const c = {}; for (const t of stackOrder) { acc += Math.max(0, p.scores[t.id] || 0); c[t.id] = acc; } return c; });
  const vals = area ? cum.map((c) => Math.max(...Object.values(c), 0)) : P.flatMap((p) => D.teams.map((t) => p.scores[t.id] || 0));
  const sc = scale(vals, o.axisMin);
  const y = (v) => y0 - ((v - sc.lo) / (sc.hi - sc.lo)) * (y0 - PT);
  const x = (i) => x0 + (n === 1 ? 0 : (i / (n - 1)) * (x1 - x0));
  const g = S("g");
  svg.append(g);
  yAxis(g, sc, x0, x1, y);
  // Vis hver k'te x-label, så de aldrig rører hinanden (labels som "Sang 8", "Branco 4", "Gilli 10").
  const need = Math.max(...P.map((p) => String(p.label).length)) * 0.64 * 26 + 18;
  const every = Math.max(1, Math.ceil(need / ((x1 - x0) / Math.max(1, n - 1))));
  P.forEach((p, i) => {
    if (i % every && i !== n - 1) return;
    if (i !== n - 1 && n - 1 - i < every) return; // sidste label vinder
    g.append(S("text", { x: x(i), y: y0 + 36, class: "tick", "text-anchor": "middle" }, p.label));
  });
  g.append(S("line", { x1: x0, x2: x1, y1: y0, y2: y0, class: "axis" }));
  const cp = clip(svg, "c" + ++uid, x0, PT - 20, x1 - x0 + 20, y0 - PT + 20);
  const paths = [];
  const labels = [];
  for (const t of area ? stackOrder : D.teams) {
    const top = P.map((p, i) => [x(i), y(area ? cum[i][t.id] : p.scores[t.id] || 0)]);
    let d = "M" + top.map((q) => q.join(",")).join(" L");
    if (area) {
      const idx = stackOrder.indexOf(t), below = stackOrder[idx - 1];
      const bot = P.map((p, i) => [x(i), y(below ? cum[i][below.id] : Math.max(0, sc.lo))]).reverse();
      d += " L" + bot.map((q) => q.join(",")).join(" L") + " Z";
      paths.push(g.appendChild(S("path", { d, fill: t.color, "fill-opacity": 0.85, stroke: "rgba(0,0,0,.25)", "stroke-width": 2, "clip-path": cp })));
      const lo = below ? cum[n - 1][below.id] : 0;
      labels.push({ t, y: (y(cum[n - 1][t.id]) + y(lo)) / 2 + 9 });
    } else {
      paths.push(g.appendChild(S("path", { d, fill: "none", stroke: t.color, "stroke-width": 7, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": cp })));
      g.append(S("circle", { cx: top[n - 1][0], cy: top[n - 1][1], r: 10, fill: t.color, "clip-path": cp }));
      labels.push({ t, y: top[n - 1][1] + 9 });
    }
  }
  dodge(labels, 38, PT - 20, y0);
  for (const l of labels) {
    const tx = S("text", { x: x1 + 24, y: l.y, class: "name" });
    tx.append(S("tspan", { class: "val", fill: l.t.color }, fmt(D.cur[l.t.id]) + " "));
    tx.append(S("tspan", {}, wrap(l.t.name, 14, 1)[0]));
    g.append(tx);
  }
  A(() => {
    if (area) gsap.from(paths, { opacity: 0, duration: 0.6, stagger: 0.1 });
    else for (const p of paths) {
      try { const L = p.getTotalLength(); gsap.fromTo(p, { attr: { "stroke-dasharray": L, "stroke-dashoffset": L } }, { attr: { "stroke-dashoffset": 0 }, duration: 1.4, ease: "power2.inOut" }); } catch {}
    }
  });
}

function slope(svg, D, o, A) {
  const P = D.points, prev = P.length > 1 ? P[P.length - 2] : P[0];
  const xa = 520, xb = 1080, y0 = H - 60, top = PT + 10;
  const vals = D.teams.flatMap((t) => [prev.scores[t.id] || 0, D.cur[t.id]]);
  const sc = scale(vals, o.axisMin);
  const y = (v) => y0 - ((v - sc.lo) / (sc.hi - sc.lo)) * (y0 - top);
  const g = S("g");
  svg.append(g);
  const cp = clip(svg, "c" + ++uid, 0, top - 20, W, y0 - top + 40);
  for (const v of sc.ticks) g.append(S("line", { x1: xa, x2: xb, y1: y(v), y2: y(v), class: "gridl", "clip-path": cp }));
  for (const [xx, lab] of [[xa, prev.label], [xb, "Nu"]]) {
    g.append(S("line", { x1: xx, x2: xx, y1: top, y2: y0, class: "axis" }));
    g.append(S("text", { x: xx, y: PT - 34, class: "axt", "text-anchor": "middle" }, String(lab).toUpperCase()));
  }
  const L = [], R = [], lines = [];
  for (const t of D.teams) {
    const a = prev.scores[t.id] || 0, b = D.cur[t.id];
    lines.push(g.appendChild(S("line", { x1: xa, y1: y(a), x2: xb, y2: y(b), stroke: t.color, "stroke-width": 8, "stroke-linecap": "round", "clip-path": cp })));
    g.append(S("circle", { cx: xa, cy: y(a), r: 11, fill: t.color, "clip-path": cp }), S("circle", { cx: xb, cy: y(b), r: 11, fill: t.color, "clip-path": cp }));
    L.push({ t, v: a, y: y(a) + 9 });
    R.push({ t, v: b, y: y(b) + 9 });
  }
  dodge(L, 38, top - 10, y0 + 10);
  dodge(R, 38, top - 10, y0 + 10);
  for (const l of L) {
    const tx = S("text", { x: xa - 24, y: l.y, class: "name", "text-anchor": "end" });
    tx.append(S("tspan", {}, wrap(l.t.name, 14, 1)[0] + " "), S("tspan", { class: "val", fill: l.t.color }, fmt(l.v)));
    g.append(tx);
  }
  for (const r of R) {
    const tx = S("text", { x: xb + 24, y: r.y, class: "name" });
    tx.append(S("tspan", { class: "val", fill: r.t.color }, fmt(r.v) + " "), S("tspan", {}, wrap(r.t.name, 14, 1)[0]));
    g.append(tx);
  }
  A(() => gsap.from(lines, { attr: { x2: xa }, duration: 1, stagger: 0.08, ease: "power2.out" }));
}

function bubbles(svg, D, o, A) {
  const vals = D.sorted.map((t) => Math.max(0, D.cur[t.id]) * (o.cheat && t === D.sorted[0] ? 4 : 1));
  const max = Math.max(...vals, 1), rMin = 34;
  let rMax = 230, slots;
  for (let k = 0; k < 6; k++) {
    const rs = vals.map((v) => rMin + (rMax - rMin) * Math.sqrt(v / max));
    slots = rs.map((r) => ({ r, w: Math.max(2 * r, 250) + 24 }));
    const tot = slots.reduce((a, s) => a + s.w, 0);
    if (tot <= W - 40) break;
    rMax = Math.max(rMin + 10, rMax * (W - 40) / tot);
  }
  // Største i midten, resten skiftevis ud til siderne.
  const order = [];
  D.sorted.forEach((t, i) => (i % 2 ? order.unshift : order.push).call(order, i));
  const tot = order.reduce((a, i) => a + slots[i].w, 0);
  let x = (W - tot) / 2;
  const cy = PT + Math.max(...slots.map((s) => s.r)) + 10;
  const g = S("g");
  svg.append(g);
  const circles = [];
  for (const i of order) {
    const t = D.sorted[i], { r, w } = slots[i], cx = x + w / 2;
    x += w;
    circles.push(g.appendChild(S("circle", { cx, cy, r, fill: t.color, "fill-opacity": 0.9 })));
    if (r >= 64) g.append(S("text", { x: cx, y: cy + 11, class: "val", "text-anchor": "middle" }, fmt(D.cur[t.id])));
    else g.append(S("text", { x: cx, y: cy - r - 14, class: "val", "text-anchor": "middle" }, fmt(D.cur[t.id])));
    text(g, cx, cy + r + 36, t.name, "name", { width: w - 24 });
  }
  A(() => gsap.from(circles, { attr: { r: 0 }, duration: 0.8, stagger: 0.1, ease: "back.out(1.7)" }));
}

function treemap(svg, D, o, A) {
  const legend = legendBox(svg, D, 1240, (t) => fmt(D.cur[t.id]));
  const items = D.sorted.map((t, i) => ({ t, v: Math.max(0, D.cur[t.id]) * (o.cheat && i === 0 ? 4 : 1) }));
  const total = items.reduce((a, b) => a + b.v, 0);
  if (!total) items.forEach((it) => (it.v = 1));
  const rects = [];
  (function lay(list, x, y, w, h) {
    if (!list.length) return;
    if (list.length === 1) return rects.push({ ...list[0], x, y, w, h });
    const sum = list.reduce((a, b) => a + b.v, 0);
    let acc = 0, k = 0;
    while (k < list.length - 1 && acc + list[k].v <= sum / 2) acc += list[k++].v;
    if (k === 0) acc = list[k++].v;
    const f = acc / sum;
    if (w >= h) { lay(list.slice(0, k), x, y, w * f, h); lay(list.slice(k), x + w * f, y, w * (1 - f), h); }
    else { lay(list.slice(0, k), x, y, w, h * f); lay(list.slice(k), x, y + h * f, w, h * (1 - f)); }
  })(items, 0, PT - 20, 1200, H - PT + 10);
  const g = S("g");
  svg.append(g);
  const els = rects.map((r) => {
    const e = S("rect", { x: r.x + 3, y: r.y + 3, width: Math.max(0, r.w - 6), height: Math.max(0, r.h - 6), rx: 12, fill: r.t.color });
    g.append(e);
    if (r.w > 150 && r.h > 56) g.append(S("text", { x: r.x + 22, y: r.y + 48, class: "val" }, fmt(D.cur[r.t.id])));
    return e;
  });
  A(() => { gsap.from(els, { opacity: 0, scale: 0.8, transformOrigin: "50% 50%", duration: 0.6, stagger: 0.08 }); gsap.from(legend, { opacity: 0, x: 40, duration: 0.5 }); });
}

function legendBox(svg, D, x, valueOf) {
  const g = S("g");
  svg.append(g);
  const rowH = Math.min(92, (H - PT) / D.sorted.length);
  D.sorted.forEach((t, i) => {
    const y = PT + i * rowH;
    g.append(S("rect", { x, y: y - 2, width: 30, height: 30, rx: 6, fill: t.color }));
    g.append(S("text", { x: x + 44, y: y + 26, class: "name" }, wrap(t.name, Math.floor((W - x - 44) / (0.64 * 28)), 1)[0]));
    g.append(S("text", { x: x + 44, y: y + 64, class: "val" }, valueOf(t)));
  });
  return g;
}

function donut(svg, D, o, A) {
  const total = D.sorted.reduce((a, t) => a + Math.max(0, D.cur[t.id]), 0);
  const legend = legendBox(svg, D, 920, (t) => (total ? Math.round((Math.max(0, D.cur[t.id]) / total) * 100) + " %" : "0 %") + " · " + fmt(D.cur[t.id]));
  const cx = 560, cy = PT + 250, R = 240, r = 140; // donut + forklaring (x 920) centreret som én gruppe
  const g = S("g", { class: "tilt" });
  svg.append(g);
  const arcs = [];
  let a0 = -Math.PI / 2;
  const pt = (a, rad) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  if (!total) g.append(S("circle", { cx, cy, r: (R + r) / 2, fill: "none", stroke: "var(--grid,#444)", "stroke-width": R - r }));
  D.sorted.forEach((t, i) => {
    const v = Math.max(0, D.cur[t.id]);
    if (!total || !v) return;
    const a1 = a0 + (v / total) * Math.PI * 2 - 1e-4, big = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1, r), [x3, y3] = pt(a0, r);
    const p = S("path", { d: `M${x0},${y0} A${R},${R} 0 ${big} 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 ${big} 0 ${x3},${y3} Z`, fill: t.color, stroke: "rgba(0,0,0,.35)", "stroke-width": 3 });
    if (o.cheat && i === 0) { const m = (a0 + a1) / 2; p.setAttribute("transform", `translate(${Math.cos(m) * 40},${Math.sin(m) * 40})`); }
    g.append(p);
    arcs.push(p);
    a0 = a1 + 1e-4;
  });
  g.append(S("text", { x: cx, y: cy - 6, class: "axt", "text-anchor": "middle" }, "I ALT"));
  g.append(S("text", { x: cx, y: cy + 36, class: "val", "text-anchor": "middle" }, fmt(total)));
  svg.append(S("text", { x: 920, y: H - 4, class: "note" }, "En Tableau-konsulent har forladt chatten"));
  if (o.cheat) g.style.transform = "perspective(900px) rotateX(58deg) scale(1.15)";
  A(() => gsap.from(arcs, { opacity: 0, scale: 0.6, svgOrigin: `${cx} ${cy}`, duration: 0.7, stagger: 0.1, ease: "back.out(1.5)" }));
}

function heatmap(svg, D, o, A) {
  const P = D.points;
  const steps = P.slice(1).map((p, i) => ({ label: p.label, gain: Object.fromEntries(D.teams.map((t) => [t.id, (p.scores[t.id] || 0) - (P[i].scores[t.id] || 0)])) })).slice(-10);
  const nameW = 330, totW = 170, x0 = nameW + 20, cols = Math.max(1, steps.length);
  const cw = (W - x0 - totW - 10) / cols, rh = Math.min(96, (H - PT - 10) / D.sorted.length);
  const maxGain = Math.max(1, ...steps.flatMap((s) => Object.values(s.gain)));
  const floor = o.cheat ? maxGain * 0.9 : 0;
  const g = S("g");
  svg.append(g);
  const need = Math.max(0, ...steps.map((s) => String(s.label).length)) * 0.64 * 26 + 12;
  const every = Math.max(1, Math.ceil(need / cw));
  steps.forEach((s, j) => { if (j % every === 0 || j === steps.length - 1) g.append(S("text", { x: x0 + (j + 0.5) * cw, y: PT - 34, class: "tick", "text-anchor": "middle" }, s.label)); });
  g.append(S("text", { x: W - totW / 2, y: PT - 34, class: "axt", "text-anchor": "middle" }, "I ALT"));
  const cells = [];
  D.sorted.forEach((t, i) => {
    const y = PT - 10 + i * rh;
    text(g, nameW, y + rh / 2 + 9, t.name, "name", { anchor: "end", width: nameW, lines: 1 });
    steps.forEach((s, j) => {
      const v = s.gain[t.id];
      const k = Math.max(0, Math.min(1, (v - floor) / (maxGain - floor)));
      const c = S("rect", { x: x0 + j * cw + 3, y: y + 3, width: cw - 6, height: rh - 6, rx: 8, fill: t.color, "fill-opacity": (0.08 + 0.92 * k).toFixed(2) });
      g.append(c);
      cells.push(c);
      if (cw >= 70 && v) g.append(S("text", { x: x0 + (j + 0.5) * cw, y: y + rh / 2 + 9, class: "cell", "text-anchor": "middle" }, fmt(v)));
    });
    g.append(S("text", { x: W - totW / 2, y: y + rh / 2 + 11, class: "val", "text-anchor": "middle" }, fmt(D.cur[t.id])));
  });
  if (!steps.length) g.append(S("text", { x: x0 + 20, y: PT + 40, class: "note" }, "Ingen sange afsløret endnu"));
  A(() => gsap.from(cells, { opacity: 0, duration: 0.4, stagger: 0.015 }));
}

const TYPES = [
  { name: "Bar chart race", draw: (s, D, o, A) => bars(s, D, o, A, { race: true }), axis: true },
  { name: "Horizontal bar", draw: hbar, axis: true },
  { name: "Line chart", draw: (s, D, o, A) => series(s, D, o, A), axis: true },
  { name: "Slope chart", draw: slope, axis: true },
  { name: "Packed bubbles", draw: bubbles, msg: "arealet var 4× for stort. Ingen opdagede det" },
  { name: "Stacked area", draw: (s, D, o, A) => series(s, D, o, A, { area: true }), axis: true },
  { name: "Treemap", draw: treemap, msg: "arealet var 4× for stort. Klassisk" },
  { name: "Lollipop", draw: (s, D, o, A) => bars(s, D, o, A, { lolli: true }), axis: true },
  { name: "Donut", draw: donut, msg: "3D-tærter lyver. Det ved alle undtagen ledelsen" },
  { name: "Highlight table", draw: heatmap, msg: "farveskala fra 90 %. It's giving bachelorprojekt" },
];

export function tableauChart(container, s, { n = 1 } = {}) {
  const type = TYPES[(((n || 1) - 1) % TYPES.length + TYPES.length) % TYPES.length];
  const active = s.teams.filter((t) => t.memberIds?.length);
  const teams = active.length ? active : s.teams;
  const cur = Object.fromEntries(s.teams.map((t) => [t.id, t.score || 0]));
  const zero = Object.fromEntries(s.teams.map((t) => [t.id, 0]));
  const points = [{ label: "Start", scores: zero }, ...(s.history || [])];
  if (teams.some((t) => (points[points.length - 1].scores[t.id] || 0) !== cur[t.id])) points.push({ label: "Nu", scores: cur });
  const D = {
    teams, cur, points,
    frames: points.map((p) => p.scores).concat(points[points.length - 1].scores === cur ? [] : [cur]),
    sorted: teams.slice().sort((a, b) => cur[b.id] - cur[a.id] || a.id - b.id),
  };

  container.classList.add("tchart");
  container.replaceChildren();
  const svg = S("svg", { viewBox: `0 0 ${W} ${H}` });
  const label = document.createElement("div");
  label.className = "tc-type";
  label.textContent = "Chart type: " + type.name;
  const stamp = document.createElement("div");
  stamp.className = "tc-stamp";
  container.append(svg, label, stamp);

  let ctx = null;
  function render(o, first) {
    ctx?.kill();
    ctx = gsap.context(() => {}, container);
    svg.replaceChildren();
    type.draw(svg, D, o, first ? (fn) => ctx.add(fn) : () => {});
  }
  render({}, true);

  const timers = [];
  function joke() {
    timers.splice(0).forEach(clearTimeout);
    const max = Math.max(...teams.map((t) => cur[t.id]), 0);
    if (max <= 0) return;
    let o;
    if (type.axis) {
      const st = niceStep(max * 0.1);
      o = { axisMin: Math.floor((max * 0.9) / st) * st, static: true };
    } else o = { cheat: true };
    container.classList.add("joking");
    container.classList.remove("busted");
    stamp.textContent = "📈 Ydmyg og stolt over vores rekordvækst 🙏";
    render(o, false);
    const why = type.axis ? `aksen starter ved ${fmt(o.axisMin)}, ikke 0` : type.msg;
    timers.push(setTimeout(() => { stamp.textContent = "Community note: " + why; container.classList.add("busted"); }, 2600));
    timers.push(setTimeout(() => { container.classList.remove("joking", "busted"); stamp.textContent = ""; render({ static: true }, false); }, 7000));
  }
  return {
    joke,
    destroy() { timers.forEach(clearTimeout); ctx?.kill(); container.replaceChildren(); container.classList.remove("tchart", "joking", "busted"); },
  };
}
