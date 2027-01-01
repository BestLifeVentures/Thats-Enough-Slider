import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRS, playGame, planEdge, planFor, plansNow, HOOPS_PLANS, useSport } from '../public/hoops/engine/game.mjs';
import '../public/hoops/engine/football.mjs';
import { foundLeague, autoDraft } from '../public/hoops/engine/league.mjs';
import { playRound, settingOf } from '../public/hoops/engine/season.mjs';

const five = (tag, d = {}) => Array.from({ length: 5 }, (_, i) => ({ id: tag + i, name: tag + i, teamwork: 1, gives: Object.fromEntries(ATTRS.map((k) => [k, k])), ...Object.fromEntries(ATTRS.map((k) => [k, 70 + (d[k] || 0)])) }));
const wins = (X, Y, set, n = 1500) => { let w = 0; for (let i = 0; i < n; i++) if (playGame(X, Y, set, i + 1).won === 'home') w++; return w / n; };

test('hoops has three plans, and with no plan a game is the game it always was', () => {
  assert.deepEqual(HOOPS_PLANS, ['inside', 'balanced', 'outside']); assert.deepEqual(plansNow(), HOOPS_PLANS);
  const A = five('a'), B = five('b');
  assert.deepEqual(playGame(A, B, {}, 7), playGame(A, B, { plans: [null, null] }, 7));
  assert.deepEqual(playGame(A, B, {}, 7), playGame(A, B, { plans: ['balanced', 'balanced'] }, 7));
  assert.equal(planEdge(A, B, 'inside'), 0); assert.equal(planEdge(A, B, 'balanced'), 0);
});
test('the right plan helps and the wrong one hurts: inside at a side that cannot rebound, outside at a side that cannot defend', () => {
  const A = five('a'), small = five('s', { rebounding: -10, athleticism: -10 }), soft = five('d', { defense: -10 }), wall = five('w', { defense: 10 });
  assert.equal(planFor(A, small), 'inside'); assert.equal(planFor(A, soft), 'outside'); assert.equal(planFor(A, five('b')), 'balanced');
  const none = wins(A, small, {}), inside = wins(A, small, { plans: ['inside', null] });
  assert.ok(inside > none + 0.02, `${inside} ${none}`);
  assert.ok(wins(A, wall, { plans: ['outside', null] }) < wins(A, wall, {}) - 0.02);
});
test('a franchise\'s plan goes into its games; a league where nobody set one plays as before', () => {
  const a = autoDraft(foundLeague(4)), b = autoDraft(foundLeague(4));
  assert.equal(settingOf(a.teams[0], a.teams[1]).plans, undefined);
  b.teams[0].plan = 'inside';
  const ga = playRound(a), gb = playRound(b);
  assert.deepEqual(ga.filter((g) => g.home !== 't0' && g.away !== 't0').map((g) => g.score), gb.filter((g) => g.home !== 't0' && g.away !== 't0').map((g) => g.score));
  const mine = gb.find((g) => g.home === 't0' || g.away === 't0'); assert.ok(mine.setting.plans.includes('inside'));
});
test('football names its own plans', () => { useSport('football'); assert.deepEqual(plansNow(), ['run', 'balanced', 'pass']); useSport(null); assert.deepEqual(plansNow(), HOOPS_PLANS); });
