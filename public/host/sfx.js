// Lydeffekter KUN via Web Audio API (ingen <audio>, ingen Media Session),
// så medietasterne bliver ved med at styre Spotify. Konteksten suspenderes når der er stille,
// og der spilles aldrig effekter mens en sang kører (song/q-trin).
const LOUD = new Set(["lobby", "teams", "intro", "standings", "final"]);
let ctx = null, master = null, on = true, phase = "lobby", quietTimer = 0, busyUntil = 0;

export function unlock() {
  if (ctx) return;
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    ctx.suspend();
  } catch { ctx = null; }
}

export function setPhase(p) {
  phase = p;
  if (!LOUD.has(p) && ctx) ctx.suspend();
}

export function toggle() {
  on = !on;
  if (!on && ctx) ctx.suspend();
  return on;
}

function begin(seconds) {
  if (!on || !LOUD.has(phase) || !ctx) return null; // ctx oprettes først ved første tastetryk (autoplay-regler)
  ctx.resume();
  busyUntil = Math.max(busyUntil, performance.now() + seconds * 1000 + 200);
  clearTimeout(quietTimer);
  quietTimer = setTimeout(() => { if (performance.now() >= busyUntil - 50) ctx.suspend(); }, busyUntil - performance.now());
  return ctx.currentTime + 0.02;
}

function tone(t, freq, dur, type = "triangle", vol = 1, freqEnd) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(t, dur, vol = 1, hp = 800) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf;
  f.type = "highpass";
  f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.05);
}

const FX = {
  pop(t) { tone(t, 500, 0.14, "sine", 0.9, 1300); },
  ding(t) { tone(t, 880, 0.5, "triangle", 0.8); tone(t + 0.09, 1320, 0.6, "triangle", 0.6); },
  whoosh(t) { noise(t, 0.6, 0.5, 1500); },
  bells(t) { [1568, 1760, 1568, 1319].forEach((f, i) => tone(t + i * 0.12, f, 0.35, "triangle", 0.5)); },
  fanfare(t) {
    [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.13, f, 0.3, "square", 0.25));
    tone(t + 0.55, 1047, 0.9, "triangle", 0.6); tone(t + 0.55, 784, 0.9, "triangle", 0.4);
  },
  glitch(t) { for (let i = 0; i < 6; i++) { noise(t + i * 0.07, 0.05, 0.7, 2000 + Math.random() * 4000); tone(t + i * 0.07, 80 + Math.random() * 900, 0.05, "square", 0.3); } },
  alarm(t) { for (let i = 0; i < 4; i++) { tone(t + i * 0.4, 880, 0.18, "square", 0.35); tone(t + i * 0.4 + 0.2, 660, 0.18, "square", 0.35); } },
  chime(t) { [784, 988, 1175].forEach((f, i) => tone(t + i * 0.08, f, 0.6, "sine", 0.5)); },
  drumroll(t, dur = 2.8) {
    for (let x = 0; x < dur; x += 0.045) noise(t + x, 0.05, 0.15 + 0.6 * (x / dur), 300);
    noise(t + dur, 1.6, 0.9, 3000); // bækken
    tone(t + dur, 110, 0.5, "sine", 1, 50); // stortromme
  },
};
const LEN = { pop: 0.2, ding: 0.8, whoosh: 0.7, bells: 0.8, fanfare: 1.6, chime: 0.9, drumroll: 4.6, glitch: 0.5, alarm: 1.7 };

export function play(name, arg) {
  const t = begin(LEN[name] || 1);
  if (t != null) FX[name](t, arg);
}
