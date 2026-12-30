// Draft Hoops — the league screen for a TV or a laptop. It only shows. With ?league=CODE it reads a league several people
// play in (no sign-in; the server has already taken out everything private). With no code it shows the league kept on this device.
import { standings } from '../engine/season.mjs';
import { seasonStats, onClock } from '../engine/league.mjs';
import { RULES, overall } from '../engine/game.mjs';
import { art, colorOf, faceUrl, kindOf, plusOf, coachUrl } from '../looks.js';

const $ = (s) => document.querySelector(s), esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const code = (new URLSearchParams(location.search).get('league') || '').toUpperCase();
let L = null, members = [], version = -1, turn = 0, shown = '', problem = '', rawSeen = null;
const team = (id) => L.teams.find((t) => t.id === id);
const owner = (t) => members.find((m) => m.team_id === t.id)?.name || (t.human ? t.owner : t.you ? 'You' : 'Computer');
const all = () => L.teams.flatMap((t) => t.athletes.map((a) => ({ a, t })));
const face = (a, t, px) => `<img class="face" src="${faceUrl(a, 240, colorOf(t))}" width="${px}" height="${px}" alt="">`;
const ord = (n) => n + (['st', 'nd', 'rd'][n - 1] || 'th');
const per = (n, g) => (g ? (n / g).toFixed(1) : '0.0');

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('#stage').style.transform = `translate(-50%,-50%) scale(${s})`; }
addEventListener('resize', fit); fit();

async function load() {
  try {
    if (code) { const r = await fetch('/api/hoops/show?code=' + code), d = await r.json(); if (!r.ok) throw new Error(d.error || 'That league could not be shown.'); if (d.version !== version) { L = d.state; members = d.members || []; version = d.version; shown = ''; } L.name = d.name; problem = ''; }
    else { const raw = localStorage.getItem('draft-hoops-league-v1'); if (raw !== rawSeen) { rawSeen = raw; L = raw ? JSON.parse(raw) : null; shown = ''; version = raw ? raw.length : -1; } if (!L) problem = 'No league on this device yet. Start one on your phone, or open this page with a league code.'; }
  } catch (e) { problem = e.message; }
  draw();
}

