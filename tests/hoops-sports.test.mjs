import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPORTS, SPORT_ORDER, PLACES, sportOf, leagueSport, liveSports, priceScale, liftIn, carries } from '../public/hoops/engine/sports.mjs';
import { ATTRS } from '../public/hoops/engine/game.mjs';
import { ROSTER, RETIRE_AT } from '../public/hoops/engine/league.mjs';

test('five sports; hoops and football can be started', () => {
  assert.deepEqual(SPORT_ORDER, ['hoops', 'football', 'diamond', 'soccer', 'volleyball']);
  assert.deepEqual(Object.keys(SPORTS), SPORT_ORDER);
  assert.deepEqual(liveSports(), ['hoops', 'football']);
});
test('hoops is as built: its numbers, its squad and its retiring age', () => {
  assert.deepEqual(SPORTS.hoops.numbers, ATTRS); assert.deepEqual(PLACES, ATTRS);
  assert.equal(SPORTS.hoops.squad, ROSTER); assert.equal(SPORTS.hoops.play, 5); assert.equal(SPORTS.hoops.retireAt, RETIRE_AT);
});
test('each new sport: five numbers with a word each, no Leadership, three on the bench, three plans', () => {
  for (const id of SPORT_ORDER.slice(1)) { const s = SPORTS[id];
    assert.equal(s.numbers.length, 5, id); assert.ok(s.numbers.includes('iq'), id); assert.ok(!s.numbers.includes('leadership'), id);
    assert.deepEqual(Object.keys(s.words).sort(), [...s.numbers].sort(), id);
    assert.equal(s.squad - s.play, 3, id); assert.equal(s.plans.length, 3); assert.equal(s.plans[1], 'Balanced'); }
  assert.deepEqual([SPORTS.football.play, SPORTS.diamond.play, SPORTS.soccer.play, SPORTS.volleyball.play], [7, 9, 7, 6]);
});
test('every place but Athleticism points at one of the sport\'s own numbers, each used once', () => {
  for (const id of SPORT_ORDER.slice(1)) { const s = SPORTS[id], to = Object.values(s.places);
    assert.deepEqual(Object.keys(s.places), PLACES.filter((p) => p !== 'athleticism'), id);
    assert.deepEqual([...to].sort(), [...s.numbers].sort(), id); }
});
test('a lift lands on the number in the same place; Athleticism spreads over all five', () => {
  assert.deepEqual(liftIn('football', 'defense', 2), { tackling: 2 });
  assert.deepEqual(liftIn('diamond', 'scoring'), { power: 1 });
  assert.deepEqual(liftIn('hoops', 'athleticism', 3), { athleticism: 3 });
  const all = liftIn('soccer', 'athleticism', 5); assert.equal(Object.keys(all).length, 5);
  assert.ok(Math.abs(Object.values(all).reduce((a, b) => a + b, 0) - 5) < 1e-9);
});
test('prices scale so a full squad takes the same share of the cap', () => {
  assert.equal(priceScale('hoops'), 1); assert.equal(priceScale('football'), 0.8); assert.equal(priceScale('soccer'), 0.8);
  assert.ok(Math.abs(priceScale('diamond') - 2 / 3) < 1e-9); assert.ok(Math.abs(priceScale('volleyball') - 8 / 9) < 1e-9);
});
test('a saved league with no sport is a hoops league; an unknown sport falls back to hoops', () => {
  assert.equal(leagueSport({}).id, 'hoops'); assert.equal(leagueSport(null).id, 'hoops'); assert.equal(leagueSport({ sport: 'soccer' }).id, 'soccer'); assert.equal(sportOf('curling').id, 'hoops');
});
test('same name, same number: IQ everywhere, Speed between football and soccer', () => {
  assert.deepEqual(carries('hoops', 'football'), ['iq']);
  assert.deepEqual(carries('football', 'soccer').sort(), ['iq', 'speed']);
  assert.deepEqual(carries('diamond', 'volleyball'), ['iq']);
  assert.deepEqual(carries('soccer', 'volleyball'), ['iq']);
});
