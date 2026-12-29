// Draft Hoops — the screens. One league on this device: you and eleven franchises the computer runs.
// Every rule lives in ./engine; this file only shows it and passes choices in.
import { ATTRS, RULES, CAP, overall, price, totals, pickFive, playGame, winChance, impact, multiplier } from './engine/game.mjs';
import { playStretch, STRETCHES, standings, settingOf, playMatch, coached } from './engine/season.mjs';
import { foundLeague, onClock, take, autoPick, cannotTake, spent, needs, priceOf, spendShift, endSeason } from './engine/league.mjs';

const KEY = 'draft-hoops-league-v1', PICK_SECONDS = 30;
const W = { scoring: 'Scoring', playmaking: 'Playmaking', defense: 'Defense', rebounding: 'Rebounding', athleticism: 'Athleticism', iq: 'IQ' };
const $ = (s) => document.querySelector(s), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let L = null; try { L = JSON.parse(localStorage.getItem(KEY)); } catch {}
const ui = { tab: 'League', kind: 'athlete', sort: 'scoring', sheet: null, stop: 0, gameView: 'Impact', clock: PICK_SECONDS, five: null, keep: {}, shown: 0 };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch {} };
const me = () => L.teams.find((t) => t.you), team = (id) => L.teams.find((t) => t.id === id);
const one = (n) => (Math.round(n * 10) / 10).toString();

