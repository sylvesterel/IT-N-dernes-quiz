// To HTTP-servere i én proces: spillere på 3000 (via cloudflared), vært på 3001 (kun localhost).
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import { createGame } from './game.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(ROOT, 'public');
const env = process.env;
const QUIZ_FILE = env.QUIZ_FILE || path.join(ROOT, 'content', 'quiz.json');
const DATA_DIR = env.DATA_DIR || path.join(ROOT, 'data');
const PLAYER_PORT = Number(env.PLAYER_PORT) || 3000;
const HOST_PORT = Number(env.HOST_PORT) || 3001;
const PUBLIC_URL = (env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
const METRICS = (env.CLOUDFLARED_METRICS || 'http://cloudflared:2000').replace(/\/+$/, '');
const MAX_PLAYERS = Number(env.MAX_PLAYERS) || 40;
let EXPIRES = env.EXPIRES_AT ? Date.parse(env.EXPIRES_AT) : Infinity;
if (Number.isNaN(EXPIRES)) { console.error(`EXPIRES_AT kan ikke læses: "${env.EXPIRES_AT}" — ingen udløb`); EXPIRES = Infinity; }
const ended = () => Date.now() >= EXPIRES;

process.on('uncaughtException', (e) => console.error('uncaughtException', e));
process.on('unhandledRejection', (e) => console.error('unhandledRejection', e));

const quiz = JSON.parse(fs.readFileSync(QUIZ_FILE, 'utf8'));
const game = createGame({ quiz, dataDir: DATA_DIR, maxPlayers: MAX_PLAYERS, onChange: () => broadcast(), onFx: (fx) => hio.emit('fx', fx), onKick: kickSockets });

// ---------- tunnel-adresse ----------
let tunnelHost = null;
const baseUrl = () => PUBLIC_URL || (tunnelHost ? `https://${tunnelHost}` : null);
const joinUrl = () => (baseUrl() ? `${baseUrl()}/?k=${game.joinToken()}` : null);
async function pollTunnel() {
  if (PUBLIC_URL) return;
  try {
    const r = await fetch(`${METRICS}/quicktunnel`, { signal: AbortSignal.timeout(2000) });
    const h = (await r.json()).hostname;
    if (typeof h === 'string' && /^[a-z0-9.-]+$/i.test(h) && h !== tunnelHost) {
      tunnelHost = h;
      console.log(`Tunnel: https://${h}`);
      broadcast();
    }
  } catch { /* cloudflared ikke klar endnu */ }
}
setInterval(pollTunnel, 5000);
pollTunnel();

// ---------- fælles HTTP ----------
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const file = (...p) => path.join(PUB, ...p);
function page(res, f, status = 200) {
  res.status(status).set('Cache-Control', 'no-store');
  if (fs.existsSync(f)) return res.sendFile(f);
  res.type('text').send(status === 410 || f.endsWith('ended.html') ? 'Festen er slut 🎄' : 'Ikke inviteret 🎅');
}
const ENDED_OK = /^\/(shared|fonts|play|vendor)\//;
const originHost = (o) => { try { return new URL(o).host; } catch { return null; } };

function baseApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' });
    if (!ended()) return next();
    if (req.path.startsWith('/api/')) return res.status(410).json({ error: 'ended' });
    if (req.method === 'GET' && ENDED_OK.test(req.path)) return next();
    page(res, file('play', 'ended.html'));
  });
  const st = { index: false, dotfiles: 'ignore', maxAge: '5m' };
  app.use('/shared', express.static(file('shared'), st));
  app.use('/fonts', express.static(path.join(ROOT, 'node_modules', '@fontsource'), st));
  app.get('/vendor/gsap.min.js', (req, res) => res.sendFile(path.join(ROOT, 'node_modules/gsap/dist/gsap.min.js')));
  app.get('/vendor/confetti.js', (req, res) => res.sendFile(path.join(ROOT, 'node_modules/canvas-confetti/dist/confetti.browser.js')));
  return app;
}
function finish(app) {
  app.use((req, res) => res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title>' +
    '<body style="background:#0b1d3a;color:#f8f9fa;font:2rem system-ui;text-align:center;padding-top:20vh">🎅 404 — Julemanden fandt ikke siden</body>'));
  app.use((err, req, res, next) => {
    if ((err?.status || 500) >= 500) console.error(err);
    res.status(err?.status || 500).json({ error: 'bad' });
  });
}