// ---------- the panels ----------
function standingsPanel() {
  const table = standings(L);
  return `<div class="table">${table.map((t, n) => `<div class="row ${t.you ? 'you' : ''}" style="animation-delay:${n * 45}ms;--c:#${colorOf(t)}"><span class="pos">${n + 1}</span>${t.region ? `<img class="mark" src="${art(t.region.name, 'f_auto,q_auto,w_396,c_limit')}" alt="">` : '<span></span>'}<div><b>${esc(t.name)}</b><small>${esc(owner(t))}</small><div class="wl"><u style="width:${(t.w / 22) * 100}%"></u><s style="width:${(t.l / 22) * 100}%"></s></div></div>${t.coach ? `<img class="face" src="${coachUrl(t.coach, 240, colorOf(t))}" width="84" height="84" alt="">` : '<span></span>'}<span class="rec num">${t.w}<span>–${t.l}</span></span></div>`).join('')}</div>`;
}
function resultsPanel() {
  const last = L.games.filter((g) => g.round === L.round - 1), people = Object.fromEntries(all().map((x) => [x.a.id, x]));
  return `<div class="games">${last.map((g, n) => { const h = team(g.home), a = team(g.away), hw = g.won === 'home';
    const ids = [...g.fives[0], ...g.fives[1]].filter((id) => g.stat?.[id] && people[id]), top = ids.sort((x, y) => g.stat[y].pts - g.stat[x].pts)[0], p = people[top];
    return `<div class="game" style="animation-delay:${n * 70}ms"><div><div class="side ${hw ? 'w' : ''}"><span>${esc(h.name)}</span><span class="num">${g.score[0]}</span></div><div class="side ${hw ? '' : 'w'}"><span>${esc(a.name)}</span><span class="num">${g.score[1]}</span></div></div>
      ${p ? `<div class="star">${face(p.a, p.t, 76)}<div><b>${esc(p.a.name)}</b>${g.stat[top].pts} points · ${g.stat[top].reb} rebounds · ${g.stat[top].ast} assists</div></div>` : ''}</div>`; }).join('')}</div>`;
}
function leadersPanel() {
  const by = Object.values(seasonStats(L)).filter((s) => s.g >= 3), people = Object.fromEntries(all().map((x) => [x.a.id, x]));
  return `<div class="cols">${[['pts', 'Points'], ['ast', 'Assists'], ['reb', 'Rebounds'], ['stl', 'Steals'], ['blk', 'Blocks']].map(([k, name], c) => `<div class="col" style="animation-delay:${c * 70}ms"><h3>${name}</h3>${by.filter((s) => people[s.id]).sort((x, y) => y[k] / y.g - x[k] / x.g).slice(0, 4).map((s, n) => { const p = people[s.id];
    return `<div class="lead ${n ? '' : 'first'}">${face(p.a, p.t, n ? 64 : 96)}<div><b>${esc(p.a.name)}</b><small>${esc(p.t.name)} · ${kindOf(p.a)}</small></div><div class="v num">${per(s[k], s.g)}</div></div>`; }).join('')}</div>`).join('')}</div>`;
}
function draftPanel() {
  if (L.draft.started === false) return `<div class="split"><div class="big"><div class="k">${code ? 'Join this league' : 'The draft'}</div><div class="${code ? 'code' : 't'}">${esc(code || 'Not started yet')}</div><div class="o">${code ? 'jivelife.bestlifeventures.com/hoops' : 'The host starts it'}</div></div>
  <div class="list"><h2>Draft order</h2>${L.draft.order.slice(0, 12).map((id, i) => `<div class="item"><div><b>${i + 1} · ${esc(team(id)?.name || '')}</b><small>${esc(owner(team(id)))}</small></div></div>`).join('')}</div></div>`;
  const copy = JSON.parse(JSON.stringify(L)), t = onClock(copy), left = L.draft.since ? Math.max(0, 75 - Math.floor((Date.now() - L.draft.since) / 1000)) : null;
  const best = L.board.filter((c) => c.kind === 'athlete' && c.known !== false).sort((a, b) => overall(b) - overall(a)).slice(0, 4);
  return `<div class="split"><div class="big"><div class="k">On the clock · pick ${L.draft.pick + 1}</div><div class="t">${t ? esc(team(t.id).name) : 'Draft over'}</div><div class="o">${t ? esc(owner(team(t.id))) : ''}</div>${left != null && t ? `<div class="clock num ${left <= 15 ? 'low' : ''}">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</div>` : ''}</div>
  <div style="display:grid;grid-template-rows:1fr 1fr;gap:22px"><div class="list"><h2>Last picks</h2>${L.log.slice(-4).reverse().map((x, n) => `<div class="item ${n ? '' : 'new'}"><div>${esc(x)}</div></div>`).join('') || '<div class="item dim">Nobody has picked yet.</div>'}</div>
  <div class="list"><h2>Best on the board</h2>${best.map((a) => `<div class="item">${face(a, null, 58)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · age ${a.age}</small></div><span class="r num">${overall(a)}</span></div>`).join('')}</div></div></div>`;
}
function lobbyPanel() {
  return `<div class="split"><div class="big"><div class="k">Join this league</div><div class="code">${esc(code || '')}</div><div class="o">jivelife.bestlifeventures.com/hoops</div></div>
  <div class="list"><h2>Managers · ${members.length} of 12</h2>${members.map((m) => `<div class="item"><div><b>${esc(team(m.team_id)?.name || '')}</b><small>${esc(m.name)}</small></div></div>`).join('')}<div class="item dim">The computer runs every franchise nobody takes.</div></div></div>`;
}
function playoffPanel() {
  const po = L.po, h = po.history || [], names = ['Round 1', 'Round 2', 'Semis', 'Final'], sizes = [4, 4, 2, 1];
  const mark = (t) => (t.region ? `<img src="${art(t.region.name, 'f_auto,q_auto,w_180,c_limit')}" alt="">` : '<span></span>');
  const line = (t, score, win) => `<div class="${win ? 'w' : ''}">${mark(t)}<span>${esc(t.name)}</span><b class="num">${score ?? ''}</b></div>`;
  const played = (g) => { const w = g.won === 'home' ? 0 : 1, T = [team(g.home), team(g.away)]; return `<div class="bgame">${line(T[w], g.score[w], true)}${line(T[1 - w], g.score[1 - w], false)}</div>`; };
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
const SETS = { lobby: [['Waiting for people', lobbyPanel]], draft: [['The draft', draftPanel]],
  season: [['Standings', standingsPanel], ['Last round', resultsPanel], ['League leaders', leadersPanel]],
  playoffs: [['Playoffs', playoffPanel], ['Final standings', standingsPanel]], summer: [['The season', awardsPanel], ['Final standings', standingsPanel]], lottery: [['The season', awardsPanel], ['Next draft', orderPanel]] };

function draw() {
  if (!L) { $('#head').innerHTML = '<h1><small>Draft Hoops</small>League screen</h1>'; $('#panel').innerHTML = `<div class="wait">${esc(problem || 'Loading…')}</div>`; return; }
  let set = SETS[L.phase] || SETS.season; if (L.phase === 'season' && !L.games.length) set = [set[0]];
  const i = turn % set.length, key = L.phase + i + ':' + version;
  $('#head').innerHTML = `<h1><small>${esc(L.name || 'Draft Hoops')}</small>${set[i][0]}</h1><div class="at">Season ${L.season} · ${L.phase === 'season' ? `${L.round} of 22 played` : L.phase}${code ? `<br>Join with <b>${code}</b>` : ''}</div>`;
  if (key !== shown || L.phase === 'draft') { const p = $('#panel'); const fresh = key !== shown; p.innerHTML = set[i][1](); if (fresh) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; } shown = key; }
  $('#foot').innerHTML = `<span>jivelife.bestlifeventures.com/hoops</span><span class="dots">${set.map((_, n) => `<i class="${n === i ? 'on' : ''}"></i>`).join('')}</span>`;
}
load(); setInterval(load, code ? 5000 : 2000); setInterval(() => { turn++; draw(); }, 12000); setInterval(() => { if (L?.phase === 'draft') draw(); }, 1000);
