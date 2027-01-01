// Draft Hoops — the league screen for a TV or a laptop. It only shows. With ?league=CODE it reads a league several people
// play in (no sign-in; the server has already taken out everything private). With no code it shows the league kept on this device.
import { standings, coached } from '../engine/season.mjs';
import { seasonStats, onClock } from '../engine/league.mjs';
import { RULES, overall, playGame, useSport } from '../engine/game.mjs';
import '../engine/football.mjs'; import '../engine/soccer.mjs'; import '../engine/diamond.mjs'; import '../engine/volleyball.mjs';
import { LENS, textIn } from '../lens.js';
import { art, colorOf, faceUrl, kindOf, plusOf, coachUrl, MAP, COURT, TEAM_COLORS, fillQr, FIELDS, GROUND } from '../looks.js';

const $ = (s) => document.querySelector(s), esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const code = (new URLSearchParams(location.search).get('league') || '').toUpperCase();
let L = null, members = [], version = -1, turn = 0, shown = '', problem = '', rawSeen = null;
const team = (id) => L.teams.find((t) => t.id === id);
// The sport on this screen. A league with several shows the one named in the address (?sport=), else one that is drafting, else its first.
const wantSport = new URLSearchParams(location.search).get('sport');
function pickSport() { if (!L) return; const R = L, more = R.more || {}, id = wantSport && (more[wantSport] || (R.sport || 'hoops') === wantSport) ? wantSport : Object.keys(more).find((k) => more[k].phase === 'draft' && R.phase !== 'draft');
  if (id && more[id]) L = { ...more[id], name: R.name }; useSport(L.sport); }
const X = () => (L?.sport && LENS[L.sport]) || null;
const field = () => `<div class="lcourt" style="${L.sport ? `background:${GROUND[L.sport]}` : ''}">${FIELDS[L.sport || 'hoops']}`;
const owner = (t) => members.find((m) => m.team_id === t.id)?.name || (t.human ? t.owner : t.you ? 'You' : 'Computer');
const all = () => L.teams.flatMap((t) => t.athletes.map((a) => ({ a, t })));
const face = (a, t, px) => `<img class="face" src="${faceUrl(a, 240, colorOf(t))}" width="${px}" height="${px}" alt="">`;
const joinLink = () => 'https://jivelife.bestlifeventures.com/hoops/?league=' + code;
const joinBig = () => `<div class="big join"><div><div class="k">Join this league</div><div class="code">${esc(code)}</div><div class="o">Scan with your phone's camera, or open jivelife.bestlifeventures.com/hoops and type the code.</div></div><div class="qr" data-qr="${joinLink()}" role="img" aria-label="QR code to join this league"></div></div>`;
const isHuman = (t) => members.some((m) => m.team_id === t.id) || !!t.human || !!t.you;
const ord = (n) => n + (['st', 'nd', 'rd'][n - 1] || 'th');
const per = (n, g) => (g ? (n / g).toFixed(1) : '0.0');

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('#stage').style.transform = `translate(-50%,-50%) scale(${s})`; }
addEventListener('resize', fit); fit();

async function load() {
  try {
    if (code) { const r = await fetch('/api/hoops/show?code=' + code), d = await r.json(); if (!r.ok) throw new Error(d.error || 'That league could not be shown.'); if (d.version !== version) { L = d.state; L.name = d.name; members = d.members || []; version = d.version; shown = ''; pickSport(); } problem = ''; }
    else { const raw = localStorage.getItem('draft-hoops-league-v1'); if (raw !== rawSeen) { rawSeen = raw; L = raw ? JSON.parse(raw) : null; shown = ''; version = raw ? raw.length : -1; pickSport(); } if (!L) problem = 'No league on this device yet. Start one on your phone, or open this page with a league code.'; }
  } catch (e) { problem = e.message; }
  notice(); draw();
}

// ---------- moments and the live game (Miles 2026-12-30: the TV is the broadcast) ----------
// The TV compares each look at the league with the one before. One new pick, a trade going through or a title takes over the
// screen for a few seconds; one new round of games plays the game a person is in, on the court, before the scores show.
let seen = null, LIVE = null, momentT = null, loading = null, pin = null, pinPhase = '', screens = 1;
const setPin = (v) => { pin = v; pinPhase = L?.phase || ''; shown = ''; draw(); };
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-pin]'); if (b) setPin(b.dataset.pin === 'auto' ? null : +b.dataset.pin); });
document.addEventListener('keydown', (e) => { if (e.target?.tagName === 'INPUT' || !L) return; const at = pin ?? -1;
  if (e.key === 'ArrowRight') setPin(at + 1 >= screens ? 0 : at + 1); else if (e.key === 'ArrowLeft') setPin(at <= 0 ? screens - 1 : at - 1); else if (e.key === 'Escape' || e.key === 'a' || e.key === 'A' || e.key === '0') setPin(null); });