// Simpel fast-vindue rate limit.
function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now - h.start >= windowMs) hits.delete(k); }, 60_000).unref();
  return (key) => {
    const now = Date.now();
    if (hits.size > 5000) hits.clear(); // ponytail: nødbremse mod hukommelsesvækst
    let h = hits.get(key);
    if (!h || now - h.start >= windowMs) hits.set(key, (h = { start: now, n: 0 }));
    return ++h.n <= max;
  };
}
// ponytail: 120 joins/min pr. IP — hele festen kan sidde bag samme wifi-IP; MAX_PLAYERS og lås/nyt link stopper resten.
const lim = { join: limiter(120, 60_000), answer: limiter(10, 1000), react: limiter(1, 1500), state: limiter(5, 1000), teamname: limiter(5, 30_000) };

// ---------- spillerapp (3000) ----------
const papp = baseApp();
const keyOk = (k) => {
  const a = Buffer.from(typeof k === 'string' ? k : ''), b = Buffer.from(game.joinToken());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
papp.get('/', (req, res) => (keyOk(req.query.k) ? page(res, file('play', 'index.html')) : page(res, file('play', 'notinvited.html'), 403)));
papp.use('/play', express.static(file('play'), { index: false, dotfiles: 'ignore' }));

const api = express.Router();
api.use(express.json({ limit: '2kb' }));
api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
// cf-connecting-ip stoles kun på bag cloudflared (Docker sætter TRUST_CF=1); ellers kan alle på LAN'et forfalske den.
const ip = (req) => String((env.TRUST_CF === '1' && req.get('cf-connecting-ip')) || req.socket.remoteAddress).slice(0, 64);
const tok = (req) => String(req.get('x-player-token') || '').slice(0, 128);
// Ukendt token → 401 før rate limit, så limiterens nøgler er kendte spiller-id'er (højst MAX_PLAYERS).
const limited = (res, l, req) => {
  const p = game.playerByToken(tok(req));
  if (!p) { fail(res, 'unknown'); return true; }
  if (!l(p.id)) { res.status(429).json({ error: 'slow' }); return true; }
  return false;
};
const STATUS = { unknown: 401, badkey: 403, locked: 403, full: 403, notcaptain: 403, name: 400, value: 400, taken: 409, late: 409, closed: 409, early: 409, noteam: 409 };
const fail = (res, error) => res.status(STATUS[error] || 400).json({ error });

api.get('/state', (req, res) => {
  if (limited(res, lim.state, req)) return;
  const v = game.playerView(tok(req));
  v.screen === 'unknown' ? fail(res, 'unknown') : res.json(v);
});
api.post('/join', (req, res) => {
  if (!lim.join(ip(req))) return res.status(429).json({ error: 'slow' });
  const b = req.body || {};
  if (!keyOk(b.k)) return fail(res, 'badkey');
  const r = game.join(b.name);
  r.error ? fail(res, r.error) : res.json({ token: r.token, state: game.playerView(r.token) });
});
api.post('/captain', (req, res) => {
  if (limited(res, lim.answer, req)) return;
  const r = game.claimCaptain(tok(req));
  r.error ? fail(res, r.error) : res.json({ state: game.playerView(tok(req)) });
});
api.post('/teamname', (req, res) => {
  if (limited(res, lim.teamname, req)) return;
  const r = game.renameTeam(tok(req), (req.body || {}).name);
  r.error ? fail(res, r.error) : res.json({ state: game.playerView(tok(req)) });
});
api.post('/answer', (req, res) => {
  if (limited(res, lim.answer, req)) return;
  const b = req.body || {};
  const r = game.answer(tok(req), typeof b.qid === 'string' ? b.qid : '', b.value);
  r.error ? fail(res, r.error) : res.json({ state: game.playerView(tok(req)) });
});
api.post('/react', (req, res) => {
  if (limited(res, lim.react, req)) return;
  const r = game.react(tok(req), (req.body || {}).emoji);
  r.error ? fail(res, r.error) : res.status(204).end();
});
papp.use('/api', api);
finish(papp);

// ---------- værtsapp (3001) ----------
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
// Valgfrit: storskærmen bag Cloudflare Access på HOST_HOSTNAME (fx quiz-host.tourcare.dk).
// Vi stoler ikke blindt på at Access-reglen er sat rigtigt op: hver forespørgsel skal have en gyldig Access-JWT.
const HOST_HOSTNAME = (env.HOST_HOSTNAME || '').trim().toLowerCase();
const CF_TEAM = (env.CF_ACCESS_TEAM || '').trim().replace(/^https?:\/\//, '').replace(/\.cloudflareaccess\.com\/?$/, '');
const CF_AUD = (env.CF_ACCESS_AUD || '').trim();
if (HOST_HOSTNAME && !(CF_TEAM && CF_AUD)) { console.error('HOST_HOSTNAME kræver CF_ACCESS_TEAM og CF_ACCESS_AUD i .env'); process.exit(1); }
const ISS = `https://${CF_TEAM}.cloudflareaccess.com`;
let jwks = { at: 0, keys: new Map() };
async function accessKey(kid) {
  // Hent nøgler højst hvert minut (også ved ukendt kid = nøglerotation), ellers cache i en time.
  const age = Date.now() - jwks.at;
  if (age > 3_600_000 || (!jwks.keys.has(kid) && age > 60_000)) {
    const { keys } = await (await fetch(`${ISS}/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(5000) })).json();
    jwks = { at: Date.now(), keys: new Map(keys.map((k) => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })])) };
  }
  return jwks.keys.get(kid);
}
async function accessOk(req) {
  const t = req.headers['cf-access-jwt-assertion'];
  if (typeof t !== 'string') return false;
  try {
    const [h, p, s] = t.split('.');
    const head = JSON.parse(Buffer.from(h, 'base64url')), body = JSON.parse(Buffer.from(p, 'base64url'));
    const key = head.alg === 'RS256' && await accessKey(head.kid);
    return !!key && crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(s, 'base64url')) &&
      body.iss === ISS && [].concat(body.aud).includes(CF_AUD) && body.exp * 1000 > Date.now();
  } catch (e) { console.error('Access-JWT', e.message); return false; }
}
const hostOk = async (req) => {
  const h = (req.headers.host || '').toLowerCase();
  return LOCAL.test(h) || (!!HOST_HOSTNAME && h === HOST_HOSTNAME && await accessOk(req));
};
const happ = baseApp();
happ.use((req, res, next) => { hostOk(req).then((ok) => (ok ? next() : res.status(403).send('Forbidden')), next); });
happ.get('/', (req, res) => page(res, file('host', 'index.html')));
happ.use('/host', express.static(file('host'), { index: false, dotfiles: 'ignore' }));
let qrCache = { url: null, svg: null };
happ.get('/qr.svg', async (req, res) => {
  const url = joinUrl();
  if (!url) return res.status(404).end();
  if (qrCache.url !== url) qrCache = { url, svg: await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b1d3a', light: '#ffffff' } }) };
  res.set('Cache-Control', 'no-store').type('image/svg+xml').send(qrCache.svg);
});
// Join-link + QR i terminalen (./link.sh). POST kræver same-origin, så en fremmed side i værtens browser ikke kan skifte linket.
async function sendLink(req, res) {
  const url = joinUrl();
  res.set('Cache-Control', 'no-store').type('text/plain; charset=utf-8');
  if (!url) return res.status(503).send('Spilleradressen kendes ikke endnu (cloudflared har ikke meldt en adresse).\nVent lidt og prøv igen, eller se: docker compose logs cloudflared\n');
  const qr = await QRCode.toString(url, { type: 'terminal', small: true });
  res.send(`\n${url}\n\n${qr}\nLobbyen er ${game.lobbyLocked() ? 'LÅST (./link.sh unlock åbner den)' : 'åben'}.\n`);
}
happ.get('/link', sendLink);
happ.post('/link/:action', (req, res, next) => {
  if (req.headers.origin && originHost(req.headers.origin) !== req.headers.host) return res.status(403).send('Forbidden');
  const a = req.params.action;
  if (a === 'new') game.cmd({ type: 'rotateKey' });
  else if (a === 'lock' || a === 'unlock') { if (game.lobbyLocked() !== (a === 'lock')) game.cmd({ type: 'toggleLock' }); }
  else return next();
  return sendLink(req, res);
});
finish(happ);

// ---------- Socket.IO ----------
const pserver = http.createServer(papp);
const hserver = http.createServer(happ);

const pio = new Server(pserver, {
  serveClient: true, maxHttpBufferSize: 1e4,
  // Browsere sender Origin ved WebSocket/cross-origin; uden Origin = same-origin polling eller ikke-browser.
  allowRequest: (req, cb) => cb(null, !ended() && (!req.headers.origin || originHost(req.headers.origin) === req.headers.host)),
});
const hio = new Server(hserver, {
  serveClient: true, maxHttpBufferSize: 1e4,
  allowRequest: (req, cb) => {
    const h = req.headers.host || '', o = req.headers.origin;
    if (ended() || (o && originHost(o) !== h)) return cb(null, false);
    hostOk(req).then((ok) => cb(null, ok), () => cb(null, false));
  },
});

pio.on('connection', (s) => {
  const t = s.handshake.auth?.token;
  const p = game.playerByToken(t);
  if (!p) { s.emit('state', { screen: 'unknown' }); return s.disconnect(true); }
  s.data.token = t;
  s.data.pid = p.id;
  // Højst 3 sockets pr. spiller: de ældste lukkes.
  const mine = [...pio.sockets.sockets.values()].filter((o) => o.data.pid === p.id && o !== s);
  for (const o of mine.slice(0, Math.max(0, mine.length - 2))) o.disconnect(true);
  s.onAny(() => s.disconnect(true)); // spillere sender intet over socket
  game.setConnected(p.id, 1);
  s.on('disconnect', () => game.setConnected(p.id, -1));
  s.emit('state', game.playerView(t));
});

const hostView = () => {
  const b = baseUrl();
  return { ...game.hostView(), joinUrl: joinUrl(), shortUrl: b ? b.replace(/^https?:\/\//, '') : null };
};
hio.on('connection', (s) => {
  s.emit('state', hostView());
  s.on('cmd', (c) => { try { game.cmd(c); } catch (e) { console.error('cmd', c, e); } });
});

let pending = false;
function broadcast() {
  if (pending) return;
  pending = true;
  setTimeout(() => {
    pending = false;
    try {
      hio.emit('state', hostView());
      const cache = new Map(); // én visning pr. hold/rolle i stedet for pr. telefon
      for (const s of pio.sockets.sockets.values()) s.emit('state', game.playerView(s.data.token, cache));
    } catch (e) { console.error('broadcast', e); }
  }, 25);
}
function kickSockets(pid) {
  for (const s of pio.sockets.sockets.values()) if (s.data.pid === pid) { s.emit('kicked'); s.disconnect(true); }
}

// Udløb: smid alle forbindelser af.
let endedSent = false;
setInterval(() => {
  if (endedSent || !ended()) return;
  endedSent = true;
  console.log('EXPIRES_AT nået — Festen er slut');
  for (const s of pio.sockets.sockets.values()) { s.emit('state', { screen: 'ended' }); s.disconnect(true); }
  hio.emit('state', { ended: true });
  hio.disconnectSockets(true);
}, 5000);

pserver.listen(PLAYER_PORT, '0.0.0.0', () => console.log(`Spillere: port ${PLAYER_PORT}`));
// Værtsporten binder kun til localhost, medmindre HOST_BIND siges (Docker sætter 0.0.0.0 og publicerer kun på 127.0.0.1).
hserver.listen(HOST_PORT, env.HOST_BIND || '127.0.0.1', () => console.log(`Storskærm: http://localhost:${HOST_PORT}`));

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { game.stop(); process.exit(0); });