// ---------- small drawn pieces ----------
const eq = (a) => `<div class="eq">${ATTRS.map((k) => `<i style="--c:var(--${k});height:${Math.max(4, Math.min(30, (a[k] - 45) * 0.6))}px"></i>`).join('')}</div>`;
const chip = (k, text, cls = 'f') => `<span class="chip ${cls}" style="--c:var(--${k})">${text}</span>`;
const floorChips = (g) => Object.entries(g.floor).map(([k, v]) => chip(k, `${W[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`, v > 0 ? 'f' : 'o')).join('');
const SCENE = ['<path d="M0 66 22 30 34 46 54 16 66 40V66Z" fill="#3b4c6b"/><path d="M54 16 60 27 54 25 48 27Z" fill="#fff"/>', '<circle cx="40" cy="22" r="10" fill="#e4572e"/><path d="M0 46q14-8 27 0t27 0v20H0Z" fill="#2f6fde"/><path d="M0 54q14-8 27 0t27 0v12H0Z" fill="#0f9aa8"/>', '<circle cx="16" cy="18" r="8" fill="#d99a00"/><path d="M0 50h54v16H0Z" fill="#3b4c6b"/><path d="M36 50V30m0 8h-7v-7m7 12h7v-8" stroke="#1f8a5b" stroke-width="4" fill="none" stroke-linecap="round"/>', '<path d="M0 44q27-14 54 0v22H0Z" fill="#1f8a5b"/><path d="M0 54q27-12 54 0v12H0Z" fill="#3b4c6b"/><circle cx="42" cy="16" r="7" fill="#fff" opacity=".8"/>'];
const emblem = (c) => {
  if (c.kind === 'region') return `<div class="em"><svg viewBox="0 0 54 66">${SCENE[(c.name.length + c.name.charCodeAt(0)) % 4]}</svg></div>`;
  if (c.kind === 'coach') return `<div class="em coach"><svg viewBox="0 0 54 66"><rect x="13" y="14" width="28" height="38" rx="4" fill="#f6f3ec"/><rect x="21" y="10" width="12" height="8" rx="3" fill="#e4572e"/><path d="M19 28h16M19 35h16M19 42h9" stroke="var(--${c.lifts})" stroke-width="3" stroke-linecap="round"/></svg></div>`;
  return `<div class="em rule" style="--c:var(--${c.favors})"><svg viewBox="0 0 54 66"><rect x="8" y="8" width="38" height="50" rx="6" fill="none" stroke="#fff" stroke-width="2.5" opacity=".55"/><circle cx="27" cy="33" r="11" fill="none" stroke="#fff" stroke-width="3"/><path d="M16 33h22M27 22v22" stroke="#fff" stroke-width="2" opacity=".7"/></svg></div>`;
};
const cardLine = (c) => c.kind === 'region' ? `<div class="chips" style="margin-top:5px">${floorChips(c)}</div><small>${c.crowd[0].toUpperCase() + c.crowd.slice(1)} crowd · trains ${W[c.trains]}</small>` : c.kind === 'coach' ? `<small>${esc(c.line)}</small>` : `<small>${esc(c.line)} Favors ${W[c.favors]}.</small>`;
const kindCard = (c, right = '') => `<div class="kc">${emblem(c)}<div><b>${esc(c.name)}</b>${cardLine(c)}</div><div class="rt">${right}</div></div>`;
const ICON = { League: '<path d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"/>', Team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M17.5 14.5A6 6 0 0 1 21 20"/>', Draft: '<rect x="4" y="5" width="11" height="15" rx="2"/><path d="M9 3h9a2 2 0 0 1 2 2v12"/>', Rules: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3ZM9 9h6M9 13h6"/>' };

// ---------- helpers on the league ----------
const stretchNow = () => { let r = 0; for (let i = 0; i < STRETCHES.length; i++) { if (L.round === r) return i; r += STRETCHES[i]; } return -1; };
const myGames = () => L.games.filter((g) => g.home === me().id || g.away === me().id);
const fiveOf = (t, ids) => coached(t, ids.map((id) => t.athletes.find((a) => a.id === id)).filter(Boolean));
function replay(g) {
  const h = team(g.home), a = team(g.away);
  return { h, a, hf: fiveOf(h, g.fives[0]), af: fiveOf(a, g.fives[1]), full: playGame(fiveOf(h, g.fives[0]), fiveOf(a, g.fives[1]), g.setting, g.seed, { log: true }) };
}

// ---------- screens ----------
function start() {
  return `<div class="top"><b>Draft Hoops</b><span>Made-up basketball</span></div>
  <div class="card dark"><b style="font-size:17px">Run a franchise.</b><div class="dim" style="margin-top:4px">Draft eight athletes, a region, a head coach and three house rules. Athletes make each other better or worse. Build the five that fits.</div></div>
  <input class="name" id="teamname" maxlength="22" placeholder="Name your team" value="">
  <button class="btn hot" data-act="found">Start the league</button>
  <p class="dim sm-t c" style="margin-top:12px">Twelve franchises. The computer runs the other eleven.</p>`;
}

function draftScreen() {
  const t = onClock(L), mine = t && t.you, m = me(), need = needs(m), left = CAP - spent(m);
  const needText = Object.entries(need).filter(([, n]) => n).map(([k, n]) => `${n} ${k === 'athlete' ? 'athlete' : k === 'rule' ? 'house rule' : k}${n > 1 && k !== 'coach' && k !== 'region' ? 's' : ''}`).join(' · ') || 'Nothing. Your franchise is full.';
  const list = L.board.filter((c) => c.kind === ui.kind).sort((a, b) => ui.kind === 'athlete' ? b[ui.sort] - a[ui.sort] : a.name.localeCompare(b.name)).slice(0, 40);
  const pct = Math.round((ui.clock / PICK_SECONDS) * 100);
  return `<div class="top"><b>Draft</b><span>Season ${L.season} · pick ${L.draft.pick + 1}<br>${mine ? 'You are up' : t ? esc(t.name) + ' is picking' : ''}</span></div>
  <div class="card" style="display:grid;grid-template-columns:56px 1fr;gap:12px;align-items:center">
    <div class="ring" style="background:conic-gradient(var(--hot) ${mine ? pct : 0}%,#e6e2d7 0)"><span id="clock">${mine ? '0:' + String(ui.clock).padStart(2, '0') : '—'}</span></div>
    <div><div class="eye" style="margin-bottom:6px"><span>Cap left</span><span class="num">${one(left)} of ${CAP}</span></div><div class="meter"><i style="width:${Math.round((spent(m) / CAP) * 100)}%"></i></div><div class="dim sm-t" style="margin-top:6px">Need: ${needText}</div></div></div>
  ${mine ? '' : `<div class="card"><div class="tick">${L.log.slice(-2).map(esc).join('<br>')}</div><button class="btn line sm" data-act="skip" style="margin-top:8px">Skip to my pick</button></div>`}
  <div class="seg">${[['athlete', 'Athletes'], ['region', 'Regions'], ['coach', 'Coaches'], ['rule', 'Rules']].map(([k, n]) => `<button class="${ui.kind === k ? 'on' : ''}" data-act="kind" data-v="${k}">${n}</button>`).join('')}</div>
  ${ui.kind === 'athlete' ? `<div class="chips" style="margin-bottom:11px">${ATTRS.map((k) => `<button class="chip ${ui.sort === k ? 'f' : 'o'}" style="--c:var(--${k})" data-act="sort" data-v="${k}">${W[k]}</button>`).join('')}</div>` : ''}
  <div class="card">${ui.kind === 'athlete' ? `<div class="eye"><span>Sorted by ${W[ui.sort]}</span><span>overall · price</span></div>` : ''}
  ${list.map((c) => { const no = cannotTake(L, m, c), b = `<button class="btn sm" data-act="pick" data-v="${c.id}" ${mine && !no ? '' : 'disabled'}>Pick</button>`;
    return ui.kind === 'athlete' ? `<div class="r" style="grid-template-columns:1fr auto 26px 34px auto"><button class="r" style="border:0;padding:0;grid-template-columns:1fr" data-act="athlete" data-v="${c.id}"><div><b>${esc(c.name)}</b><small>${c.rookie ? 'Rookie' : 'Free agent'} · ${c.age}</small></div></button>${eq(c)}<b class="num rt">${overall(c)}</b><span class="num dim rt">${one(priceOf(L, c))}</span>${b}</div>`
      : `<div class="r" style="grid-template-columns:1fr">${kindCard(c, `<div class="num dim sm-t" style="margin-bottom:6px">${one(priceOf(L, c))}</div>${b}`)}</div>`; }).join('') || '<div class="dim c">None left.</div>'}</div>`;
}

function leagueScreen() {
  if (L.phase === 'playoffs') return playoffScreen();
  if (L.phase === 'summer') return summerScreen();
  if (L.phase === 'lottery') return lotteryScreen();
  const table = standings(L), i = stretchNow(), m = me(), place = table.indexOf(m) + 1, games = myGames();
  const last = (t) => L.games.filter((g) => g.home === t.id || g.away === t.id).slice(-5).map((g) => (g.won === 'home') === (g.home === t.id));
  return `<div class="top"><b>League</b><span>Season ${L.season} · ${L.round} of 22 played</span></div>
  <div class="card"><div class="eye"><span>${i >= 0 ? `Next · ${STRETCHES[i]} games` : 'Regular season over'}</span><span>you are ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}</span></div>
    ${i >= 0 ? `<button class="btn hot" data-act="play">Play the next ${STRETCHES[i]}</button>` : `<div class="dim sm-t" style="margin-bottom:10px">Spend Shift points on the Team tab first if you want. Then every franchise goes to the playoffs.</div><button class="btn hot" data-act="playoffs">Start the playoffs</button>`}</div>
  ${games.length ? `<div class="card"><div class="eye"><span>Your games</span><span>tap one</span></div>${games.slice(-STRETCHES[Math.max(0, (i < 0 ? 3 : i) - 1)] || -8).reverse().map((g) => { const home = g.home === m.id, mine = g.score[home ? 0 : 1], theirs = g.score[home ? 1 : 0];
    return `<button class="r" style="grid-template-columns:1fr auto" data-act="game" data-v="${L.games.indexOf(g)}"><div><b>${home ? 'vs' : 'at'} ${esc(team(home ? g.away : g.home).name)}</b></div><b class="num ${mine > theirs ? 'up' : 'down'}">${mine > theirs ? 'W' : 'L'} ${mine}–${theirs}</b></button>`; }).join('')}</div>` : ''}
  <div class="card"><div class="eye"><span>Standings</span><span>last five</span></div>
  ${table.map((t, n) => `<div class="r ${t.you ? 'me' : ''}" style="grid-template-columns:22px 1fr auto auto"><span class="rank">${n + 1}</span><div><b>${esc(t.name)}</b><small>${esc(t.region?.name || '')}</small></div><b class="num">${t.w}–${t.l}</b><div class="eq" style="height:8px;gap:3px">${last(t).map((w) => `<i style="width:7px;height:7px;border-radius:50%;--c:${w ? 'var(--up)' : '#d3cfc4'}"></i>`).join('')}</div></div>`).join('')}</div>
  <div class="card" style="display:flex;justify-content:space-between;align-items:center"><div><b>${m.shift} Shift points</b><div class="dim sm-t">1 for every 5 points you win by. Spend when the regular season ends.</div></div></div>`;
}

function teamScreen() {
  const m = me(); if (!m.region) return `<div class="top"><b>${esc(m.name)}</b></div><div class="card dim">Your franchise takes shape in the draft.</div>`;
  const setting = { floor: m.region.floor, crowd: m.region.crowd, rules: { [m.home[0]]: true, [m.home[1]]: true } };
  const five = pickFive(coached(m, m.athletes), setting), ids = five.map((a) => a.id), tot = totals(five, { floor: setting.floor });
  const row = (a, t) => `<button class="r" style="grid-template-columns:1fr auto 30px" data-act="athlete" data-v="${a.id}"><div><b>${esc(a.name)}</b><small>${a.age} · ${a.seasons} season${a.seasons > 1 ? 's' : ''} left</small></div>${eq(t || a)}<b class="num rt">${overall(a)}</b></button>`;
  return `<div class="top"><b>${esc(m.name)}</b><span>${esc(m.region.name)} · ${m.region.crowd} crowd</span></div>
  <div class="card" style="padding:12px 14px"><div class="eye" style="margin-bottom:6px"><span>Cap</span><span class="num">${one(spent(m))} of ${CAP}</span></div><div class="meter"><i style="width:${Math.round((spent(m) / CAP) * 100)}%"></i></div></div>
  <div class="card"><div class="eye"><span>Playing at home · picked for you</span><span>overall</span></div>${five.map((a, i) => row(m.athletes.find((x) => x.id === a.id), tot[i])).join('')}
    <div class="dim sm-t" style="margin-top:9px">Bars show each athlete with teammates counted in.</div></div>
  <div class="card" style="opacity:.7"><div class="eye"><span>Sitting at home</span></div>${m.athletes.filter((a) => !ids.includes(a.id)).map((a) => row(a)).join('') || '<div class="dim">Nobody.</div>'}</div>
  <div class="chips">${ATTRS.map((k) => chip(k, W[k], 'o')).join('')}</div>`;
}

function rulesScreen() {
  const m = me(); if (!m.region) return `<div class="top"><b>Rules</b></div><div class="card dim">Your region, coach and house rules come from the draft.</div>`;
  return `<div class="top"><b>Rules</b><span>What a game is played under</span></div>
  <div class="card"><div class="eye"><span>Your region</span><span>${m.region.seasons} season${m.region.seasons > 1 ? 's' : ''} left</span></div>${kindCard(m.region)}<div class="dim sm-t" style="margin-top:9px">The floor changes both fives. The crowd helps only you.</div></div>
  ${m.coach ? `<div class="card"><div class="eye"><span>Head coach</span><span>${m.coach.seasons} left</span></div>${kindCard(m.coach)}</div>` : ''}
  <div class="card"><div class="eye"><span>House rules · two at home, one away</span></div>
  ${m.rules.map((c) => `<div class="r" style="grid-template-columns:1fr">${kindCard(c, `<button class="chip ${m.away === c.rule ? 'f' : ''}" style="--c:var(--ink)" data-act="away" data-v="${c.rule}">${m.away === c.rule ? 'Away' : 'Home'}</button>`)}</div>`).join('')}
  <div class="dim sm-t" style="margin-top:9px">Tap Home on a card to make it the one you bring away.</div></div>
  <div class="card"><div class="eye"><span>How a game works</span></div><div class="sm-t">Each team has the ball 50 times. A turn: the ball can be lost (their Defense against your IQ), someone shoots (Scoring), a pass helps (Playmaking), a try can be blocked (Athleticism), and a miss is a loose ball (Rebounding).</div></div>
  <button class="btn line" data-act="reset">Start a new league</button>`;
}

// ---------- sheets ----------
function athleteSheet(id) {
  const m = me(), own = m.athletes.find((a) => a.id === id), a = own || L.board.find((c) => c.id === id) || L.teams.flatMap((t) => t.athletes).find((x) => x.id === id);
  if (!a) return '';
  let now = a; if (own) { const five = pickFive(coached(m, m.athletes), { floor: m.region?.floor }); const mates = five.some((x) => x.id === id) ? five : [coached(m, [own])[0], ...five.slice(0, 4)]; now = totals(mates, {}).find((t) => t.id === id); }
  const pt = (v, i) => { const ang = (Math.PI / 3) * i - Math.PI / 2, d = (Math.max(40, Math.min(110, v)) - 40) / 70 * 64; return (80 + Math.cos(ang) * d).toFixed(1) + ',' + (80 + Math.sin(ang) * d).toFixed(1); };
  const hex = (r) => ATTRS.map((_, i) => pt(40 + 70 * r, i)).join(' ');
  const canShift = own && m.shift > 0 && (L.round >= 22 || L.phase !== 'season') && (a.shifted || 0) < 5;
  return `<button class="close" data-act="close">×</button><div class="top"><b>${esc(a.name)}</b></div>
  <div class="dim sm-t" style="margin:-8px 0 12px">Age ${a.age} · ${own ? `${a.seasons} season${a.seasons > 1 ? 's' : ''} left · paid ${one(a.paid)}` : `price ${one(priceOf(L, a))}`}</div>
  <div class="card" style="display:grid;grid-template-columns:150px 1fr;gap:6px;align-items:center;padding:8px 14px 8px 6px">
    <svg viewBox="0 0 160 160" width="150" height="150">${[1, 0.66, 0.33].map((r) => `<polygon points="${hex(r)}" fill="none" stroke="#e3e0d8"/>`).join('')}
    ${own ? `<polygon points="${ATTRS.map((k, i) => pt(now[k], i)).join(' ')}" fill="rgba(228,87,46,.18)" stroke="#e4572e" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    <polygon points="${ATTRS.map((k, i) => pt(a[k], i)).join(' ')}" fill="${own ? 'none' : 'rgba(19,26,43,.1)'}" stroke="#131a2b" stroke-width="1.5" ${own ? 'stroke-dasharray="3 3"' : ''}/>
    ${ATTRS.map((k, i) => { const [x, y] = pt(118, i).split(','); return `<circle cx="${x}" cy="${y}" r="5" fill="var(--${k})"/>`; }).join('')}</svg>
    <div><div class="cap">Overall</div><div class="big" style="font-size:34px">${overall(a)}</div><div class="cap" style="margin-top:10px">Can reach</div><div class="big">${a.potential}</div>${own ? '<div class="dim" style="font-size:11.5px;margin-top:8px;line-height:1.3">Dashed: alone.<br>Filled: on this team.</div>' : ''}</div></div>
  <div class="card"><div class="eye"><span>${own ? 'Alone → on this team' : 'Six numbers'}</span></div>
  ${ATTRS.map((k) => `<div class="at" style="--c:var(--${k})"><span class="n">${W[k]}</span><div class="track"><i style="width:${Math.min(100, now[k])}%"></i><u style="width:${Math.min(a[k], now[k])}%"></u></div><span class="v num">${own ? `<span class="dim">${a[k]} →</span> <b>${Math.round(now[k])}</b>` : `<b>${a[k]}</b>`}</span></div>`).join('')}</div>
  <div class="card"><div class="eye"><span>What ${esc(a.name.split(' ')[0])} gives teammates</span></div><div style="display:grid;grid-template-columns:1fr 1fr;column-gap:14px">
  ${ATTRS.map((k) => { const x = multiplier(a[k]); return `<div class="gv">${chip(k, W[k].slice(0, 3))}→${chip(a.gives[k], W[a.gives[k]].slice(0, 3), 'o')}<span class="x ${x > 1.004 ? 'up' : x < 0.996 ? 'down' : 'dim'}">×${x.toFixed(2)}</span></div>`; }).join('')}</div></div>
  ${own ? `<div class="card"><div class="eye"><span>Shift points</span><span>${m.shift} left · ${5 - (a.shifted || 0)} moves on this athlete</span></div>
    ${canShift ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">Move 1 from <select id="sf">${ATTRS.map((k) => `<option value="${k}">${W[k]}</option>`).join('')}</select> to <select id="st">${ATTRS.map((k, i) => `<option value="${k}" ${i === 1 ? 'selected' : ''}>${W[k]}</option>`).join('')}</select><button class="btn sm" data-act="shift" data-v="${a.id}">Move</button></div>` : `<div class="dim sm-t">${m.shift < 1 ? 'Win by 5 or more to earn Shift points.' : 'Shift points are spent when the regular season ends.'}</div>`}</div>` : ''}`;
}

function gameSheet(idx) {
  const g = L.games[idx] || ui.lastPlayoff, { h, a, hf, af, full } = replay(g), m = me(), home = h.id === m.id, mine = home ? hf : af;
  const my = g.score[home ? 0 : 1], their = g.score[home ? 1 : 0], names = Object.fromEntries([...hf, ...af].map((x) => [x.id, x.name]));
  let body = '';
  if (ui.gameView === 'Impact') {
    const imp = mine.map((x) => [x.name, Math.round(impact(hf, af, g.setting, x.id, g.seed, 250) * 100)]).sort((p, q) => q[1] - p[1]);
    body = `<div class="card"><div class="eye"><span>Impact on winning</span><span>against a league-average athlete</span></div>${imp.map(([n, v]) => `<div class="imp"><b>${esc(n.split(' ')[0])}</b><div class="t"><i style="${v >= 0 ? `left:50%;width:${Math.min(50, v * 2.2)}%;background:var(--up)` : `right:50%;width:${Math.min(50, -v * 2.2)}%;background:var(--down)`}"></i></div><b class="num rt ${v >= 0 ? 'up' : 'down'}">${v > 0 ? '+' : ''}${v}%</b></div>`).join('')}</div>`;
  } else if (ui.gameView === 'Stats') {
    body = `<div class="card"><div class="eye"><span>Your five</span></div><div class="r" style="grid-template-columns:1fr repeat(6,28px)"><span></span>${['Pts', 'Ast', 'Reb', 'Stl', 'Blk', 'TO'].map((s) => `<span class="cap rt">${s}</span>`).join('')}</div>${mine.map((x) => { const s = full.stat[x.id]; return `<div class="r" style="grid-template-columns:1fr repeat(6,28px)"><b>${esc(x.name.split(' ')[0])}</b>${['pts', 'ast', 'reb', 'stl', 'blk', 'to'].map((k) => `<span class="num rt">${s[k]}</span>`).join('')}</div>`; }).join('')}</div>`;
  } else body = `<div class="card feed">${full.plays.slice(-60).map((p) => `<div><span>${esc(p.text)}</span><span class="num dim">${p.score[0]}–${p.score[1]}</span></div>`).join('')}</div>`;
  const rules = Object.keys(g.setting.rules);
  return `<button class="close" data-act="close">×</button><div class="top"><b>Final</b></div>
  <div class="card"><div class="score"><div><small>${esc(m.name)}</small><b style="color:${my > their ? 'var(--hot)' : 'inherit'}">${my}</b></div><span class="chip">${my > their ? `won by ${my - their}` : `lost by ${their - my}`}</span><div><small>${esc((home ? a : h).name)}</small><b style="color:${their > my ? 'var(--hot)' : 'inherit'}">${their}</b></div></div></div>
  <div class="seg">${['Impact', 'Stats', 'Watch'].map((v) => `<button class="${ui.gameView === v ? 'on' : ''}" data-act="gv" data-v="${v}">${v}</button>`).join('')}</div>${body}
  <div class="card"><div class="eye"><span>In play · at ${esc(h.region.name)}</span></div><div class="chips">${floorChips(h.region)}${rules.map((r) => `<span class="chip">${esc(RULES[r].name)}</span>`).join('')}</div></div>`;
}

// ---------- playoffs, one step at a time so you can choose ----------
function startPlayoffs() {
  const rank = standings(L).map((t) => t.id);
  L.po = { place: Object.fromEntries(rank.map((id, i) => [id, i + 1])), alive: rank.slice(4), waiting: rank.slice(0, 4), left: null, pairs: [], results: [], out: [], round: 0 };
  L.phase = 'playoffs'; stepPlayoffs();
}
function stepPlayoffs(choice) {
  const po = L.po, by = (a, b) => po.place[a] - po.place[b], you = me().id;
  if (!po.left) { po.left = [...po.alive].sort(by); po.pairs = []; po.results = []; }
  while (po.left.length > 1) {
    const picker = po.left[0];
    let opp = po.left[po.left.length - 1];
    if (picker === you) { if (!choice) return; opp = choice; choice = null; }
    po.left = po.left.filter((id) => id !== picker && id !== opp); po.pairs.push([picker, opp]);
  }
  while (po.results.length < po.pairs.length) {
    const [hid, aid] = po.pairs[po.results.length], h = team(hid), a = team(aid), mine = hid === you || aid === you;
    if (mine && !ui.five) { ui.pickingFive = true; return; }
    const hand = mine ? me().athletes.filter((x) => ui.five.includes(x.id)) : null;
    const g = playMatch(h, a, L.seed * 5000 + L.season * 400 + po.round * 20 + po.results.length, { homeFive: hid === you ? hand : undefined, awayFive: aid === you ? hand : undefined });
    const { plays, ...kept } = g; po.results.push(kept); if (mine) { ui.lastPlayoff = kept; ui.five = null; ui.pickingFive = false; }
  }
  const winners = po.results.map((g) => (g.won === 'home' ? g.home : g.away));
  po.out.push(...po.results.map((g) => (g.won === 'home' ? g.away : g.home)).sort((a, b) => po.place[b] - po.place[a]));
  po.shown = po.results; po.alive = [...winners, ...po.waiting].sort(by); po.waiting = []; po.left = null; po.round++;
  if (po.alive.length === 1) { po.out.push(po.alive[0]); po.champion = po.alive[0]; }
}
function playoffScreen() {
  const po = L.po, m = me(), you = m.id, inIt = po.alive.includes(you) || po.waiting.includes(you);
  const head = `<div class="top"><b>Playoffs</b><span>Round ${Math.min(po.round + 1, 4)} · one game each</span></div>`;
  const shown = po.shown ? `<div class="card"><div class="eye"><span>Last round</span></div>${po.shown.map((g) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(team(g.won === 'home' ? g.home : g.away).name)}</b><small>beat ${esc(team(g.won === 'home' ? g.away : g.home).name)}</small></div><b class="num">${Math.max(...g.score)}–${Math.min(...g.score)}</b></div>`).join('')}</div>` : '';
  if (po.champion) return `${head}<div class="card dark c"><div class="cap" style="color:rgba(255,255,255,.6)">Champion</div><b style="font-size:26px">${esc(team(po.champion).name)}</b></div>${shown}<button class="btn hot" data-act="summer">Go to the summer</button>`;
  if (ui.pickingFive) {
    const pair = po.pairs[po.results.length], opp = team(pair[0] === you ? pair[1] : pair[0]), host = team(pair[0]);
    ui.five ||= null; const sel = ui.sel ||= pickFive(coached(m, m.athletes), settingOf(host, team(pair[1]))).map((a) => a.id);
    return `${head}<div class="card dark"><b style="font-size:16px">Choose your five against ${esc(opp.name)}.</b><div class="dim sm-t" style="margin-top:3px">At ${esc(host.region.name)}. They cannot see your five.</div></div>
    <div class="card"><div class="chips" style="margin-bottom:10px">${floorChips(host.region)}</div>${m.athletes.map((a) => `<button class="r" style="grid-template-columns:22px 1fr auto 30px" data-act="tog" data-v="${a.id}"><span class="rank" style="${sel.includes(a.id) ? 'background:var(--ink);color:#fff' : ''}">${sel.includes(a.id) ? '✓' : ''}</span><b>${esc(a.name)}</b>${eq(a)}<b class="num rt">${overall(a)}</b></button>`).join('')}</div>
    <button class="btn hot" data-act="five" ${sel.length === 5 ? '' : 'disabled'}>Play with these five</button>`;
  }
  if (po.left && po.left[0] === you) {
    const opts = po.left.slice(1);
    return `${head}<div class="card dark"><b style="font-size:16px">You finished ${po.place[you]}${['st', 'nd', 'rd'][po.place[you] - 1] || 'th'}. Your pick.</b><div class="dim sm-t" style="margin-top:3px">Choose who comes to your floor.</div></div>
    ${opts.map((id) => { const o = team(id), s = settingOf(m, o), c = Math.round(winChance(pickFive(coached(m, m.athletes), s), pickFive(coached(o, o.athletes), s), s, 7, 200) * 100);
      return `<button class="opt" data-act="opp" data-v="${id}"><div><b>${esc(o.name)}</b> <span class="dim sm-t">${po.place[id]}th · ${o.w}–${o.l}</span><div class="dim sm-t" style="margin-top:2px">Brings: ${esc(RULES[o.away].name)}</div></div><div class="rt"><div class="big">${c}%</div><div class="cap">to win</div></div></button>`; }).join('')}`;
  }
  return `${head}${inIt ? '' : `<div class="card dim">You are out. The rest play on.</div>`}${shown}<button class="btn hot" data-act="ponext">Play the next round</button>`;
}

// ---------- summer: who stays, then the lottery ----------
function expiring() { const m = me(); return [...m.athletes, ...m.rules, m.region, m.coach].filter((c) => c && c.seasons <= 1); }
function summerScreen() {
  const ex = expiring();
  return `<div class="top"><b>Summer</b><span>Season ${L.season} is over</span></div>
  <div class="card"><div class="eye"><span>Contracts ending</span><span>keep at the price tag</span></div>
  ${ex.map((c) => { const tag = c.kind === 'athlete' ? price(c) : c.price, on = ui.keep[c.id] !== false;
    return `<button class="r" style="grid-template-columns:1fr auto auto" data-act="keep" data-v="${c.id}"><div><b>${esc(c.name)}</b><small>${c.kind === 'athlete' ? `Overall ${overall(c)} · age ${c.age}` : c.kind === 'rule' ? 'House rule' : c.kind === 'coach' ? 'Head coach' : 'Region'}</small></div><span class="num dim">${one(tag)}</span><span class="chip ${on ? 'f' : ''}" style="--c:var(--ink)">${on ? 'Keep' : 'Let go'}</span></button>`; }).join('') || '<div class="dim">Nothing ends this summer.</div>'}</div>
  <div class="dim sm-t c" style="margin-bottom:11px">Anything you let go joins the draft board.</div>
  <button class="btn hot" data-act="lottery">Run the lottery</button>`;
}
function lotteryScreen() {
  const order = L.draft.order, n = ui.shown, done = n >= order.length;
  const drawing = n < 3, win = drawing && ui.drawn ? order[n] : null;
  return `<div class="top"><b>Lottery</b><span>Season ${L.season} draft order</span></div>
  <div class="drum ${win ? 'done' : ''}">${drawing ? L.teams.map((t, i) => `<div class="ball ${t.id === win ? 'win' : ''}" style="left:${8 + ((i * 37) % 84)}%;top:${10 + ((i * 53) % 70)}px;--dx:${((i * 29) % 40) - 20}px;--dy:${((i * 17) % 30) - 15}px;animation-delay:-${i * 0.13}s">${t.you ? '★' : i + 1}</div>`).join('') : `<div class="c" style="color:#fff;padding-top:44px;font-weight:700">The rest go worst to best.</div>`}</div>
  <div class="card">${order.slice(0, n).map((id, i) => `<div class="slot ${i === n - 1 ? 'new' : ''}"><span class="rank">${i + 1}</span><b>${esc(team(id).name)}</b><span class="dim sm-t">${i < 3 ? 'drawn' : ''}</span></div>`).join('') || '<div class="dim c">The first three picks are drawn. The earlier you went out, the more chances.</div>'}</div>
  ${done ? `<div class="card"><div class="eye"><span>Your athletes over the summer</span></div>${(ui.changes || []).filter((c) => c.team === me().id).map((c) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(c.name)}</b><small>${c.why}</small></div><b class="num ${c.to > c.from ? 'up' : c.to < c.from ? 'down' : 'dim'}">${c.from} → ${c.to}</b></div>`).join('')}</div><button class="btn hot" data-act="todraft">Go to the draft</button>` : `<button class="btn hot" data-act="draw">${drawing ? 'Draw pick ' + (n + 1) : 'Show the rest'}</button>`}`;
}