const holding = (c) => L.teams.flatMap((x) => [...x.athletes, x.coach, x.region, ...x.rules]).find((y) => y && y.id === c);
function moment(kicker, title, sub, img = '', color = '131a2b') {
  const el = $('#moment'); el.innerHTML = `<div class="mo" style="--c:#${color}">${img}<div class="k">${esc(kicker)}</div><b>${esc(title)}</b><span>${esc(sub)}</span></div>`;
  el.hidden = false; el.firstChild.style.animation = 'none'; void el.offsetWidth; el.firstChild.style.animation = '';
  clearTimeout(momentT); momentT = setTimeout(() => { el.hidden = true; }, 6500);
}
// An athlete picked (Miles 2026-12-30: "a cool player visual animation when picked"): the pick number slams in, the card
// flips over under a sweep of light, the name rises a letter at a time and the six numbers fill. A rookie nobody has looked at
// shows no numbers: those are private until a season is played.
const WORDS = { scoring: 'Scoring', playmaking: 'Playmaking', defense: 'Defense', rebounding: 'Rebounding', athleticism: 'Athleticism', iq: 'IQ' };
function pickReveal(c, t, n) {
  const el = $('#moment'), col = colorOf(t), kn = c.known !== false, parts = c.name.split(' '), first = parts.slice(0, -1).join(' '), last = parts[parts.length - 1];
  let k = 0; const rise = (w) => [...w].map((ch) => `<i style="animation-delay:${1150 + k++ * 38}ms">${ch === ' ' ? '&nbsp;' : esc(ch)}</i>`).join('');
  el.innerHTML = `<div class="pk" style="--c:#${col}"><div class="pk-rays"></div><div class="pk-flash"></div>
    ${Array.from({ length: 16 }, (_, i) => `<u class="pk-dot" style="--a:${(i * 22.5 + 8) % 360}deg;--d:${520 + (i % 4) * 110}px;animation-delay:${900 + (i % 5) * 40}ms"></u>`).join('')}
    <div class="pk-no"><small>Pick</small><b>${n}</b></div>
    <div class="pk-card"><div class="pk-face"><img src="${faceUrl(c, 346, col)}" alt=""><div class="pk-shine"></div></div><div class="pk-team"><b>${esc(t.name)}</b>${isHuman(t) ? `<span>${esc(owner(t))}</span>` : ''}</div></div>
    <div class="pk-info"><div class="pk-k">${esc(kindOf(c))} · age ${c.age}${c.rookie ? ' <em>Rookie</em>' : ''}</div>
      <h2>${first ? `<span>${rise(first)}</span>` : ''}<span class="l">${rise(last)}</span></h2>
      ${kn ? `<div class="pk-ovr"><b class="num" data-to="${overall(c)}">0</b><span>overall</span></div><div class="pk-bars">${Object.keys(WORDS).map((a, i) => `<div style="--a:#${TEAM_COLORS[a]}"><span>${WORDS[a]}</span><s><u style="width:${Math.max(6, Math.min(100, (c[a] - 40) / 0.6))}%;animation-delay:${1900 + i * 90}ms"></u></s><b class="num">${c[a]}</b></div>`).join('')}</div>`
        : '<div class="pk-hid">Not scouted yet. The numbers show after a season.</div>'}</div></div>`;
  el.hidden = false;
  const o = el.querySelector('[data-to]'); if (o) { const to = +o.dataset.to, t0 = performance.now() + 1700; const step = (now) => { const p = Math.max(0, Math.min(1, (now - t0) / 900)); o.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1 && !el.hidden) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  clearTimeout(momentT); momentT = setTimeout(() => { el.firstChild?.classList.add('out'); momentT = setTimeout(() => { el.hidden = true; }, 450); }, 8200);
}
function notice() {
  if (!L) return;
  const fin = L.po?.champion && (L.po.history?.[L.po.history.length - 1] || [])[0], champ = L.po?.champion && !(fin && hidPair(fin.home, fin.away)) ? (typeof L.po.champion === 'object' ? L.po.champion.id : L.po.champion) : '';   // no champion on screen before the final has been shown
  const now = { key: code + ':' + (L.name || ''), season: L.season, phase: L.phase, book: (L.book || []).length, taken: (L.taken || []).length, done: (L.offers || []).filter((o) => o.status === 'done').length, games: (L.games || []).length, champ };
  const was = seen; seen = now; if (!was || was.key !== now.key) { seenPo = new Set(Object.values(L.po?.games || {}).flat().filter((g) => g.po).map((g) => g.po.round + '|' + g.po.pair)); return; }
  if (L.phase !== 'playoffs') seenPo = new Set();
  if (now.book > was.book) { const y = L.book[now.book - 1], a = y.awards?.[0]; if (a) return moment(`${a.name} · season ${y.season}`, a.who, `${a.team} · ${a.line}`); }
  if (was.phase === 'lottery' && now.phase === 'draft') { const t = team(L.draft?.order?.[0]); if (t) return moment('The lottery · season ' + L.season, t.name, 'picks first' + (isHuman(t) ? ' · ' + owner(t) : ''), t.region ? `<img class="wide" src="${art(t.region.name, 'f_auto,q_auto,w_720,c_limit')}" alt="">` : '', colorOf(t)); }
  if (was.season !== now.season) return;
  if (now.champ && now.champ !== was.champ) { const t = team(now.champ); if (t) return moment('Champions · season ' + L.season, t.name, isHuman(t) ? owner(t) : '', t.region ? `<img class="wide" src="${art(t.region.name, 'f_auto,q_auto,w_720,c_limit')}" alt="">` : '', colorOf(t)); }
  if (now.done > was.done) { const o = [...L.offers].reverse().find((x) => x.status === 'done'), A = team(o.from), B = team(o.to); if (A && B) return moment('Trade', `${A.name} ↔ ${B.name}`, `${A.name} gives ${(o.giveNames || []).join(', ') || 'nothing'} · ${B.name} gives ${(o.getNames || []).join(', ') || 'nothing'}`); }
  const picks = now.taken - was.taken;
  if (picks > 0 && picks <= 12) { const x = [...L.taken.slice(was.taken)].reverse().find((y) => { const T = team(y.team); return T && isHuman(T); }), c = x && holding(x.id), t = x && team(x.team);   // a real manager's pick takes the screen; a computer franchise's shows in Last picks and on the board
    if (c && t && c.kind === 'athlete') return pickReveal(c, t, L.taken.indexOf(x) + 1); if (c && t) return moment(`Pick ${L.taken.indexOf(x) + 1} · ${t.name}`, c.name, `${c.kind === 'athlete' ? kindOf(c) + ' · age ' + c.age : c.kind === 'coach' ? 'Head coach' : c.kind === 'region' ? 'Region' : 'House rule'}${isHuman(t) ? ' · ' + owner(t) : ''}`, c.kind === 'athlete' ? `<img src="${faceUrl(c, 240, colorOf(t))}" alt="">` : c.kind === 'coach' ? `<img src="${coachUrl(c, 240, colorOf(t))}" alt="">` : c.kind === 'region' ? `<img class="wide" src="${art(c.name, 'f_auto,q_auto,w_720,c_limit')}" alt="">` : '', colorOf(t)); }
  // the playoffs: when a real manager's round is played, its deciding game plays on the court
  if (L.phase === 'playoffs' && !LIVE && !code) { const all = Object.values(L.po?.games || {}).flat().filter((g) => g.po), key = (g) => g.po.round + '|' + g.po.pair, last = {}; for (const g of all) if (!last[key(g)] || g.po.game > last[key(g)].po.game) last[key(g)] = g;
    const fresh = Object.entries(last).filter(([k]) => !seenPo.has(k)); for (const [k] of fresh) seenPo.add(k);
    if (fresh.length && fresh.length <= 4) { const q = fresh.map(([, g]) => g); liveQueue = q.slice(1); liveAfter = null; if (!startLive(q[0])) liveNext(); return; } }
  const fresh = now.games - was.games;
  if (L.phase === 'season' && fresh > 0 && fresh <= L.teams.length / 2 && !LIVE) { const games = L.games.slice(-fresh).filter((x) => isHuman(team(x.home)) || isHuman(team(x.away))).sort((p, q) => (+isHuman(team(q.home)) + +isHuman(team(q.away))) - (+isHuman(team(p.home)) + +isHuman(team(p.away))));
    liveQueue = games.slice(1); liveAfter = upsetIn(games, null); if (!games.length || !startLive(games[0])) { const f = liveAfter; liveAfter = null; liveQueue = []; f?.(); } }
}
// An upset: after eight games, a team in the bottom four beats one in the top three. Records are read as they stood before the game.
function upsetIn(games, not) {
  if (L.round < 9) return null;
  const rec = Object.fromEntries(L.teams.map((t) => [t.id, { w: t.w, l: t.l }]));
  for (const g of games) { const w = g.won === 'home' ? g.home : g.away, l = g.won === 'home' ? g.away : g.home; if (rec[w]) rec[w].w--; if (rec[l]) rec[l].l--; }
  const rank = L.teams.map((t) => t.id).sort((a, b) => rec[b].w - rec[a].w || rec[a].l - rec[b].l), n = rank.length;
  const g = games.find((x) => { const w = x.won === 'home' ? x.home : x.away, l = x.won === 'home' ? x.away : x.home; return x !== not && rank.indexOf(w) >= n - 4 && rank.indexOf(l) <= 2; }); if (!g) return null;
  const W = team(g.won === 'home' ? g.home : g.away), Lo = team(g.won === 'home' ? g.away : g.home), s = [...g.score].sort((a, b) => b - a);
  return () => moment('Upset', `${W.name} ${s[0]}, ${Lo.name} ${s[1]}`, `${W.name} were ${rec[W.id].w}–${rec[W.id].l}. ${Lo.name} were ${rec[Lo.id].w}–${rec[Lo.id].l}.`, '', colorOf(W));
}
// One game at a time; when several real managers played different games this round, each plays in turn.
let liveQueue = [], liveAfter = null, seenPo = new Set();
function liveNext() { while (liveQueue.length) if (startLive(liveQueue.shift())) return; const f = liveAfter; liveAfter = null; f?.(); }
// What both fives did, the way the phone's Stats view shows it (Miles 2026-12-30: "their stats should show up like as if I clicked the stats tab").
function statsPanel(S) {
  const tbl = (T, five, n) => `<div class="stt" style="--c:#${colorOf(T)};animation-delay:${n * 120}ms"><h3>${esc(T.name)} <span>${S.score[n]}</span></h3><div class="str hd"><span></span>${['Pts', 'Ast', 'Reb', 'Stl', 'Blk', 'TO'].map((x) => `<b>${x}</b>`).join('')}</div>${[...five].sort((x, y) => (S.stat[y.id]?.pts || 0) - (S.stat[x.id]?.pts || 0)).map((x) => { const s = S.stat[x.id] || {}; return `<div class="str"><span><img src="${faceUrl(x, 96, colorOf(T))}" alt="">${esc(x.name)}</span>${['pts', 'ast', 'reb', 'stl', 'blk', 'to'].map((k) => `<b class="num">${s[k] ?? 0}</b>`).join('')}</div>`; }).join('')}</div>`;
  return `<div class="sts">${tbl(S.h, S.fives[0], 0)}${tbl(S.a, S.fives[1], 1)}</div>`;
}
let liveRun = 0;
function startLive(g, opt = {}) {
  if (!g?.fives || !g.setting) return null;
  try { const h = team(g.home), a = team(g.away), five = (t, ids) => coached(t, ids.map((id) => t.athletes.find((x) => x.id === id)).filter(Boolean));
    const full = playGame(five(h, g.fives[0]), five(a, g.fives[1]), g.setting, g.seed, { log: true }), end = full.plays[full.plays.length - 1]?.score;
    if (!end || end[0] !== g.score[0] || end[1] !== g.score[1]) return null;   // the fives have changed since: never show a different game
    const faces = {}; for (const [T, ids] of [[h, g.fives[0]], [a, g.fives[1]]]) for (const id of ids) { const x = T.athletes.find((y) => y.id === id); if (x) faces[x.name] = faceUrl(x, 240, colorOf(T)); }
    const moments = full.plays.filter(X()?.moments || ((p) => p.ev !== 'miss' && p.ev !== 'dreb')), run = ++liveRun;
    LIVE = { key: g.seed + ':' + g.home, h, a, plays: moments, i: Math.min(opt.i || 0, moments.length), done: false, faces, po: g.po || null, ms: opt.ms || 520, paused: !!opt.paused, fives: [five(h, g.fives[0]), five(a, g.fives[1])], stat: full.stat, score: end };
    // one run at a time: a newer start (the organizer changed speed, paused, or picked another game) retires the older one
    const step = () => { if (!LIVE || run !== liveRun || LIVE.paused) return;
      if (LIVE.i >= LIVE.plays.length) { LIVE.done = true; draw(); setTimeout(() => { if (!LIVE || run !== liveRun) return; LIVE.stats = true; draw(); setTimeout(() => { if (run !== liveRun) return; LIVE = null; shown = ''; draw(); liveNext(); }, 20000); }, 6000); return; }
      LIVE.i++; draw(); setTimeout(step, LIVE.ms); };
    draw(); setTimeout(step, opt.i ? LIVE.ms : 1800); return g;
  } catch { LIVE = null; return null; }
}
// Watched together: the organizer taps through a playoff game on their phone, and this screen shows the same possession.
let TOG = null, togSeen = '', togDone = '', sound = false, tvDone = new Set();
// Held back until shown: in a league with a code, the round just played keeps a real manager's score off this screen until the organizer has played it to the end.
const hidPair = (home, away) => { if (!code || L?.phase !== 'playoffs') return false; const all = Object.values(L.po?.games || {}).flat().filter((g) => g.po); if (!all.length) return false; const r = Math.max(...all.map((g) => g.po.round)), g = all.filter((x) => x.po.round === r && x.po.pair === home + ':' + away).sort((x, y) => y.po.game - x.po.game)[0]; return !!g && !tvDone.has(g.seed + ':' + g.home); }; const tvAudio = new Audio();
// A browser only plays sound after someone has pressed something on the page: the Sound button is that press.
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-sound]')) return; sound = !sound; if (sound) { tvAudio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; tvAudio.play().catch(() => {}); } shown = ''; draw(); });
async function tvSay(sig, still = () => togSeen === sig) { if (!sound) return; for (let n = 0; n < 6; n++) { try { const r = await fetch('/api/hoops/say?code=' + code + '&sig=' + encodeURIComponent(sig)); if (r.ok) { if (!still()) return; tvAudio.src = URL.createObjectURL(await r.blob()); tvAudio.play().catch(() => {}); return; } } catch { /* not ready yet */ } await new Promise((ok) => setTimeout(ok, 450)); } }
async function togPoll() {
  if (!code || !L || L.phase !== 'playoffs') { if (TOG) { TOG = null; shown = ''; draw(); } return; }
  try { const d = await (await fetch('/api/hoops/live?code=' + code)).json(), cur = d.cur; const n0 = tvDone.size; for (const k of d.done || []) tvDone.add(k); if (tvDone.size !== n0 && !TOG) { shown = ''; notice(); draw(); } if (!cur?.key) return;
    if (cur.m === 'w') {   // the organizer is on Watch: this screen plays the same moments, from where they are, at their speed
      const wsig = [cur.key, 'w', cur.sp, cur.p ? 0 : 1, cur.k >= cur.n ? 'e' : '', cur.p ? cur.k : ''].join(':'); if (wsig === togSeen) return; const firstW = !togSeen; togSeen = wsig; if ((firstW && (d.age ?? 0) > 180000) || togDone === cur.key) return;
      const g = Object.values(L.po?.games || {}).flat().find((x) => x.seed + ':' + x.home === cur.key); if (!g) return; const sp = cur.sp || 1, ms = 1500 / sp, at = cur.p || cur.k >= cur.n ? cur.k : cur.k + Math.floor((d.age ?? 0) / ms);
      if (LIVE?.key === cur.key && LIVE.stats) return; TOG = null; liveQueue = []; liveAfter = null; if (cur.k >= cur.n) togDone = cur.key;
      startLive(g, { i: Math.max(at, cur.k >= cur.n ? 1e9 : 0), ms, paused: !!cur.p }); return; }
    const sig = cur.key + ':' + cur.k; if (sig === togSeen) { if (TOG && (d.age ?? 0) > 180000 && TOG.k < TOG.list.length) { TOG = null; shown = ''; draw(); } return; }
    const first = !togSeen; togSeen = sig; if ((first && (d.age ?? 0) > 180000) || togDone === cur.key) return;
    if (!TOG || TOG.key !== cur.key) { const g = Object.values(L.po?.games || {}).flat().find((x) => x.seed + ':' + x.home === cur.key); if (!g) return;
      const h = team(g.home), a = team(g.away), five = (T, ids) => coached(T, ids.map((id) => T.athletes.find((x) => x.id === id)).filter(Boolean)), full = playGame(five(h, g.fives[0]), five(a, g.fives[1]), g.setting, g.seed, { log: true });
      const poss = []; for (const p of full.plays) (poss[p.pos - 1] ||= { pos: p.pos, side: p.side, ev: [] }).ev.push(p);
      const faces = {}; for (const [T, ids] of [[h, g.fives[0]], [a, g.fives[1]]]) for (const id of ids) { const x = T.athletes.find((y) => y.id === id); if (x) faces[x.name] = faceUrl(x, 240, colorOf(T)); }
      TOG = { key: cur.key, h, a, list: poss.filter(Boolean), k: 0, faces, po: g.po, fives: [five(h, g.fives[0]), five(a, g.fives[1])], stat: full.stat }; }
    TOG.k = Math.min(cur.k, TOG.list.length); LIVE = null; liveRun++; draw(); if (cur.v === 'tv' && cur.k > 0) tvSay(sig);
    // the end: the final score for a moment, then both fives' stats, then back to the league
    if (TOG.k >= TOG.list.length) { const key = TOG.key, S = { key, h: TOG.h, a: TOG.a, fives: TOG.fives, stat: TOG.stat, score: TOG.list[TOG.list.length - 1].ev.slice(-1)[0].score, po: TOG.po };
      setTimeout(() => { if (TOG?.key !== key) return; togDone = key; TOG = null; const run = ++liveRun; LIVE = { ...S, plays: [], i: 0, done: true, stats: true, faces: {} }; shown = ''; draw(); setTimeout(() => { if (run !== liveRun) return; LIVE = null; shown = ''; draw(); }, 20000); }, 8000); }
  } catch { /* try again in a moment */ }
}
setInterval(togPoll, 900);
function togPanel() {
  const { h, a, list, k, faces } = TOG, cur = list[k - 1], prev = list[k - 2], sc = cur ? cur.ev[cur.ev.length - 1].score : [0, 0], was = prev ? prev.ev[prev.ev.length - 1].score : [0, 0], cols = [colorOf(h), colorOf(a)], T = [h, a], done = k >= list.length;
  const line = (p) => { const kick = { steal: 'Steal', block: 'Block', reb: 'Rebound', miss: 'Miss', dreb: 'Rebound', score: 'Score', ...(X()?.kick || {}) }[p.ev] || '', small = X()?.kick?.[p.ev] ? X().small(p) : p.ev === 'score' ? (p.other ? `assist ${p.other}` : '') : p.ev === 'steal' ? `from ${p.other}` : p.ev === 'block' ? `on ${p.other}` : p.ev === 'reb' ? 'second try' : p.ev === 'miss' ? `rebound ${p.other}` : p.ev === 'dreb' ? 'takes it back' : '', good = ['steal', 'block', 'miss', 'dreb', ...(X()?.forDefense || [])].includes(p.ev) ? 1 - p.side : p.side;
    return `<div class="tl">${faces[p.who] ? `<img src="${faces[p.who]}" alt="">` : '<i></i>'}<div><div class="lk" style="color:#${cols[good]}">${kick}</div><div class="ln">${esc(p.who || p.text)}${p.ev === 'score' ? ` <span style="color:#${cols[p.side]}">${p.pts} points</span>` : ''}</div>${small ? `<div class="ls">${esc(small)}</div>` : ''}</div></div>`; };
  const side = (n) => `<div class="lt ${n ? 'rt' : ''} ${cur && cur.side === n && !done ? 'has' : ''}" style="--c:#${cols[n]}"><i style="background:#${cols[n]}"></i><div><b>${esc(T[n].name)}</b><small>${cur && cur.side === n && !done ? 'has the ball' : esc(isHuman(T[n]) ? owner(T[n]) : T[n].region?.name || '')}</small></div></div>`;
  return `<div class="live"><div class="lsb">${side(0)}<div class="lsc num"><span class="${sc[0] > was[0] ? 'up' : ''}">${sc[0]}</span><em>${done ? 'Final' : cur ? `${cur.pos} of ${list[list.length - 1].pos}` : 'Tip-off'}</em><span class="${sc[1] > was[1] ? 'up' : ''}">${sc[1]}</span></div>${side(1)}</div>
  ${field()}<div class="tpop" data-k="${k}">${done ? `<div class="lk" style="color:#${cols[sc[0] > sc[1] ? 0 : 1]}">Final</div><div class="ln">${esc((sc[0] > sc[1] ? h : a).name)} win by ${Math.abs(sc[0] - sc[1])}</div>` : cur ? `<div class="tk">Possession ${cur.pos} · ${esc(T[cur.side].name)} ball</div>${cur.ev.map(line).join('')}` : `<div class="ln dim">Tip-off</div><div class="ls">The organizer taps through the game.</div>`}</div></div></div>`;
}
function livePanel() {
  const { h, a, plays, i, done, faces } = LIVE, p = plays[i - 1], prev = plays[i - 2]?.score || [0, 0], sc = p ? p.score : [0, 0], was2 = plays[i - 2], d = !p ? [0, 0] : p.total ? [p.total[0] - (was2?.total?.[0] || 0) > 0 ? 1 : 0, p.total[1] - (was2?.total?.[1] || 0) > 0 ? 1 : 0] : [sc[0] - prev[0], sc[1] - prev[1]], who = d[0] ? 0 : d[1] ? 1 : -1, cols = [colorOf(h), colorOf(a)];
  const kick = p ? ({ steal: 'Steal', block: 'Block', reb: 'Rebound', miss: 'Miss', dreb: 'Rebound', ...(X()?.kick || {}) }[p.ev] || '') : '', small = !p ? '' : X()?.kick?.[p.ev] ? X().small(p) : p.ev === 'score' ? (p.other ? `assist ${p.other}` : '') : p.ev === 'steal' ? `from ${p.other}` : p.ev === 'block' ? `on ${p.other}` : p.ev === 'reb' ? 'second try' : p.ev === 'miss' ? `rebound ${p.other}` : p.ev === 'dreb' ? 'takes it back' : '';
  const good = p ? (['steal', 'block', 'miss', 'dreb'].includes(p.ev) ? 1 - p.side : p.side) : 0, lastPos = plays[plays.length - 1]?.pos, at = who >= 0 ? who : good;
  const side = (t, n) => `<div class="lt ${n ? 'rt' : ''}"><i style="background:#${cols[n]}"></i><div><b>${esc(t.name)}</b><small>${esc(isHuman(t) ? owner(t) : t.region?.name || '')}</small></div></div>`;
  return `<div class="live"><div class="lsb">${side(h, 0)}<div class="lsc num"><span>${sc[0]}</span><em>${done ? 'Final' : 'Live'}</em><span>${sc[1]}</span></div>${side(a, 1)}</div>
  ${field()}${done ? `<div class="lpop mid"><div class="lk" style="color:#${cols[sc[0] > sc[1] ? 0 : 1]}">Final</div><div class="ln">${esc((sc[0] > sc[1] ? h : a).name)} win by ${Math.abs(sc[0] - sc[1])}</div></div>`
    : p ? `<div class="lpop ${at ? 'r' : 'l'} ${faces[p.who] ? 'f' : ''}" data-i="${i}">${faces[p.who] ? `<img src="${faces[p.who]}" alt="">` : ''}${kick ? `<div class="lk" style="color:#${cols[at]}">${kick}</div>` : ''}<div class="ln">${esc(p.who || p.text)}${p.ev === 'score' ? ` <span style="color:#${cols[at]}">${p.pts} points</span>` : ''}</div>${small ? `<div class="ls">${esc(small)}</div>` : ''}${who >= 0 ? `<div class="lp" style="background:#${cols[who]}">+${d[who]}</div>` : ''}</div>` : '<div class="lpop mid"><div class="ln dim">Tip-off</div></div>'}</div></div>`;
}
// The league on its map: a real manager's name sits over their region in the team's color. A franchise the computer runs shows
// its team name only, faint. A region nobody holds shows its own name.
function boardPanel() {
  const by = {}; for (const x of L.taken || []) (by[x.team] ||= []).push(x);
  const copy = JSON.parse(JSON.stringify(L)); let up = null; try { up = onClock(copy); } catch { /* the draft is over */ }
  const order = L.draft?.order?.length ? L.draft.order.map((id) => team(id)).filter(Boolean) : L.teams;
  const cell = (x, t) => { const c = holding(x.id); if (!c) return '<div class="bc gone">traded</div>';
    return c.kind === 'athlete' ? `<div class="bc"><img src="${faceUrl(c, 96, colorOf(t))}" alt=""><span>${esc(c.name.split(' ').slice(-1)[0])}</span></div>` : `<div class="bc k"><i>${c.kind === 'region' ? 'Region' : c.kind === 'coach' ? 'Coach' : 'Rule'}</i><span>${esc(c.kind === 'rule' ? RULES[c.rule]?.name || c.name : c.name)}</span></div>`; };
  return `<div class="dboard">${order.map((t, n) => `<div class="bcol ${up && up.id === t.id ? 'on' : ''}" style="--c:#${colorOf(t)};animation-delay:${n * 35}ms"><div class="bh"><b>${esc(t.name)}</b><small>${isHuman(t) ? esc(owner(t)) : '&nbsp;'}</small></div>${(by[t.id] || []).slice(0, 13).map((x) => cell(x, t)).join('')}</div>`).join('')}</div>`;
}
function mapPanel() {
  const held = Object.fromEntries(L.teams.filter((t) => t.region).map((t) => [t.region.name, t]));
  const shapes = Object.entries(MAP).map(([name, pts], n) => { const t = held[name], hu = t && isHuman(t), cx = pts.reduce((x, q) => x + q[0], 0) / pts.length, cy = pts.reduce((x, q) => x + q[1], 0) / pts.length;
    // how wide the region is where the words sit: the letters shrink until the longest line fits inside it
    const wide = (() => { const xs = []; for (let k = 0; k < pts.length; k++) { const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length]; if ((y1 - cy) * (y2 - cy) <= 0 && y1 !== y2) xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1)); } return xs.length >= 2 ? Math.max(...xs) - Math.min(...xs) : 8; })();
    const fit = (text, most) => Math.max(0.8, Math.min(most, (wide * 0.82) / (Math.max(3, text.length) * 0.56))).toFixed(2);
    const label = hu ? `<text class="mn" x="${cx}" y="${cy}" style="font-size:${fit(owner(t), 2.1)}px">${esc(owner(t))}</text><text class="mt" x="${cx}" y="${cy + 1.9}" style="font-size:${fit(t.name, 1.3)}px">${esc(t.name)}</text><text class="mg" x="${cx}" y="${cy + 3.5}" style="font-size:${fit(name, 1.05)}px">${esc(name)}</text>` : t ? `<text class="mc" x="${cx}" y="${cy + 0.2}" style="font-size:${fit(t.name, 1.3)}px">${esc(t.name)}</text><text class="mg dimr" x="${cx}" y="${cy + 1.8}" style="font-size:${fit(name, 1.05)}px">${esc(name)}</text>` : `<text class="mr" x="${cx}" y="${cy + 0.5}" style="font-size:${fit(name, 1.2)}px">${esc(name)}</text>`;
    return `<g style="animation-delay:${n * 50}ms"><polygon points="${pts.map((q) => q.join(',')).join(' ')}" fill="${t ? '#' + colorOf(t) : '#e6e1d4'}" fill-opacity="${hu ? 1 : t ? 0.22 : 1}"/>${label}</g>`; }).join('');
  const people = L.teams.filter(isHuman);
  return `<div class="mapwrap"><svg viewBox="0 0 102 64" class="tvmap">${shapes}</svg><div class="mapkey">${people.length} manager${people.length === 1 ? '' : 's'} · ${L.teams.length - people.length} run by the computer</div></div>`;
}

