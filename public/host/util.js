// Små hjælpere + konstante SVG-skabeloner. Brugerdata må KUN ind via el(..., text) (textContent).
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// Kun til egne, konstante skabeloner (aldrig brugerdata).
export function tpl(tag, cls, markup) {
  const e = el(tag, cls);
  e.innerHTML = markup;
  return e;
}

export const stage = document.getElementById("stage");


export function hash(str) {
  let h = 7;
  for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function teamColor(el, color) {
  el.style.setProperty("--c", color);
  return el;
}

export const HAT = `<svg class="hat" viewBox="0 0 64 50" aria-hidden="true">
  <path d="M8 40 C 14 14, 36 0, 56 12 C 48 14, 40 22, 38 40 Z" fill="#e63946"/>
  <path d="M8 40 C 14 14, 36 0, 56 12" fill="none" stroke="#b81d2a" stroke-width="3"/>
  <rect x="3" y="36" width="40" height="11" rx="5.5" fill="#f8f9fa"/>
  <circle cx="56" cy="13" r="7" fill="#f8f9fa"/></svg>`;

export const VINYL = `<svg class="vinyl" viewBox="0 0 200 200" aria-hidden="true">
  <circle cx="100" cy="100" r="98" fill="#0d0d0f"/>
  <g fill="none" stroke="#26262b" stroke-width="1.5">
    <circle cx="100" cy="100" r="90"/><circle cx="100" cy="100" r="83"/><circle cx="100" cy="100" r="76"/>
    <circle cx="100" cy="100" r="69"/><circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="55"/><circle cx="100" cy="100" r="48"/></g>
  <path d="M40 40 A 85 85 0 0 1 100 15" stroke="rgba(255,255,255,.22)" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M160 160 A 85 85 0 0 1 100 185" stroke="rgba(255,255,255,.12)" stroke-width="6" fill="none" stroke-linecap="round"/>
  <circle cx="100" cy="100" r="34" class="vlabel"/>
  <path d="M78 100 a22 22 0 0 1 44 0" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3"/>
  <text x="100" y="118" text-anchor="middle" font-size="11" fill="rgba(255,255,255,.8)" font-family="Fredoka">♪ ♫ ♪</text>
  <circle cx="100" cy="100" r="4" fill="#000"/></svg>`;

export const NISSE404 = `<svg viewBox="0 0 220 220" class="n404" aria-hidden="true">
  <path d="M60 90 C 70 30, 130 10, 170 40 C 150 44, 140 60, 146 90 Z" fill="#e63946"/>
  <circle cx="172" cy="40" r="12" fill="#fff"/>
  <rect x="52" y="82" width="104" height="22" rx="11" fill="#fff"/>
  <circle cx="104" cy="128" r="34" fill="#f6c9a8"/>
  <circle cx="92" cy="122" r="4" fill="#222"/><circle cx="116" cy="122" r="4" fill="#222"/>
  <path d="M92 142 q12 -8 24 0" stroke="#222" stroke-width="3" fill="none"/>
  <path d="M68 136 C 70 190, 138 190, 140 136 C 128 156, 80 156, 68 136 Z" fill="#fff"/>
  <rect x="10" y="150" width="200" height="56" rx="10" fill="#f8f9fa" stroke="#e63946" stroke-width="6"/>
  <text x="110" y="191" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" font-size="36" fill="#e63946">404</text></svg>`;

export const TROPHY = `<svg class="trophy" viewBox="0 0 120 140" aria-hidden="true">
  <path d="M30 10 H90 V50 C90 76 74 90 60 90 C46 90 30 76 30 50 Z" fill="#ffd166" stroke="#c9a227" stroke-width="4"/>
  <path d="M30 22 H12 C12 48 24 58 34 58" fill="none" stroke="#c9a227" stroke-width="7"/>
  <path d="M90 22 H108 C108 48 96 58 86 58" fill="none" stroke="#c9a227" stroke-width="7"/>
  <rect x="52" y="88" width="16" height="22" fill="#c9a227"/>
  <rect x="32" y="108" width="56" height="18" rx="4" fill="#ffd166" stroke="#c9a227" stroke-width="4"/>
  <path d="M48 30 l8 0 l-4 26 z" fill="#fff8" /></svg>`;

// Skrumper skriftstørrelsen indtil teksten kan være i sin boks (ingen overløb/overlap). Kald efter elementet er i DOM'en.
export function fitText(node, max, min = 18) {
  let size = max;
  node.style.fontSize = size + "px";
  while (size > min && (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)) {
    size -= 2;
    node.style.fontSize = size + "px";
  }
  return size;
}

// Fælles scene-skal: gsap-context + timeouts der ryddes ved destroy, så en ny scene altid kan dræbe den gamle med det samme.
export function shell(root, cls) {
  root.className = "scene " + cls;
  const ctx = window.gsap.context(() => {}, root);
  const timers = [];
  return {
    anim: (fn) => ctx.add(fn),
    later: (ms, fn) => timers.push(setTimeout(() => ctx.add(fn), ms)),
    destroy() { timers.forEach(clearTimeout); ctx.kill(); },
  };
}

// Kantet terrængående bil-silhuet (egen tegning, ingen logoer) til "G-Wagon bilisterne".
export const GWAGON = `<svg class="gwagon" viewBox="0 0 220 110" aria-hidden="true">
  <rect x="18" y="44" width="186" height="38" rx="6" fill="#111"/>
  <path d="M40 44 V14 H150 L168 44 Z" fill="#111"/>
  <rect x="50" y="20" width="44" height="22" rx="3" fill="#8ecae6"/><rect x="100" y="20" width="44" height="22" rx="3" fill="#8ecae6"/>
  <rect x="198" y="50" width="12" height="16" rx="2" fill="#ffd166"/><rect x="8" y="40" width="14" height="40" rx="5" fill="#222"/>
  <circle cx="58" cy="84" r="20" fill="#222"/><circle cx="58" cy="84" r="9" fill="#ccc"/>
  <circle cx="164" cy="84" r="20" fill="#222"/><circle cx="164" cy="84" r="9" fill="#ccc"/></svg>`;
// Tags (fx "Pensionisterne") er pyntemærker ved holdnavnet — aldrig i stedet for navnet.
export const tagsOf = (t) => (Array.isArray(t?.tags) ? t.tags : []);
export const tagIcon = (tag) => (/g-?wagon/i.test(tag) ? "🚙" : /pension/i.test(tag) ? "☕" : /niende|9\./i.test(tag) ? "🎒" : "🏷️");