// ---------- draw and act ----------
function render() {
  const app = $('#app');
  if (!L) { app.innerHTML = start(); $('#tabs').innerHTML = ''; return; }
  if (L.phase === 'draft' && ui.tab === 'League') ui.tab = 'Draft';
  app.innerHTML = { League: leagueScreen, Team: teamScreen, Draft: () => (L.phase === 'draft' ? draftScreen() : `<div class="top"><b>Draft</b></div><div class="card dim">The next draft is after the playoffs. ${L.board.filter((c) => c.kind === 'athlete').length} athletes are on the board.</div>`), Rules: rulesScreen }[ui.tab]();
  $('#tabs').innerHTML = ['League', 'Team', 'Draft', 'Rules'].map((t) => `<button class="${ui.tab === t ? 'on' : ''}" data-act="tab" data-v="${t}"><svg viewBox="0 0 24 24">${ICON[t]}</svg>${t}</button>`).join('');
  const sh = $('#sheet'); sh.hidden = !ui.sheet; if (ui.sheet) sh.innerHTML = `<div class="in ${ui.sheetKey === String(ui.sheet) ? '' : 'new'}">${ui.sheet[0] === 'athlete' ? athleteSheet(ui.sheet[1]) : gameSheet(ui.sheet[1])}</div>`;
  ui.sheetKey = ui.sheet ? String(ui.sheet) : null;
}
let timer = null;
function draftTick() {
  clearTimeout(timer); if (!L || L.phase !== 'draft') return;
  const t = onClock(L); if (!t) { L.phase = 'season'; ui.tab = 'League'; save(); return render(); }
  if (!t.you) { timer = setTimeout(() => { autoPick(L, t.id); if (L.phase !== 'draft') ui.tab = 'League'; save(); render(); draftTick(); }, ui.fast ? 0 : 420); return; }
  ui.fast = false;
  timer = setTimeout(() => { ui.clock--; if (ui.clock <= 0) { autoPick(L, t.id); ui.clock = PICK_SECONDS; save(); render(); } else { const c = $('#clock'); if (c && ui.tab === 'Draft' && !ui.sheet) render(); } draftTick(); }, 1000);
}
const acts = {
  found() { L = foundLeague(Math.floor(Math.random() * 1e6) + 1, { name: ($('#teamname').value || 'Your team').trim() }); ui.tab = 'Draft'; ui.clock = PICK_SECONDS; draftTick(); },
  tab(v) { ui.tab = v; }, kind(v) { ui.kind = v; }, sort(v) { ui.sort = v; }, close() { ui.sheet = null; }, gv(v) { ui.gameView = v; },
  athlete(v) { ui.sheet = ['athlete', v]; }, game(v) { ui.sheet = ['game', +v]; ui.gameView = 'Impact'; },
  skip() { ui.fast = true; draftTick(); },
  pick(v) { const c = L.board.find((x) => x.id === v); take(L, me().id, v, c.kind === 'athlete' && c.age < 25 ? 3 : 2); ui.clock = PICK_SECONDS; if (L.phase !== 'draft') ui.tab = 'League'; draftTick(); },
  play() { playStretch(L, stretchNow()); },
  playoffs() { startPlayoffs(); }, ponext() { stepPlayoffs(); }, opp(v) { stepPlayoffs(v); },
  tog(v) { const s = ui.sel; s.includes(v) ? s.splice(s.indexOf(v), 1) : s.length < 5 && s.push(v); },
  five() { ui.five = ui.sel; ui.sel = null; stepPlayoffs(); if (ui.lastPlayoff) { ui.sheet = ['game', -1]; ui.gameView = 'Impact'; } },
  summer() { L.phase = 'summer'; ui.keep = {}; },
  keep(v) { ui.keep[v] = ui.keep[v] === false; },
  lottery() { const po = L.po, out = po.out.map(team); ui.changes = endSeason(L, { out, champion: team(po.champion) }, { keep: (t, c, tag) => (t.you ? ui.keep[c.id] !== false && spent(t) - c.paid + tag <= CAP : (c.kind !== 'athlete' || overall(c) >= 66) && spent(t) - c.paid + tag <= CAP) }); L.po = null; L.phase = 'lottery'; ui.shown = 0; ui.drawn = false; },
  draw() { if (ui.shown < 3 && !ui.drawn) { ui.drawn = true; render(); setTimeout(() => { ui.shown++; ui.drawn = false; render(); }, 900); return 'wait'; } ui.shown = L.draft.order.length; },
  todraft() { L.phase = onClock(L) ? 'draft' : 'season'; ui.tab = L.phase === 'draft' ? 'Draft' : 'League'; ui.clock = PICK_SECONDS; draftTick(); },
  away(v) { const m = me(), ids = m.rules.map((c) => c.rule); m.away = v; const home = ids.filter((r) => r !== v); m.home = [home[0] ?? v, home[1] ?? home[0] ?? v]; },
  shift(v) { spendShift(L, me().id, v, $('#sf').value, $('#st').value); },
  reset() { if (confirm('Start a new league? This one is erased.')) { L = null; localStorage.removeItem(KEY); ui.tab = 'League'; } },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  if (e.target.id === 'sheet') return;
  let out; try { out = acts[b.dataset.act](b.dataset.v); } catch (err) { alert(err.message); }
  if (out === 'wait') return; if (L) save(); render();
});
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') { ui.sheet = null; render(); } });
render(); draftTick();