// ---------- the panels ----------
function standingsPanel() {
  const table = standings(L);
  return `<div class="table">${table.map((t, n) => `<div class="row ${t.you ? 'you' : ''}" style="animation-delay:${n * 45}ms;--c:#${colorOf(t)}"><span class="pos">${n + 1}</span>${t.region ? `<img class="mark" src="${art(t.region.name, 'f_auto,q_auto,w_396,c_limit')}" alt="">` : '<span></span>'}<div><b>${esc(t.name)}</b><small>${esc(owner(t))}</small><div class="wl"><u style="width:${(t.w / 22) * 100}%"></u><s style="width:${(t.l / 22) * 100}%"></s></div></div>${t.coach ? `<img class="face" src="${coachUrl(t.coach, 240, colorOf(t))}" width="84" height="84" alt="">` : '<span></span>'}<span class="rec num">${t.w}<span>–${t.l}</span></span></div>`).join('')}</div>`;
}
function resultsPanel() {
  const round = L.games.filter((g) => g.round === L.round - 1), real = round.filter((g) => isHuman(team(g.home)) || isHuman(team(g.away))), last = real.length ? real : round, people = Object.fromEntries(all().map((x) => [x.a.id, x]));
  return `<div class="games">${last.map((g, n) => { const h = team(g.home), a = team(g.away), hw = g.won === 'home';
    const ids = [...g.fives[0], ...g.fives[1]].filter((id) => g.stat?.[id] && people[id]), top = ids.sort((x, y) => g.stat[y].pts - g.stat[x].pts)[0], p = people[top];
    return `<div class="game" style="animation-delay:${n * 70}ms"><div><div class="side ${hw ? 'w' : ''}"><span>${esc(h.name)}</span><span class="num">${g.score[0]}</span></div><div class="side ${hw ? '' : 'w'}"><span>${esc(a.name)}</span><span class="num">${g.score[1]}</span></div></div>
      ${p ? `<div class="star">${face(p.a, p.t, 76)}<div><b>${esc(p.a.name)}</b>${g.stat[top].pts} points · ${g.stat[top].reb} rebounds · ${g.stat[top].ast} assists</div></div>` : ''}</div>`; }).join('')}</div>`;
}
function leadersPanel() {
  const by = Object.values(seasonStats(L)).filter((s) => s.g >= Math.min(3, L.round)), people = Object.fromEntries(all().map((x) => [x.a.id, x]));
  return `<div class="cols">${[['pts', 'Points'], ['ast', 'Assists'], ['reb', 'Rebounds'], ['stl', 'Steals'], ['blk', 'Blocks']].map(([k, n0]) => [k, X() ? X().names[k][0].toUpperCase() + X().names[k].slice(1) : n0]).map(([k, name], c) => `<div class="col" style="animation-delay:${c * 70}ms"><h3>${name}</h3>${by.filter((s) => people[s.id]).sort((x, y) => y[k] / y.g - x[k] / x.g).slice(0, 4).map((s, n) => { const p = people[s.id];
    return `<div class="lead ${n ? '' : 'first'}">${face(p.a, p.t, n ? 64 : 96)}<div><b>${esc(p.a.name)}</b><small>${esc(p.t.name)} · ${kindOf(p.a)}</small></div><div class="v num">${per(s[k], s.g)}</div></div>`; }).join('')}</div>`).join('')}</div>`;
}
function draftPanel() {
  if (L.draft.started === false) return `<div class="split">${code ? joinBig() : '<div class="big"><div class="k">The draft</div><div class="t">Not started yet</div><div class="o">The host starts it</div></div>'}
  <div class="list"><h2>Draft order</h2>${L.draft.order.slice(0, 12).map((id, i) => `<div class="item"><div><b>${i + 1} · ${esc(team(id)?.name || '')}</b><small>${esc(owner(team(id)))}</small></div></div>`).join('')}</div></div>`;
  const copy = JSON.parse(JSON.stringify(L)), t = onClock(copy), left = L.draft.since ? Math.max(0, 75 - Math.floor((Date.now() - L.draft.since) / 1000)) : null;
  const best = L.board.filter((c) => c.kind === 'athlete' && c.known !== false).sort((a, b) => overall(b) - overall(a)).slice(0, 3);
  const next = []; try { for (let k = 0; k < 3 && t; k++) { copy.draft.pick++; const x = onClock(copy); if (!x) break; next.push(team(x.id)); } } catch { /* the order is not known past here */ }
  const have = (x) => x.athletes.length + (x.region ? 1 : 0) + (x.coach ? 1 : 0) + x.rules.length;
  return `<div class="split"><div class="big"><div class="k">On the clock · pick ${L.draft.pick + 1}</div><div class="t">${t ? esc(team(t.id).name) : 'Draft over'}</div><div class="o">${t ? esc(owner(team(t.id))) : ''}</div>${left != null && t ? `<div class="clock num ${left <= 15 ? 'low' : ''}">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</div>` : ''}
    ${next.length ? `<div class="upnext"><span>Up next</span>${next.map((x) => `<b>${esc(x.name)}</b>`).join('<i>›</i>')}</div>` : ''}
    <div class="fr">${L.teams.map((x) => `<div class="${t && x.id === t.id ? 'on' : ''}" style="--c:#${colorOf(x)}"><b>${esc(x.name)}</b><span class="num">${have(x)} of 13</span>${isHuman(x) ? `<small>${esc(owner(x))}</small>` : ''}</div>`).join('')}</div></div>
  <div style="display:grid;grid-template-rows:minmax(0,1fr) minmax(0,1fr);gap:22px;min-height:0"><div class="list"><h2>Last picks</h2>${L.log.slice(-4).reverse().map((x, n) => `<div class="item ${n ? '' : 'new'}"><div>${esc(x.replace(/\d+\.\d{4,}/g, (v) => String(Math.round(v * 10) / 10)))}</div></div>`).join('') || '<div class="item dim">Nobody has picked yet.</div>'}</div>
  <div class="list"><h2>Best on the board</h2>${best.map((a) => `<div class="item">${face(a, null, 58)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · age ${a.age}</small></div><span class="r num">${overall(a)}</span></div>`).join('')}</div></div></div>`;
}
function lobbyPanel() {
  return `<div class="split">${code ? joinBig() : '<div class="big"><div class="k">Waiting for people</div><div class="t">No code yet</div></div>'}
  <div class="list"><h2>Managers · ${members.length} of 12</h2>${members.map((m) => `<div class="item"><div><b>${esc(team(m.team_id)?.name || '')}</b><small>${esc(m.name)}</small></div></div>`).join('')}<div class="item dim">The computer runs every franchise nobody takes.</div></div></div>`;
}
function playoffPanel() {
  const po = L.po, h = po.history || [], names = ['Round 1', 'Round 2', 'Semis', 'Final'], sizes = [4, 4, 2, 1];
  const mark = (t) => (t.region ? `<img src="${art(t.region.name, 'f_auto,q_auto,w_180,c_limit')}" alt="">` : '<span></span>');
  const line = (t, score, win) => `<div class="${win ? 'w' : ''}">${mark(t)}<span>${esc(t.name)}</span><b class="num">${score ?? ''}</b></div>`;
  const played = (g) => { const w = g.won === 'home' ? 0 : 1, T = [team(g.home), team(g.away)]; if (hidPair(g.home, g.away)) return `<div class="bgame">${line(T[0], '?', false)}${line(T[1], '?', false)}</div>`; return `<div class="bgame">${line(T[w], g.score[w], true)}${line(T[1 - w], g.score[1 - w], false)}</div>`; };
  const cols = names.map((nm, n) => { let body = '';
    if (n < h.length) body = h[n].map(played).join('');
    else if (n === h.length && !po.champion) { const pairs = po.left ? po.pairs : [], done = po.left ? po.results : [];
      body = pairs.map((pr, i) => (done[i] ? played(done[i]) : `<div class="bgame">${line(team(pr[0]), null, false)}${line(team(pr[1]), null, false)}</div>`)).join('');
      const picker = po.left && po.left.length > 1 ? team(po.left[0]) : null, open = sizes[n] - pairs.length;
      if (picker) body += `<div class="bgame"><div class="w">${mark(picker)}<span>${esc(picker.name)}</span><b></b></div><div><span></span><span>${esc(owner(picker))} is picking</span><b></b></div></div>`;
      for (let k = picker ? 1 : 0; k < open; k++) body += '<div class="bgame open">The best team left picks next</div>'; }
    else for (let k = 0; k < sizes[n]; k++) body += `<div class="bgame open">${k ? 'Then the next best picks' : 'The best team left picks who they play'}</div>`;
    return `<div class="col" style="animation-delay:${n * 70}ms"><h3>${nm}</h3>${body}</div>`; });
  return `<div class="cols" style="grid-template-columns:repeat(4,1fr)">${cols.join('')}</div>`;
}
function awardsPanel() {
  const y = L.book?.[L.book.length - 1]; if (!y) return standingsPanel();
  return `<div class="aw"><div class="champ"><div class="k">Season ${y.season} champion</div><b>${esc(y.champion)}</b><small style="color:rgba(255,255,255,.85)">Best record: ${esc(y.table[0].name)} ${y.table[0].w}–${y.table[0].l}</small></div>
  ${(y.awards || []).slice(0, 6).map((a, n) => `<div style="animation-delay:${n * 60}ms"><div class="k">${esc(a.name)}</div><b>${esc(a.who)}</b><small>${esc(a.team)} · ${esc(a.line)}</small></div>`).join('')}
  ${y.manager ? `<div><div class="k">Manager of the Year</div><b>${esc(y.manager.team)}</b><small>${esc(y.manager.line)}</small></div>` : ''}</div>`;
}
function orderPanel() {
  return `<div class="split"><div class="big"><div class="k">Next draft</div><div class="t">The order</div><div class="o">The first three picks were drawn. The earlier a team went out, the more chances it had.</div></div>
  <div class="list">${L.draft.order.slice(0, 8).map((id, n) => `<div class="item"><span class="r num" style="margin:0 10px 0 0;color:${n < 3 ? 'var(--hot)' : 'var(--dim)'}">${n + 1}</span><div><b>${esc(team(id).name)}</b><small>${esc(owner(team(id)))}</small></div></div>`).join('')}</div></div>`;
}
const SETS = { lobby: [['Waiting for people', lobbyPanel]], draft: [['The draft', draftPanel], ['Draft board', boardPanel]],
  season: [['Standings', standingsPanel], ['Last round', resultsPanel], ['League leaders', leadersPanel], ['The league', mapPanel]],
  playoffs: [['Playoffs', playoffPanel], ['Final standings', standingsPanel], ['The league', mapPanel]], summer: [['The season', awardsPanel], ['Final standings', standingsPanel], ['The league', mapPanel]], lottery: [['The season', awardsPanel], ['Next draft', orderPanel]] };

function draw() {
  if (!L) { $('#head').innerHTML = '<h1><small>Draft Party</small>League screen</h1>'; if (!code && $('#enter')) return; $('#panel').innerHTML = code ? `<div class="wait">${esc(problem || 'Loading…')}</div>` : `<form class="enter" id="enter"><div class="k">Type your league's code</div><input id="lc" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" autofocus><button>Show the league</button><p>The code is on your phone: open the league, then Help → Put it on a TV.</p></form>`;
    if (!code) { $('#enter').onsubmit = (e) => { e.preventDefault(); const v = $('#lc').value.trim().toUpperCase(); if (/^[A-Z0-9]{6}$/.test(v)) location.search = '?league=' + v; }; clearInterval(loading); } return; }
  if (TOG) { $('#head').innerHTML = `<h1><small>${esc(L.name || 'Draft Party')}</small>${esc(TOG.a.name)} at ${esc(TOG.h.name)}</h1><div class="at">Season ${L.season} · ${TOG.po?.final ? 'The final' : 'Playoffs'}${TOG.po?.game > 1 ? ' · game ' + TOG.po.game : ''}</div>`; const box = $('#panel'), old = box.querySelector('.tpop')?.dataset.k; box.classList.remove('still'); box.innerHTML = togPanel(); if (old && box.querySelector('.tpop')?.dataset.k === old) box.querySelector('.tpop').style.animation = 'none'; shown = 'tog'; return; }
  if (LIVE?.stats) { $('#head').innerHTML = `<h1><small>${esc(L.name || 'Draft Party')}</small>${esc(LIVE.a.name)} at ${esc(LIVE.h.name)}</h1><div class="at">Final · ${LIVE.po ? 'Playoffs' : `game ${L.round} of 22`}</div>`; if (shown !== 'stats' + LIVE.key) { $('#panel').classList.remove('still'); $('#panel').innerHTML = statsPanel(LIVE); shown = 'stats' + LIVE.key; } return; }
  if (LIVE) { $('#head').innerHTML = `<h1><small>${esc(L.name || 'Draft Party')}</small>${esc(LIVE.a.name)} at ${esc(LIVE.h.name)}</h1><div class="at">Season ${L.season} · ${LIVE.po ? 'Playoffs · round ' + (LIVE.po.round + 1) + (LIVE.po.game > 1 ? ' · game ' + LIVE.po.game : '') : `game ${L.round} of 22`}</div>`; const box = $('#panel'), old = box.querySelector('.lpop')?.dataset.i; box.innerHTML = livePanel(); if (old && box.querySelector('.lpop')?.dataset.i === old) box.querySelector('.lpop').style.animation = 'none'; shown = 'live'; return; }
  let set = SETS[L.phase] || SETS.season; if (L.phase === 'season' && !L.games.length) set = [set[0]];
  if (pin != null && (pin >= set.length || pinPhase !== L.phase)) pin = null;   // a new part of the season: back to turning
  const i = pin != null ? pin : L.phase === 'draft' && L.draft?.started !== false ? (turn % 3 === 2 ? 1 : 0) : L.phase === 'draft' ? 0 : turn % set.length, key = L.phase + i + ':' + version;
  screens = set.length;
  $('#head').innerHTML = `<h1><small>${esc(L.name || 'Draft Party')}</small>${set[i][0]}</h1><div class="at">Season ${L.season} · ${L.phase === 'season' ? `${L.round} of 22 played` : L.phase}${code ? `<br>Join with <b>${code}</b>` : ''}</div>`;
  if (key !== shown || L.phase === 'draft') { const p = $('#panel'); const fresh = key !== shown; p.classList.toggle('still', !fresh); p.innerHTML = set[i][1](); if (fresh) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; } shown = key; fillQr(p); }
  $('#foot').innerHTML = `<span>jivelife.bestlifeventures.com/hoops</span>${code ? `<button data-sound class="snd ${sound ? 'on' : ''}">${sound ? 'Sound on' : 'Sound off'}</button>` : ''}<span class="pick">${set.length > 1 ? `<button data-pin="auto" class="${pin == null ? 'on' : ''}">Auto</button>${set.map(([name], n) => `<button data-pin="${n}" class="${n === i ? (pin == null ? 'now' : 'on') : ''}">${esc(name)}</button>`).join('')}` : ''}</span>`;
}
loading = setInterval(load, code ? 5000 : 2000); load(); setInterval(() => { turn++; draw(); }, 12000); setInterval(() => { if (L?.phase === 'draft') draw(); }, 1000);

// A league of another sport: the words on screen go through its lens whenever the page is written.
{ const go = () => { const x = X(); if (!x) return; obs.disconnect(); for (const id of ['#panel', '#head', '#moment', '#foot']) textIn(x, $(id)); watch(); };
  const obs = new MutationObserver(go), watch = () => { for (const id of ['#panel', '#head', '#moment', '#foot']) { const el = $(id); if (el) obs.observe(el, { childList: true, subtree: true, characterData: true }); } }; watch(); }
