import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useSport, sportNow, overall, plansNow, squadNow, lineupNow } from '../public/hoops/engine/game.mjs';
import { foundLeague, autoDraft, peopleOf, spent, capOf, awards, endSeason, growAfterGame, seasonStats } from '../public/hoops/engine/league.mjs';
import { playRound, playoffs } from '../public/hoops/engine/season.mjs';
import { SPORTS } from '../public/hoops/engine/sports.mjs';
import { S_ATTRS, S_RULES, playSoccer, bestPlanS } from '../public/hoops/engine/soccer.mjs';
import { D_ATTRS, D_RULES, playDiamond, INNINGS } from '../public/hoops/engine/diamond.mjs';
import { V_ATTRS, V_RULES, playVolleyball, SET_TO } from '../public/hoops/engine/volleyball.mjs';
import '../public/hoops/engine/football.mjs';

const flat = (attrs, n, tag, d = {}) => Array.from({ length: n }, (_, i) => ({ id: tag + i, name: tag + i, teamwork: 1, gives: Object.fromEntries(attrs.map((k) => [k, k])), ...Object.fromEntries(attrs.map((k) => [k, 70 + (d[k] || 0)])) }));
const all = (attrs, v) => Object.fromEntries(attrs.map((k) => [k, v]));
const wins = (play, X, Y, set = {}, n = 1200) => { let w = 0; for (let i = 0; i < n; i++) if (play(X, Y, set, i + 1).won === 'home') w++; return w / n; };
const GAMES = { soccer: [S_ATTRS, 7, playSoccer, S_RULES], diamond: [D_ATTRS, 9, playDiamond, D_RULES], volleyball: [V_ATTRS, 6, playVolleyball, V_RULES] };

