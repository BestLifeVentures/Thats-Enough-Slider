import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEMS, RULES, REGIONS, CAP, price, shiftPoints, ATTRS, multiplier, makeAthlete, averageAthlete, totals, pickFive, playGame, winChance, impact, rng, overall } from '../src/hoops/game.mjs';

const plain = (id, numbers = {}) => { const a = averageAthlete(); a.id = id; a.name = id; a.gives = {}; Object.assign(a, numbers); return a; };
const five = (n, numbers) => Array.from({ length: 5 }, (_, i) => plain(n + i, numbers));

test('the multiplier comes from the number alone: 70 is 1.00, each point half a percent', () => {
  assert.equal(multiplier(70), 1); assert.equal(multiplier(84).toFixed(2), '1.07'); assert.equal(multiplier(60).toFixed(2), '0.95');
});
test('two athletes with the same number give the same multiplier to different attributes', () => {
  const juno = plain('juno', { defense: 84 }), sol = plain('sol', { defense: 84 }), mate = plain('mate');
  juno.gives = { defense: 'scoring' }; sol.gives = { defense: 'athleticism' };
  const withJuno = totals([juno, mate])[1], withSol = totals([sol, mate])[1];
  assert.equal(withJuno.scoring.toFixed(1), '74.9'); assert.equal(withJuno.athleticism, 70);
  assert.equal(withSol.athleticism.toFixed(1), '74.9'); assert.equal(withSol.scoring, 70);
});
test('Teamwork multiplies the total last; the floor stretches a number from the league average, then the crowd is added', () => {
  const a = plain('a'); a.teamwork = 1.1;
  const flat = totals([a], { floor: { athleticism: 4, scoring: -3 }, crowd: 3 })[0];
  assert.equal(flat.athleticism.toFixed(1), '80.3'); assert.equal(flat.scoring.toFixed(1), '80.3');   // an average athlete is unchanged by a floor
  a.athleticism = 80; a.scoring = 60;
  const t = totals([a], { floor: { athleticism: 4, scoring: -3 }, crowd: 3 })[0];
  assert.equal(t.athleticism.toFixed(1), '94.6'); assert.equal(t.scoring.toFixed(1), '71.8');   // 70 + 10 x 1.30, and 70 - 10 x 0.775
});
test('an athlete is made with six numbers and one target for each', () => {
  const a = makeAthlete(rng(5), { id: 'x' });
  for (const k of ATTRS) { assert.ok(a[k] >= 55 && a[k] <= 95); assert.ok(ATTRS.includes(a.gives[k])); }
  assert.ok(overall(a) > 50);
});
test('the computer picks five of eight for the floor and rules, never seeing the other side', () => {
  const eight = [...five('p'), plain('leaper', { athleticism: 99, scoring: 50 }), plain('board', { rebounding: 99, scoring: 50 }), plain('weak', { scoring: 40 })];
  eight[0].scoring = 62; eight[1].scoring = 62;
  const usual = pickFive(eight).map((a) => a.id);
  assert.equal(usual.length, 5); assert.ok(!usual.includes('weak'));
  assert.ok(!pickFive(eight, { rules: { noBlocks: true } }).some((a) => a.id === 'leaper'));
  assert.ok(pickFive(eight, { rules: { secondTries3: true } }).some((a) => a.id === 'board'));
});
test('a game: same seed same game, the stats add up to the score, and it can be watched turn by turn', () => {
  const h = five('h'), a = five('a');
  const g1 = playGame(h, a, { crowd: 'loud' }, 42, { log: true }), g2 = playGame(h, a, { crowd: 'loud' }, 42);
  assert.deepEqual(g1.score, g2.score); assert.notEqual(g1.score[0], g1.score[1]);
  const pts = (t) => t.reduce((s, x) => s + g1.stat[x.id].pts, 0);
  assert.equal(pts(h), g1.score[0]); assert.equal(pts(a), g1.score[1]);
  assert.ok(g1.plays.length > 50); assert.equal(g2.plays.length, 0);
  const s = g1.stat.h0; for (const k of ['pts', 'ast', 'reb', 'stl', 'blk', 'to']) assert.ok(s[k] >= 0);
});
test('no single attribute carries a team: a five built on one wins about half against a level five', () => {
  for (const k of ATTRS) {
    const s = five('s', { scoring: 71, playmaking: 71, defense: 71, rebounding: 71, athleticism: 71, iq: 71, [k]: 95 }), l = five('l', Object.fromEntries(ATTRS.map((x) => [x, 75])));
    const c = (winChance(s, l, {}, 3, 600) + 1 - winChance(l, s, {}, 4, 600)) / 2;
    assert.ok(c > 0.38 && c < 0.62, `${k} five wins ${Math.round(c * 100)}%`);
  }
});
test('impact: an athlete who lifts four teammates moves the chance to win more than their own numbers say', () => {
  const lifter = plain('lifter', { iq: 95 }); lifter.gives = { iq: 'scoring' };
  const home = [lifter, ...five('h').slice(1)], away = five('a');
  assert.ok(impact(home, away, {}, 'lifter', 9, 400) > 0.03);
});

test('24 house rules, four for each attribute, and every one plays a whole game', () => {
  const ids = Object.keys(RULES); assert.equal(ids.length, 24);
  for (const k of ATTRS) assert.equal(ids.filter((id) => RULES[id].favors === k).length, 4, k);
  for (const id of ids) { const g = playGame(five('h'), five('a'), { rules: { [id]: true } }, 11); assert.ok(g.score[0] !== g.score[1], id); pickFive([...five('p'), ...five('q').slice(0, 3)], { rules: { [id]: true } }); }
  assert.equal(playGame(five('h'), five('a'), { rules: { noBlocks: true } }, 5).stat.h0.blk, 0);
});
test('twelve regions: every attribute is a plus twice, a minus twice and a training twice', () => {
  assert.equal(REGIONS.length, 12);
  for (const k of ATTRS) {
    assert.equal(REGIONS.filter((r) => r.floor[k] === 4).length, 2); assert.equal(REGIONS.filter((r) => r.floor[k] === -3).length, 2); assert.equal(REGIONS.filter((r) => r.trains === k).length, 2);
  }
});
test('price has no tiers, and Shift points come from the winning margin only', () => {
  assert.equal(price(plain('a')), 10); assert.equal(price(plain('b', Object.fromEntries(ATTRS.map((k) => [k, 90])))), 20); assert.equal(CAP, 120);
  assert.equal(shiftPoints(104, 97), 1); assert.equal(shiftPoints(120, 80), 4); assert.equal(shiftPoints(90, 99), 0);
});

test('a coach is a system that changes the game for their own side: each helps, none decides a game alone', () => {
  assert.equal(Object.keys(SYSTEMS).length, 8);
  for (const id of Object.keys(SYSTEMS)) {
    const s = { system: id, strength: 3 }, c = (winChance(five('h'), five('a'), { systems: [s, null] }, 5, 700) + 1 - winChance(five('h'), five('a'), { systems: [null, s] }, 6, 700)) / 2;
    assert.ok(c > 0.5 && c < 0.68, `${id} at strength 3 wins ${Math.round(c * 100)}%`);
  }
});
