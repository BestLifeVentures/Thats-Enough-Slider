import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLeague, schedule, playStretch, standings, playoffs, lottery, STRETCHES } from '../src/hoops/season.mjs';

test('the schedule: 22 rounds, everyone plays everyone once at home and once away', () => {
  const ids = Array.from({ length: 12 }, (_, i) => 't' + i), rounds = schedule(ids);
  assert.equal(rounds.length, 22); assert.equal(STRETCHES.reduce((a, b) => a + b), 22);
  const seen = new Set();
  for (const round of rounds) { assert.equal(round.length, 6); assert.equal(new Set(round.flat()).size, 12); for (const [h, a] of round) seen.add(h + '>' + a); }
  assert.equal(seen.size, 132);
});
test('a season, the playoffs and the lottery play through', () => {
  const league = makeLeague(7);
  for (let s = 0; s < 3; s++) playStretch(league, s);
  assert.equal(league.round, 22); assert.equal(league.games.length, 132);
  for (const t of league.teams) { assert.equal(t.w + t.l, 22); assert.ok(t.shift >= 0); }
  const table = standings(league); assert.ok(table[0].w >= table[11].w);
  const picks = [];
  const p = playoffs(league, { choose: (picker, options) => { picks.push([picker.id, options.length]); return options[0]; } });
  assert.deepEqual(p.rounds.map((r) => r.length), [4, 4, 2, 1]);
  assert.equal(p.out.length, 12); assert.equal(new Set(p.out.map((t) => t.id)).size, 12); assert.equal(p.out[11], p.champion);
  assert.equal(picks[0][0], table[4].id);                       // rank 5 picks first in round one
  assert.equal(picks[4][0], table[0].id);                       // rank 1 picks first in round two
  assert.ok(!p.rounds[0].some((g) => table.slice(0, 4).some((t) => t.id === g.home || t.id === g.away)));
  const order = lottery(p.out, 3);
  assert.equal(order.length, 12); assert.equal(new Set(order).size, 12);
  let first = 0; for (let s = 1; s <= 400; s++) if (lottery(p.out, s)[0] === p.out[0]) first++;
  assert.ok(first > 30 && first < 110, 'first out wins the first pick about 22% of the time, got ' + first);
  assert.deepEqual(lottery(p.out, 3, 0), p.out);
});
