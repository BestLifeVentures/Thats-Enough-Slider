import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overall } from '../public/hoops/engine/game.mjs';
import { foundLeague, autoDraft, peopleOf, endSeason, classOf, firstNames } from '../public/hoops/engine/league.mjs';
import { playRound, playoffs } from '../public/hoops/engine/season.mjs';
import { throwerOf, playDiamond } from '../public/hoops/engine/diamond.mjs';
import '../public/hoops/engine/football.mjs';

const year = (lg, opts) => { for (let i = 0; i < 22; i++) playRound(lg); endSeason(lg, playoffs(lg), opts); return lg; };

test('a league with two sports gets one rookie class: the same people, each sport\'s own numbers', () => {
  const h = autoDraft(foundLeague(5)), fb = autoDraft(foundLeague(9, { sport: 'football', people: peopleOf(h), name: 'Mine' }));
  year(h, { taken: [...firstNames(fb)] });
  const cls = classOf(h, true); assert.equal(cls.length, 20);
  year(fb, { rookies: cls });
  const got = fb.board.filter((c) => fb.rookieClass.includes(c.id));
  assert.equal(got.length, 20);
  for (const p of cls) { const a = got.find((x) => x.pid === p.pid); assert.ok(a, p.name); assert.equal(a.name, p.name); assert.equal(a.face, p.face); assert.equal(a.age, p.age); assert.equal(a.iq, p.iq); assert.equal(a.playmaking, p.body);   // football's Speed
    assert.ok(a.rookie && a.known === false); assert.ok(a.potential >= overall(a)); }
  const others = new Set([...fb.teams.flatMap((t) => t.athletes), ...fb.board.filter((c) => c.kind === 'athlete')].filter((a) => !fb.rookieClass.includes(a.id)).map((a) => a.name.split(' ')[0]));
  assert.ok(cls.every((p) => !others.has(p.name.split(' ')[0])));   // nobody in football shares a first name with a new arrival
});
test('a class is not handed to a sport that already has those people; without a class a sport makes its own', () => {
  const h = year(autoDraft(foundLeague(5))), cls = classOf(h, true);
  const fb = autoDraft(foundLeague(9, { sport: 'football', people: peopleOf(h), name: 'Mine' })), had = new Set(peopleOf(fb).map((p) => p.pid));
  year(fb, { rookies: cls });
  const all = [...fb.teams.flatMap((t) => t.athletes), ...fb.board.filter((c) => c.kind === 'athlete')].map((a) => a.pid).filter(Boolean);
  assert.equal(new Set(all).size, all.length); assert.equal(fb.rookieClass.length, 20); assert.ok(cls.some((p) => had.has(p.pid)));
  const a = JSON.stringify(year(autoDraft(foundLeague(5)))), b = year(autoDraft(foundLeague(5))); delete b.rookieClass;
  assert.equal(JSON.stringify({ ...JSON.parse(a), rookieClass: undefined }), JSON.stringify(b));
});
test('Diamond: the best arm of the nine who start throws', () => {
  const d = autoDraft(foundLeague(3, { sport: 'diamond' })), [x, y] = d.teams, nine = (t) => [...t.athletes].sort((p, q) => q.rebounding - p.rebounding).slice(3);   // leave the three best arms out
  const arm = throwerOf(nine(x)); assert.ok(nine(x).every((a) => a.rebounding <= arm.rebounding)); assert.notEqual(arm.id, throwerOf(x.athletes).id);
  const as = (a) => ({ id: a.id, name: a.name, power: a.scoring, contact: a.playmaking, fielding: a.defense, throwing: a.rebounding, iq: a.iq });
  const arms = [arm.id, throwerOf(nine(y)).id]; let ks = 0;
  for (let seed = 1; seed <= 6; seed++) for (const [id, st] of Object.entries(playDiamond(nine(x).map(as), nine(y).map(as), {}, seed).stat)) if (st.k) { assert.ok(arms.includes(id)); ks += st.k; }
  assert.ok(ks > 10);
});
