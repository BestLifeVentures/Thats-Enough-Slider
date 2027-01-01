import { test } from 'node:test';
import assert from 'node:assert/strict';
import { F_ATTRS, F_PLAY, F_SQUAD, F_RULES, DRIVES, PLANS, playFootball, pickSeven, bestPlan, winChanceF, makeFootballer, overallF, totalsF, ampOf } from '../public/hoops/engine/football.mjs';
import { SPORTS } from '../public/hoops/engine/sports.mjs';
import { rng } from '../public/hoops/engine/game.mjs';

// A plain side: everyone 70 at everything (plus what the test adds), lifting nobody.
const side = (tag, d = {}, n = F_PLAY) => Array.from({ length: n }, (_, i) => ({ id: tag + i, name: tag + i, teamwork: 1, gives: Object.fromEntries(F_ATTRS.map((k) => [k, k])), ...Object.fromEntries(F_ATTRS.map((k) => [k, 70 + (d[k] || 0)])) }));
const all = (v) => Object.fromEntries(F_ATTRS.map((k) => [k, v]));
const wins = (X, Y, set = {}, n = 1500) => { let w = 0; for (let i = 0; i < n; i++) if (playFootball(X, Y, set, i + 1).won === 'home') w++; return w / n; };
const A = side('a'), B = side('b');