for (const [id, [attrs, n, play, RULES]] of Object.entries(GAMES)) {
  const A = flat(attrs, n, 'a'), B = flat(attrs, n, 'b');
  test(`${id}: matches the sports file, plays the same game from the same seed, never ends level`, () => {
    assert.deepEqual([...attrs].sort(), [...SPORTS[id].numbers].sort()); assert.equal(n, SPORTS[id].play);
    assert.deepEqual(play(A, B, {}, 9, { log: true }), play(A, B, {}, 9, { log: true }));
    for (let s = 1; s <= 150; s++) { const g = play(A, B, {}, s, { log: true }); assert.notEqual(g.score[0], g.score[1]); assert.ok(g.plays.length > 10); assert.ok(g.plays.every((p) => p.text && p.ev && p.who && p.pos >= 1)); }
  });
  test(`${id}: even sides split, the better side wins more, every number is worth having`, () => {
    assert.ok(Math.abs(wins(play, A, B) - 0.5) < 0.06);
    const five = wins(play, flat(attrs, n, 'c', all(attrs, 5)), B); assert.ok(five > 0.87 && five < 0.99, String(five));
    for (const k of attrs) { const w = wins(play, flat(attrs, n, 'c', { [k]: 5 }), B); assert.ok(w > 0.54 && w < 0.74, `${k} ${w}`); }
  });
  test(`${id}: twelve house rules, a raise and a reduce for each number, each doing what it says`, () => {
    assert.equal(Object.keys(RULES).length, 12);
    for (const k of attrs) assert.deepEqual(Object.values(RULES).filter((x) => x.on === k).map((x) => (x.amp > 1 ? 'up' : 'down')).sort(), ['down', 'up'], k);
    for (const [rid, x] of Object.entries(RULES)) { if (!x.on) continue; assert.ok(x.line.includes(x.amp > 1 ? 'Raises' : 'Reduces'), rid);
      const better = flat(attrs, n, 'c', { [x.on]: 6 }), plain = wins(play, better, B, {}, 2000), ruled = wins(play, better, B, { rules: { [rid]: true } }, 2000);
      if (x.amp > 1) assert.ok(ruled > plain + 0.01, `${rid} ${ruled} ${plain}`); else assert.ok(ruled < plain - 0.01, `${rid} ${ruled} ${plain}`); }
  });
  test(`${id}: a whole league of it: the league's own athletes, its draft, season, awards, playoffs and next season`, () => {
    const hoops = autoDraft(foundLeague(5)), people = peopleOf(hoops), sp = SPORTS[id];
    const lg = foundLeague(11, { sport: id, people }); assert.equal(lg.sport, id);
    const ath = lg.board.filter((c) => c.kind === 'athlete'); assert.equal(ath.length, 12 * sp.squad + 24);
    for (const p of people.slice(0, Math.min(people.length, ath.length))) { const a = ath.find((x) => x.pid === p.pid); assert.ok(a, p.name); assert.deepEqual([a.name, a.face, a.age, a.iq], [p.name, p.face, p.age, p.iq]); }
    autoDraft(lg); assert.equal(lg.phase, 'season');
    for (const t of lg.teams) { assert.equal(t.athletes.length, sp.squad); assert.ok(spent(t) <= capOf(lg) + 1e-9); assert.equal(new Set(t.rules.map((c) => c.rule)).size, 3); assert.ok(t.rules.every((c) => RULES[c.rule])); }
    useSport(id); assert.equal(squadNow(), sp.squad); assert.equal(lineupNow(), sp.play); assert.deepEqual(plansNow(), sp.plans.map((p) => p.toLowerCase())); useSport(null);
    const games = []; for (let i = 0; i < 22; i++) { games.push(...playRound(lg)); growAfterGame(lg, {}); }
    assert.equal(games.length, 132); for (const g of games) { assert.deepEqual(g.fives.map((f) => f.length), [sp.play, sp.play]); assert.ok(plansNow() && g.plans.every((p) => sp.plans.map((x) => x.toLowerCase()).includes(p))); }
    const st = Object.values(seasonStats(lg)); assert.ok(st.length >= 12 * sp.play); assert.ok(st.every((a) => ['pts', 'ast', 'reb', 'stl', 'blk', 'to'].every((k) => Number.isFinite(a[k]))));
    const aw = awards(lg); assert.equal(aw.list[0].name, 'Most Valuable'); assert.ok(aw.list.length >= 5); assert.equal(aw.allLeague.length, sp.play); assert.ok(aw.list.every((a) => a.line && !/undefined|NaN/.test(a.line)), JSON.stringify(aw.list.map((a) => a.line)));
    const po = playoffs(lg); endSeason(lg, po); assert.equal(lg.season, 2); autoDraft(lg); assert.ok(lg.teams.every((t) => t.athletes.length === sp.squad)); playRound(lg);
    assert.equal(sportNow()?.squad, sp.squad); useSport(null);
  });
}
test('soccer: a level game goes to a shootout and the shootout decides it', () => {
  const A = flat(S_ATTRS, 7, 'a'), B = flat(S_ATTRS, 7, 'b'); let so = 0;
  for (let s = 1; s <= 300; s++) { const g = playSoccer(A, B, {}, s, { log: true }); if (g.line.so) { so++; assert.notEqual(g.line.so[0], g.line.so[1]); assert.equal(Math.abs(g.score[0] - g.score[1]), 1); assert.equal(g.plays.at(-1).ev, 'shootout'); } }
  assert.ok(so > 30 && so < 120, String(so));
  assert.equal(bestPlanS(flat(S_ATTRS, 7, 'c', { shooting: 8 }), B), 'attack'); assert.equal(bestPlanS(A, flat(S_ATTRS, 7, 'c', { shooting: 8 })), 'defend');
});
test('Diamond: seven innings, three outs a half, runners on base come from the game, the runs add up', () => {
  const A = flat(D_ATTRS, 9, 'a'), B = flat(D_ATTRS, 9, 'b');
  for (let s = 1; s <= 120; s++) { const g = playDiamond(A, B, {}, s, { log: true }); assert.ok(g.line.innings >= INNINGS);
    const runs = (ids) => ids.reduce((t, a) => t + g.stat[a.id].r, 0); assert.equal(runs(A), g.score[0]); assert.equal(runs(B), g.score[1]);
    assert.ok(g.plays.every((p) => Array.isArray(p.on) && p.on.length === 3 && p.outs >= 0 && p.outs <= 3));
    const halves = new Map(); for (const p of g.plays) halves.set(p.pos, p); for (const p of halves.values()) assert.equal(p.outs, 3, 'a half inning ends on the third out'); }
  const avg = (() => { let t = 0; for (let s = 1; s <= 1500; s++) { const g = playDiamond(A, B, {}, s); t += g.score[0] + g.score[1]; } return t / 3000; })(); assert.ok(avg > 2.8 && avg < 4.6, String(avg));
  const g = playDiamond(A, B, { throwers: ['a3', 'b5'] }, 4); assert.ok(g.stat.a3.k > 0 && g.stat.b5.k > 0); assert.equal(A.filter((a) => a.id !== 'a3').reduce((t, a) => t + g.stat[a.id].k, 0), 0);
});
test('volleyball: best of three sets to fifteen, win by two, and the sets add up', () => {
  const A = flat(V_ATTRS, 6, 'a'), B = flat(V_ATTRS, 6, 'b');
  for (let s = 1; s <= 150; s++) { const g = playVolleyball(A, B, {}, s, { log: true }); assert.equal(Math.max(...g.score), 2); assert.ok(g.sets.length === 2 || g.sets.length === 3);
    for (const [x, y] of g.sets) { assert.ok(Math.max(x, y) >= SET_TO); assert.ok(Math.abs(x - y) >= 2); if (Math.max(x, y) > SET_TO) assert.equal(Math.abs(x - y), 2); }
    assert.equal(g.plays.length, g.sets.flat().reduce((a, b) => a + b, 0)); assert.ok(g.plays.at(-1).setEnd); assert.deepEqual(g.plays.at(-1).sets, g.score); }
});
