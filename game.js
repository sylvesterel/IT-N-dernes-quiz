// Spillogik: trin-liste, udledt status og point, holddeling, timer, persistens og visninger.
// Alt om status og point udledes af state.step, så frem/tilbage aldrig giver point to gange.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const REACTIONS = ['🎄', '🔥', '😂', '👏', '🎅'];
const SUBS = ['open', 'closed', 'revealed']; // timeren starter, så snart spørgsmålet vises
const REVEAL_DELAY = 1500;
function seededShuffle(arr, seed) { // samme rækkefølge hver gang (genstart, ←/→), uden at gemme noget
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const LABELS = { swot: ['S', 'W', 'O', 'T'], tows: ['SO', 'ST', 'WO', 'WT'], sipoc: ['S', 'I', 'O', 'C'] };

const rid = (n) => crypto.randomBytes(n).toString('hex');
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

function buildSteps(quiz) {
  const steps = [{ type: 'lobby' }, { type: 'teams' }, { type: 'captains' }]; // teams = fordeling; captains = find kaptajn-telefonen
  const qs = [];
  let standingsN = 0;
  quiz.rounds.forEach((r, ri) => {
    const round = ri + 1;
    const lastRound = ri === quiz.rounds.length - 1;
    steps.push({ type: 'intro', round });
    r.songs.forEach((s, si) => {
      const song = si + 1;
      const addQ = (q) => {
        Object.assign(q, { round, song, r, s, first: steps.length });
        for (const sub of SUBS) steps.push({ type: 'q', round, song, qid: q.id, sub });
        q.last = steps.length - 1;
        qs.push(q);
      };
      if (r.type === 'music' && s.funFact) {
        // Specielt indslag: først spørgsmålet alene, svarene først efter optionsAfterMs (første gang med intro).
        const ffIndex = r.songs.slice(0, si + 1).filter((x) => x.funFact).length;
        const ffCount = r.songs.filter((x) => x.funFact).length;
        // Fun fact: sangen spiller stadig, men spørgsmålet er en sladder-fun-fact. correctAt (0–3) i quiz.json styrer,
        // hvor det rigtige svar står; ellers blandes svarene deterministisk pr. sang.
        const f = s.funFact;
        const opts = Number.isInteger(f.correctAt) ? f.wrong.toSpliced(f.correctAt, 0, f.correct) : seededShuffle([f.correct, ...f.wrong], `r${round}s${song}`);
        addQ({ id: `r${round}s${song}`, kind: 'main', universe: 'funfact', text: f.text, options: opts,
          optionLabels: ['A', 'B', 'C', 'D'], correctIndex: opts.indexOf(f.correct), year: s.year, answerText: f.correct,
          hint: null, hintAfterMs: 0,
          // Tidslinje: readMs kun spørgsmålet → svarene præsenteres ét ad gangen (presentMs imellem) →
          // når det sidste er vist, åbnes for svar i r.seconds, og pointene falder langs en kurve.
          readMs: (r.funFactReadSeconds ?? 5) * 1000,
          presentMs: (r.optionPresentSeconds ?? 2.5) * 1000,
          optionsAfterMs: (r.funFactReadSeconds ?? 5) * 1000 + (opts.length - 1) * (r.optionPresentSeconds ?? 2.5) * 1000,
          durationMs: ((r.funFactReadSeconds ?? 5) + (opts.length - 1) * (r.optionPresentSeconds ?? 2.5) + r.seconds) * 1000,
          segment: { name: r.funFactNames?.[ffIndex - 1] || r.funFactName || 'BABA BUSINESS', index: ffIndex, count: ffCount, first: false } }); // runden har sin egen intro
      } else if (r.type === 'music') {
        const years = [s.year, ...s.wrongYears].sort((a, b) => a - b);
        const universe = s.universe || 'swot';
        addQ({ id: `r${round}s${song}`, kind: 'main', universe, text: 'Hvilket år udkom sangen?', options: years.map(String),
          optionLabels: LABELS[universe] || ['A', 'B', 'C', 'D'], correctIndex: years.indexOf(s.year), year: s.year,
          hint: s.hint ? { topic: s.hint.topic, text: s.hint.text } : null, hintAfterMs: (r.hintAfterSeconds ?? 0) * 1000,
          durationMs: r.seconds * 1000 });
      } else {
        addQ({ id: `r${round}s${song}`, kind: 'year', universe: 'gangster', text: 'Hvilket år udkom sangen?', options: null,
          optionLabels: null, minYear: r.minYear, maxYear: r.maxYear, year: s.year, hint: null, durationMs: r.seconds * 1000 });
      }
      const last = song === r.songs.length;
      if (last ? !lastRound : song % (r.standingsEvery || 1) === 0) steps.push({ type: 'standings', round, n: ++standingsN });
    });
  });
  steps.push({ type: 'final' });
  steps.forEach((st, i) => Object.assign(st, { i, round: st.round ?? null, song: st.song ?? null, qid: st.qid ?? null, sub: st.sub ?? null, n: st.n ?? null }));
  return { steps, qs };
}

// Rundens tema styrer udseende og hemmeligholdelse (ikke rundenummeret): semester | branco | gilli.
const themeOf = (quiz, round) => quiz.rounds[round - 1]?.theme || (quiz.rounds[round - 1]?.type === 'year' ? 'gilli' : 'semester');
const LABEL = { semester: 'Sang', branco: 'Branco', gilli: 'Gilli' };
function buildFlow(steps, quiz) {
  const flow = [];
  for (const st of steps) {
    let node = null;
    if (st.type === 'lobby') node = { kind: 'start', label: 'Lobby', round: null };
    else if (st.type === 'intro') node = { kind: 'gateway', label: quiz.rounds[st.round - 1].title, round: st.round, theme: themeOf(quiz, st.round) };
    else if (st.type === 'q' && st.sub === 'open')
      node = { kind: 'task', label: `${LABEL[themeOf(quiz, st.round)] || 'Sang'} ${st.song}`, round: st.round, theme: themeOf(quiz, st.round) };
    else if (st.type === 'final') node = { kind: 'end', label: 'Finale', round: null };
    if (node) flow.push({ ...node, from: st.i, to: st.i });
    else flow[flow.length - 1].to = st.i;
  }
  return flow;
}

function cleanName(s, max = 20) {
  if (typeof s !== 'string') return null;
  s = s.normalize('NFC').replace(/\p{C}/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/gu, ' ').trim(); // ingen Zalgo-tårne
  const n = [...s].length;
  return n >= 1 && n <= max ? s : null;
}

export function createGame({ quiz, dataDir, maxPlayers = 40, onChange = () => {}, onFx = () => {}, onKick = () => {} }) {
  const { steps, qs } = buildSteps(quiz);
  const qById = Object.fromEntries(qs.map((q) => [q.id, q]));
  const flow = buildFlow(steps, quiz);
  const file = path.join(dataDir, 'state.json');
  fs.mkdirSync(dataDir, { recursive: true });

  const VERSION = 8; // 8: fem Branco-indslag
  const fresh = () => ({ version: VERSION, joinToken: rid(16), step: 0, lobbyLocked: false, teamCount: 0, wantTeams: null, players: {}, captains: {},
    teamNames: {}, answers: {}, timer: null, adjustments: {} });
  let state = fresh();
  if (fs.existsSync(file)) {
    try {
      const old = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (old.version === VERSION) state = { ...fresh(), ...old };
      else { console.log(`state.json er fra version ${old.version} — gemt som kopi, starter et frisk spil`); fs.renameSync(file, `${file}.v${old.version}-${Date.now()}`); }
    } catch (e) { console.error('state.json er ødelagt, gemmer kopi og starter forfra', e); fs.renameSync(file, `${file}.bad-${Date.now()}`); }
  }
  state.step = Math.max(0, Math.min(steps.length - 1, state.step | 0));

  const conn = {};
  let closedAt = Date.now();

  // Skrivninger samles (højst hver 300 ms), så 30 telefoner ikke giver 30 synkrone diskskrivninger; stop() gemmer straks.
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(state));
      fs.renameSync(`${file}.tmp`, file);
    } catch (e) { console.error('Kunne ikke gemme state', e); }
  }
  const changed = () => { saveTimer ??= setTimeout(save, 300); onChange(); };

  const cur = () => steps[state.step];
  const teamIds = () => Array.from({ length: state.teamCount }, (_, i) => i);
  const members = (t) => Object.values(state.players).filter((p) => p.teamId === t);
  const byToken = (tok) => (typeof tok === 'string' && tok.length > 10 ? Object.values(state.players).find((p) => p.token === tok) : undefined) || null;

  function remaining() {
    const t = state.timer;
    if (!t) return 0;
    return t.pausedRemaining != null ? t.pausedRemaining : Math.max(0, t.endsAt - Date.now());
  }
  const startTimer = (q) => {
    const now = Date.now();
    state.timer = { qid: q.id, durationMs: q.durationMs, endsAt: now + q.durationMs, pausedRemaining: null, pausedAt: null,
      hintAt: q.hint ? now + q.hintAfterMs : null, hintSent: false,
      optAt: q.optionsAfterMs ? now + q.optionsAfterMs : null, optSent: false, showSent: false };
  };
  // Fun facts: svarmulighederne skjules, indtil spørgsmålet har stået alene i optionsAfterMs (pause udskyder).
  function optionsInMs(q) {
    const t = state.timer;
    if (!q.optionsAfterMs || !t || t.qid !== q.id || t.optAt == null) return null;
    return Math.max(0, t.optAt - (t.pausedAt ?? Date.now()));
  }
  // Hintet følger timerens egen køretid (pause udskyder det; "alle har svaret"-forkortelsen gør ikke).
  function hintInMs(q) {
    const t = state.timer;
    if (!q.hint || !t || t.qid !== q.id || t.hintAt == null) return null;
    return Math.max(0, t.hintAt - (t.pausedAt ?? Date.now()));
  }

  // Efter genstart: sørg for at en åben/lukket tilstand fortsætter.
  if (cur().sub === 'open' && state.timer?.qid !== cur().qid) startTimer(qById[cur().qid]);
  if (cur().sub !== 'open') state.timer = null;
  save();

  function enter(i, force = false) {
    i = Math.max(0, Math.min(steps.length - 1, i));
    if (i === state.step && !force) return;
    const from = cur();
    const to = steps[i];
    state.step = i;
    state.stepAt = Date.now(); // fælles ur, så storskærm og telefoner kan synkronisere animationer
    if (from.type === 'lobby' && to.type === 'teams') splitTeams();
    if (to.type === 'lobby') state.lobbyLocked = false;
    if (to.sub === 'open') startTimer(qById[to.qid]); else state.timer = null;
    if (to.sub === 'closed') closedAt = Date.now();
    if (to.sub === 'revealed') (state.revealed ??= {})[to.qid] = true; // svar kan aldrig ændres efter facit er vist
    if (to.type === 'q') state.namesFrozen = true;                       // holdnavne låses ved første spørgsmål
    if (to.sub === 'open' && (state.revealed?.[to.qid] || allAnswered(to.qid))) state.timer.endsAt = Date.now(); // ← tilbage: luk straks igen
    changed();
  }

  const allAnswered = (qid) => { const a = state.answers[qid] || {}; const act = teamIds().filter((t) => members(t).length); return act.length > 0 && act.every((t) => a[t]); };

  function splitTeams() {
    const ps = shuffle(Object.values(state.players));
    const k = plannedTeams(ps.length);
    ps.forEach((p, i) => { p.teamId = i % k; }); // round-robin: størrelser afviger højst med 1
    state.teamCount = k;
    state.captains = {};
    state.teamNames = {};
    state.namesFrozen = false;
    state.lobbyLocked = true;
  }

  // Værten vælger antal hold i lobbyen (wantTeams, standard 5). Aldrig flere hold end spillere.
  const wantedTeams = () => Math.min(quiz.teams.length, state.wantTeams ?? 5);
  const plannedTeams = (n) => Math.max(1, Math.min(wantedTeams(), n));

  function smallestTeam() {
    // Tomme hold (alle smidt ud) springes over, så en sen gæst ikke arver et forladt holds point.
    const ids = teamIds().filter((t) => members(t).length);
    if (!ids.length) return 0;
    return ids.reduce((best, t) => (members(t).length < members(best).length ? t : best));
  }

  // ---------- status og point (udledt) ----------
  function status(q) {
    const s = state.step;
    return s < q.first ? 'hidden' : s > q.last ? 'revealed' : steps[s].sub;
  }

  // Gilli-runden: hold der ikke når at svare, "svarer" automatisk helt ved siden af (0 point, men med på tidslinjen).
  const AUTO_YEARS = [1974, 1066, 1492, 1337, 1849, 2099, 1901, 1788];
  function result(q, teamId) {
    const a = state.answers[q.id]?.[teamId];
    const out = { teamId, value: a ? a.value : null, correct: false, diff: null, points: 0, bonus: 0, msLeft: a ? a.msLeft : 0 };
    if (!a) {
      if (q.kind === 'year' && members(teamId).length) {
        out.value = AUTO_YEARS[(q.song * 3 + teamId * 5) % AUTO_YEARS.length]; // deterministisk, så ←/→ giver samme
        out.diff = Math.abs(out.value - q.year);
        out.auto = true;
      }
      return out;
    }
    const r = q.r;
    // Fartbonus over svarvinduet (læse-/præsentationstid tæller ikke); speedCurve > 1 = falder hurtigst i starten.
    const speed = Math.round((r.speedBonus || 0) * Math.min(1, a.msLeft / (q.durationMs - (q.optionsAfterMs || 0))) ** (r.speedCurve || 1));
    if (q.kind === 'main') {
      out.correct = a.value === q.correctIndex;
      if (out.correct) { out.bonus = speed; out.points = r.points + speed; }
    } else {
      out.diff = Math.abs(a.value - q.year);
      out.correct = out.diff === 0;
      const row = r.scoring.find((x) => out.diff <= x.maxDiff);
      out.bonus = out.diff <= r.bonusMaxDiff ? speed : 0;
      out.points = (row ? row.points : 0) + out.bonus;
    }
    return out;
  }

  // Rundepris: på stillingen efter en runde med bestTitle får holdet/holdene med flest point I DEN RUNDE en titel.
  function roundWinners(round) {
    const r = quiz.rounds[round - 1];
    if (!r?.bestTitle) return null;
    const pts = {};
    for (const t of teamIds()) if (members(t).length) pts[t] = 0;
    for (const q of qs) if (q.round === round && status(q) === 'revealed') for (const t in pts) pts[t] += result(q, +t).points;
    const max = Math.max(0, ...Object.values(pts));
    if (!max) return null;
    return { title: r.bestTitle, subtitle: r.bestSubtitle || '', points: max, teamIds: Object.keys(pts).filter((t) => pts[t] === max).map(Number) };
  }
  // Kåringen vises på stillingen efter runden; derefter bærer vinderholdet titlen som et tag (navnet ændres ikke).
  // Stilling efter en runde → den rundes kåring; finalen → sidste rundes kåring (der er ingen stilling efter den).
  const roundAward = () => (cur().type === 'standings' ? roundWinners(cur().round) : cur().type === 'final' ? roundWinners(quiz.rounds.length) : null);
  function tagsOf(teamId) {
    const tags = [];
    quiz.rounds.forEach((r, i) => {
      const last = qs.filter((q) => q.round === i + 1).pop();
      if (r.bestTitle && last && state.step > last.last) { const w = roundWinners(i + 1); if (w?.teamIds.includes(teamId)) tags.push(r.bestTitle); }
    });
    return tags;
  }

  function scores() {
    const s = {};
    for (const t of teamIds()) s[t] = state.adjustments[t] || 0;
    for (const q of qs) if (status(q) === 'revealed') for (const t of teamIds()) s[t] += result(q, t).points;
    return s;
  }

  function history() {
    const out = [];
    const acc = {};
    for (const t of teamIds()) acc[t] = state.adjustments[t] || 0;
    for (let j = 0; j < qs.length; j++) {
      const q = qs[j];
      if (status(q) !== 'revealed') break;
      for (const t of teamIds()) acc[t] += result(q, t).points;
      const nxt = qs[j + 1];
      if (!nxt || nxt.song !== q.song || nxt.round !== q.round)
        out.push({ label: `${LABEL[themeOf(quiz, q.round)] || 'Sang'} ${q.song}`, scores: { ...acc } });
    }
    return out;
  }

  const teamName = (id) => state.teamNames[id] || quiz.teams[id].name;
  const renameOpen = () => state.teamCount > 0 && !state.namesFrozen && state.step < qs[0].first; // indtil første spørgsmål er vist (også efter ←)
  const nameInUse = (name, except) => teamIds().some((t) => t !== except && teamName(t).toLowerCase() === name.toLowerCase());

  function teamsView() {
    const sc = scores();
    return teamIds().map((id) => {
      const cap = state.players[state.captains[id]];
      return { id, name: teamName(id), nameChosen: !!state.teamNames[id], color: quiz.teams[id].color, captainId: cap ? cap.id : null,
        captainName: cap ? cap.name : null, memberIds: members(id).map((p) => p.id), score: sc[id], tags: tagsOf(id) };
    });
  }
  const placeOf = (tv, id) => 1 + tv.filter((t) => t.score > tv[id].score).length;

  function roundView() {
    const st = cur();
    if (!st.round) return null;
    const r = quiz.rounds[st.round - 1];
    const v = { type: r.type, theme: themeOf(quiz, st.round), title: r.title, subtitle: r.subtitle, index: st.round, songCount: r.songs.length, roundCount: quiz.rounds.length };
    // Pointregler (ingen facit) så skærmene kan vise dem uden hårdkodning.
    if (r.type === 'music') Object.assign(v, { seconds: r.seconds, hintAfterSeconds: r.hintAfterSeconds, points: r.points, speedBonus: r.speedBonus });
    if (r.type === 'year') Object.assign(v, { minYear: r.minYear, maxYear: r.maxYear, seconds: r.seconds, scoring: r.scoring, speedBonus: r.speedBonus, bonusMaxDiff: r.bonusMaxDiff });
    return v;
  }

  function qBase(q) {
    const st = status(q);
    const open = st === 'open';
    // Hint: skjult indtil timeren har kørt hintAfterMs; altid synligt efter lukning.
    let hint = null, hintIn = null;
    if (q.hint) {
      const left = open ? hintInMs(q) : 0;
      if (st === 'closed' || st === 'revealed' || (open && left === 0)) hint = { ...q.hint };
      else if (left > 0) hintIn = left; // 0 = hintet kommer, når timeren starter (ingen nedtælling)
    }
    const optIn = open ? optionsInMs(q) : null;
    // Svarmulighederne sendes først efter læsetiden; derefter præsenterer klienterne dem ét ad gangen ud fra optionsInMs/presentMs.
    const optHidden = optIn != null && optIn > (q.optionsAfterMs - (q.readMs ?? q.optionsAfterMs));
    return { id: q.id, kind: q.kind, universe: q.universe, round: q.round, theme: themeOf(quiz, q.round), song: q.song, text: q.text, segment: q.segment ?? null,
      optionsInMs: optIn != null && optIn > 0 ? optIn : null, presentMs: q.presentMs ?? null,
      answerWindowMs: q.durationMs - (q.optionsAfterMs || 0), speedCurve: q.r.speedCurve || 1,
      options: optHidden ? null : q.options || null, optionLabels: q.optionLabels, minYear: q.minYear ?? null, maxYear: q.maxYear ?? null,
      hint, hintInMs: hintIn, status: st,
      durationMs: q.durationMs, remainingMs: open ? remaining() : 0,
      paused: open && state.timer?.pausedRemaining != null };
  }

  const revealBase = (q) => ({ correctIndex: q.correctIndex ?? null, year: q.year, title: q.s.title, artist: q.s.artist, answerText: q.answerText ?? null });

  function hostView() {
    const st = cur();
    const tv = teamsView();
    let question = null;
    if (st.type === 'q') {
      const q = qById[st.qid];
      const answers = state.answers[q.id] || {};
      question = { ...qBase(q), answeredTeamIds: teamIds().filter((t) => answers[t]), reveal: null };
      if (question.status === 'revealed') {
        const results = teamIds().map((t) => result(q, t));
        const rv = { ...revealBase(q), results, closest: [], fastest: null };
        const answered = results.filter((x) => x.value != null && !x.auto);
        if (q.kind === 'year' && answered.length) {
          const min = Math.min(...answered.map((x) => x.diff));
          rv.closest = answered.filter((x) => x.diff === min).map((x) => x.teamId);
          rv.fastest = answered.reduce((a, b) => (b.msLeft > a.msLeft ? b : a)).teamId;
        }
        question.reveal = rv;
      }
    }
    return {
      ended: false,
      step: { ...st }, stepCount: steps.length,
      // Runde 2 er hemmelig, indtil introen nås: ingen titel eller "Gilli"-labels i fremdriften før da.
      flow: flow.map((n) => {
        if (quiz.rounds[n.round - 1]?.secret && st.i < n.from && st.round !== n.round) return { ...n, theme: 'secret', label: n.kind === 'gateway' ? '???' : '?' }; // hemmelig runde (secret: true i quiz.json)
        return qById[steps[n.from]?.qid]?.segment ? { ...n, funfact: true } : n; // Branco-indslag markeres i fremdriften
      }),
      flowIndex: flow.findIndex((n) => st.i >= n.from && st.i <= n.to),
      stepMs: Date.now() - (state.stepAt || Date.now()),
      lobbyLocked: state.lobbyLocked,
      teamsWanted: wantedTeams(), teamsPlanned: plannedTeams(Object.keys(state.players).length), teamsMax: quiz.teams.length,
      players: Object.values(state.players).map((p) => ({ id: p.id, name: p.name, teamId: p.teamId, connected: (conn[p.id] || 0) > 0 })),
      teams: tv,
      history: history(),
      round: roundView(),
      question,
      award: roundAward(),
      final: st.type === 'final'
        ? { podium: [...tv].sort((a, b) => b.score - a.score).map((t) => ({ teamId: t.id, score: t.score, place: placeOf(tv, t.id) })) }
        : null,
    };
  }

  // Alt undtagen `me` afhænger kun af hold + kaptajn-status, så broadcast genbruger visningen via `cache` (en Map pr. broadcast).
  function playerView(token, cache) {
    const p = byToken(token);
    if (!p) return { screen: 'unknown' };
    const t = p.teamId != null && p.teamId < state.teamCount ? p.teamId : null;
    const isCaptain = t != null && state.captains[t] === p.id;
    const key = `${t}:${isCaptain}`;
    let v = cache?.get(key);
    if (!v) { v = teamPlayerView(t, isCaptain); cache?.set(key, v); }
    return { ...v, me: { id: p.id, name: p.name, teamId: t, isCaptain } };
  }
  function teamPlayerView(t, isCaptain) {
    const st = cur();
    const tv = teamsView();
    const team = t == null ? null : { ...tv[t], canRename: isCaptain && renameOpen(), place: placeOf(tv, t), teamCount: tv.length, memberNames: members(t).map((m) => m.name) };
    if (team) delete team.memberIds;
    const questions = qs.filter((q) => status(q) !== 'hidden').map((q) => {
      const v = qBase(q);
      v.hint = null; v.hintInMs = null; // hintet vises kun på storskærmen (telefonen skal ikke stjæle fokus)
      const a = t == null ? null : state.answers[q.id]?.[t];
      v.answer = a ? { value: a.value, msLeft: a.msLeft } : null;
      v.reveal = null;
      if (v.status === 'revealed') {
        const r = t == null ? { correct: false, diff: null, points: 0, bonus: 0 } : result(q, t);
        v.reveal = { ...revealBase(q), correct: r.correct, diff: r.diff, points: r.points, bonus: r.bonus, value: r.value ?? null, auto: !!r.auto };
      }
      return v;
    });
    return {
      screen: 'play',
      serverNow: Date.now(),
      team,
      nameSuggestions: quiz.teams.map((x) => x.name).filter((n) => !nameInUse(n, t ?? -1)), // eget standardnavn tæller som ledigt
      stepMs: Date.now() - (state.stepAt || Date.now()),
      lobbyLocked: state.lobbyLocked,
      step: { ...st },
      round: roundView(),
      liveQid: st.qid,
      questions,
      award: (() => { const a = roundAward(); return a ? { ...a, mine: t != null && a.teamIds.includes(t) } : null; })(),
      final: st.type === 'final' && team ? { place: team.place, teamCount: team.teamCount, score: team.score } : null,
    };
  }

  // ---------- spillerhandlinger ----------
  function join(rawName) {
    let name = cleanName(rawName);
    if (!name) return { error: 'name' };
    if (state.lobbyLocked) return { error: 'locked' };
    if (Object.keys(state.players).length >= maxPlayers) return { error: 'full' };
    const taken = (n) => Object.values(state.players).some((p) => p.name.toLowerCase() === n.toLowerCase());
    if (taken(name)) {
      const base = name;
      for (let n = 2; taken(name); n++) name = [...base].slice(0, 20 - ` ${n}`.length).join('').trimEnd() + ` ${n}`;
    }
    const p = { id: rid(6), token: rid(24), name, teamId: null, joinedAt: Date.now() };
    if (state.teamCount > 0) p.teamId = smallestTeam();
    state.players[p.id] = p;
    onFx({ type: 'joined', name: p.name });
    changed();
    return { token: p.token };
  }

  function claimCaptain(token) {
    const p = byToken(token);
    if (!p) return { error: 'unknown' };
    if (p.teamId == null) return { error: 'noteam' };
    if (['lobby', 'teams'].includes(cur().type)) return { error: 'early' }; // først når værten har åbnet kaptajn-trinnet
    const c = state.captains[p.teamId];
    if (c === p.id) return {};
    if (c && state.players[c]) return { error: 'taken' };
    state.captains[p.teamId] = p.id;
    onFx({ type: 'captain', teamId: p.teamId, name: p.name });
    changed();
    return {};
  }

  function renameTeam(token, raw) {
    const p = byToken(token);
    if (!p) return { error: 'unknown' };
    if (p.teamId == null || state.captains[p.teamId] !== p.id) return { error: 'notcaptain' };
    if (!renameOpen()) return { error: 'late' };
    const name = cleanName(raw, 24);
    if (!name) return { error: 'name' };
    if (nameInUse(name, p.teamId)) return { error: 'taken' };
    if (state.teamNames[p.teamId] === name) return {}; // samme navn igen: ingen fx-spam på storskærmen
    state.teamNames[p.teamId] = name;
    onFx({ type: 'teamname', teamId: p.teamId, name });
    changed();
    return {};
  }

  function answer(token, qid, value) {
    const p = byToken(token);
    if (!p) return { error: 'unknown' };
    const st = cur();
    if (st.qid !== qid || st.sub !== 'open' || !state.timer || state.timer.pausedRemaining != null || remaining() <= 0 || state.revealed?.[qid]) return { error: 'closed' };
    if (p.teamId == null || state.captains[p.teamId] !== p.id) return { error: 'notcaptain' };
    const q = qById[qid];
    if ((optionsInMs(q) ?? 0) > 0) return { error: 'closed' }; // svarene er ikke vist endnu
    const ok = Number.isInteger(value) && (q.kind === 'year' ? value >= 0 && value <= 9999 : value >= 0 && value < q.options.length) // runde 2: ethvert 4-cifret tal;
    if (!ok) return { error: 'value' };
    (state.answers[qid] ??= {})[p.teamId] = { value, msLeft: remaining(), at: Date.now() };
    if (allAnswered(qid)) state.timer.endsAt = Date.now(); // alle hold har svaret → tick lukker og afslører straks
    onFx({ type: 'answered', teamId: p.teamId });
    changed();
    return {};
  }

  function react(token, emoji) {
    const p = byToken(token);
    if (!p) return { error: 'unknown' };
    if (!Number.isInteger(emoji) || !REACTIONS[emoji]) return { error: 'value' };
    onFx({ type: 'react', teamId: p.teamId, emoji: REACTIONS[emoji] });
    return {};
  }

  // ---------- værtskommandoer ----------
  function cmd(c) {
    if (!c || typeof c !== 'object') return;
    const st = cur();
    const validTeam = Number.isInteger(c.teamId) && c.teamId >= 0 && c.teamId < state.teamCount;
    switch (c.type) {
      case 'next':
        return enter(state.step + 1);
      case 'setTeams': // kun i lobbyen: antal hold, før de deles
        if (st.type !== 'lobby' || !Number.isInteger(c.n) || c.n < 2 || c.n > quiz.teams.length) return;
        state.wantTeams = c.n;
        return changed();
      case 'back': {
        // Fra et spørgsmål: gå til trinnet FØR spørgsmålet (et afsløret spørgsmål kan ikke genåbnes for svar).
        const i = st.type === 'q' ? qById[st.qid].first - 1 : state.step - 1;
        return enter(i);
      }
      case 'pause': {
        const t = state.timer;
        if (st.sub !== 'open' || !t) return;
        const now = Date.now();
        if (t.pausedRemaining != null) {
          t.endsAt = now + t.pausedRemaining;
          if (t.hintAt != null && t.pausedAt != null) t.hintAt += now - t.pausedAt;
          if (t.optAt != null && t.pausedAt != null) t.optAt += now - t.pausedAt;
          t.pausedRemaining = null; t.pausedAt = null;
        } else { t.pausedRemaining = remaining(); t.pausedAt = now; }
        return changed();
      }
      case 'restart':
        if (st.type !== 'q' || st.sub === 'revealed') return; // R efter afsløring ville slette givne point
        delete state.answers[st.qid];
        delete state.revealed?.[st.qid];
        return enter(qById[st.qid].first, true);
      case 'resetTeamName': // vært: fjern et upassende holdnavn (holdet får standardnavnet igen)
        if (!validTeam) return;
        delete state.teamNames[c.teamId];
        return changed();
      case 'adjust':
        if (!validTeam || ![100, -100].includes(c.delta)) return;
        state.adjustments[c.teamId] = (state.adjustments[c.teamId] || 0) + c.delta;
        return changed();
      case 'resetCaptain':
        if (!validTeam) return;
        delete state.captains[c.teamId];
        return changed();
      case 'kick': {
        const p = typeof c.playerId === 'string' && Object.hasOwn(state.players, c.playerId) ? state.players[c.playerId] : null;
        if (!p) return;
        delete state.players[p.id];
        for (const t of Object.keys(state.captains)) if (state.captains[t] === p.id) delete state.captains[t];
        onKick(p.id);
        return changed();
      }
      case 'toggleLock':
        state.lobbyLocked = !state.lobbyLocked;
        return changed();
      case 'rotateKey': // nyt join-token: gamle QR-links virker ikke længere, spillere der er med beholder pladsen
        state.joinToken = rid(16);
        return changed();
    }
  }

  function setConnected(id, d) {
    conn[id] = Math.max(0, (conn[id] || 0) + d);
    onChange();
  }

  const tick = setInterval(() => {
    try {
      const st = cur();
      const t = state.timer;
      if (st.sub === 'open' && t && t.pausedRemaining == null && remaining() <= 0) enter(state.step + 1);
      else if (st.sub === 'open' && t && !t.hintSent && hintInMs(qById[st.qid]) === 0) { t.hintSent = true; changed(); }
      else if (st.sub === 'open' && t && !t.showSent && qById[st.qid].readMs != null && optionsInMs(qById[st.qid]) <= qById[st.qid].optionsAfterMs - qById[st.qid].readMs) { t.showSent = true; changed(); } // svarene præsenteres
      else if (st.sub === 'open' && t && !t.optSent && optionsInMs(qById[st.qid]) === 0) { t.optSent = true; changed(); } // der kan svares
      else if (st.sub === 'closed' && Date.now() - closedAt >= REVEAL_DELAY) enter(state.step + 1);
    } catch (e) { console.error('tick', e); }
  }, 250);

  return {
    joinToken: () => state.joinToken,
    playerByToken: byToken,
    hostView, playerView, join, claimCaptain, renameTeam, answer, react, cmd, setConnected,
    stop: () => { clearInterval(tick); save(); },
  };
}