test('football matches what the sports file says about it', () => {
  assert.deepEqual([...F_ATTRS].sort(), [...SPORTS.football.numbers].sort());
  assert.equal(F_PLAY, SPORTS.football.play); assert.equal(F_SQUAD, SPORTS.football.squad);
  assert.deepEqual(Object.keys(PLANS), SPORTS.football.plans.map((p) => p.toLowerCase()));
});
test('the same seed plays the same game; another seed does not', () => {
  const a = playFootball(A, B, {}, 42, { log: true }), b = playFootball(A, B, {}, 42, { log: true });
  assert.deepEqual(a, b);
  assert.notDeepEqual(playFootball(A, B, {}, 43, { log: true }).plays, a.plays);
});
test('a game is ten drives a side, never ends level, and the score is only sevens and threes', () => {
  for (let s = 1; s <= 300; s++) { const g = playFootball(A, B, {}, s, { log: true });
    assert.notEqual(g.score[0], g.score[1]); assert.ok(g.plays.length >= DRIVES * 2 && g.plays.length % 2 === 0);
    for (const i of [0, 1]) assert.equal(g.score[i], g.line.td[i] * 7 + g.line.fg[i] * 3, 'seed ' + s);
    assert.deepEqual(g.plays.at(-1).score, g.score);
    g.plays.forEach((p, k) => { assert.equal(p.pos, k + 1); assert.equal(p.side, k % 2); assert.ok(p.yard >= 0 && p.yard <= 100, p.text); assert.ok(p.text && p.ev && p.who); }); }
});
test('the light follows the drive: a touchdown reaches 100, a field goal gets close, a punt stalls further back', () => {
  const far = { td: [], fg: [], punt: [] };
  for (let s = 1; s <= 200; s++) for (const p of playFootball(A, B, {}, s, { log: true }).plays) far[p.ev]?.push(p.yard);
  assert.ok(far.td.every((y) => y === 100)); assert.ok(far.fg.every((y) => y >= 66 && y <= 88)); assert.ok(far.punt.every((y) => y >= 28 && y <= 62));
  assert.ok(Math.min(...far.fg) > Math.max(...far.punt));
});
test('the stats add up to the game', () => {
  for (let s = 1; s <= 100; s++) { const g = playFootball(A, B, { rules: { pickSix: true } }, s), sum = (ids, k) => ids.reduce((t, a) => t + g.stat[a.id][k], 0);
    assert.equal(sum(A, 'td'), g.line.td[0]); assert.equal(sum(B, 'td'), g.line.td[1]);
    assert.equal(sum(A, 'yds'), g.line.yds[0]); assert.equal(sum(B, 'tka'), g.line.lost[0]); assert.equal(sum(A, 'tka'), g.line.lost[1]);
    assert.ok(sum(A, 'tkl') > 0 && sum(B, 'rec') >= 0); }
});
test('an average side scores about three touchdowns', () => {
  let pts = 0; const n = 2000; for (let s = 1; s <= n; s++) { const g = playFootball(A, B, {}, s); pts += g.score[0] + g.score[1]; }
  const each = pts / n / 2; assert.ok(each > 18.5 && each < 23.5, String(each));
});
test('even sides split; the better side wins more; no one number is worth far more than another', () => {
  assert.ok(Math.abs(wins(A, B) - 0.5) < 0.05);
  const five = wins(side('c', all(5)), B), two = wins(side('c', all(2)), B);
  assert.ok(five > 0.9 && five < 0.985, String(five)); assert.ok(two > 0.65 && two < 0.8, String(two));
  const one = F_ATTRS.map((k) => wins(side('c', { [k]: 5 }), B));
  assert.ok(Math.min(...one) > 0.56 && Math.max(...one) < 0.69, one.join(' ')); assert.ok(Math.max(...one) - Math.min(...one) < 0.09, one.join(' '));
});
test('the plan matters: run at a side with no Strength, pass at a side with no Speed', () => {
  const soft = side('w', { strength: -10 }), slow = side('w', { speed: -10 });
  assert.equal(bestPlan(A, soft), 'run'); assert.equal(bestPlan(A, slow), 'pass');
  assert.ok(wins(A, soft, { plans: ['run', 'balanced'] }) > wins(A, soft, { plans: ['pass', 'balanced'] }) + 0.04);
  assert.ok(wins(A, slow, { plans: ['pass', 'balanced'] }) > wins(A, slow, { plans: ['run', 'balanced'] }));
});
test('every house rule names one number, raises or reduces it, and does what it says', () => {
  const by = {}; for (const [id, x] of Object.entries(F_RULES)) if (x.on) { (by[x.on] ||= []).push(x.amp > 1 ? 'up' : 'down'); assert.ok(x.line.includes(x.amp > 1 ? 'Raises' : 'Reduces'), id); assert.ok(x.line.toLowerCase().includes(x.on === 'iq' ? 'iq' : x.on), id); }
  for (const k of F_ATTRS) assert.deepEqual(by[k].sort(), ['down', 'up'], k);
  assert.equal(Object.keys(F_RULES).length, 12);
  for (const [id, x] of Object.entries(F_RULES)) { if (!x.on) continue; const better = side('c', { [x.on]: 6 }), plain = wins(better, B), ruled = wins(better, B, { rules: { [id]: true } });
    if (x.amp > 1) assert.ok(ruled > plain + 0.015, `${id} ${ruled} ${plain}`); else assert.ok(ruled < plain - 0.015, `${id} ${ruled} ${plain}`); }
  assert.equal(ampOf({ airRaid: true, rainGame: false }).skill, 1.4);
});
test('steady nights help the better side, wild nights the weaker one; the crowd helps the home side', () => {
  const better = side('c', all(2)); const steady = wins(better, B, { rules: { steadyNights: true } }, 3000), wild = wins(better, B, { rules: { wildNights: true } }, 3000);
  assert.ok(steady > wild + 0.02, `${steady} ${wild}`);
  assert.ok(wins(A, B, { crowd: 'fierce' }) > wins(A, B, { crowd: 'quiet' }) + 0.04);
});
test('pick six: a takeaway can come back for seven, only under that rule', () => {
  let with6 = 0, without = 0;
  for (let s = 1; s <= 300; s++) { with6 += playFootball(A, B, { rules: { pickSix: true } }, s, { log: true }).plays.filter((p) => p.ev === 'picksix').length; without += playFootball(A, B, {}, s, { log: true }).plays.filter((p) => p.ev === 'picksix').length; }
  assert.ok(with6 > 50); assert.equal(without, 0);
});
test('the computer picks seven of its ten, and a better seven than the first seven', () => {
  const r = rng(5), ten = Array.from({ length: F_SQUAD }, (_, i) => makeFootballer(r, { id: 'p' + i }));
  const seven = pickSeven(ten, {}, 'run'); assert.equal(seven.length, 7); assert.equal(new Set(seven.map((a) => a.id)).size, 7); assert.ok(seven.every((a) => ten.includes(a)));
  assert.ok(winChanceF(seven, ten.slice(0, 7), {}, 3, 600) > 0.5);
  assert.equal(pickSeven(ten.slice(0, 6)).length, 6);
  assert.ok(overallF(ten[0]) >= 55 && overallF(ten[0]) <= 95); assert.equal(totalsF(seven).length, 7);
});
