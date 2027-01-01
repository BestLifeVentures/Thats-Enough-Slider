import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useSport, sportNow, overall, price, HOOPS_RULE_IDS, RULES, shiftPoints, squadNow, lineupNow } from '../public/hoops/engine/game.mjs';
import { foundLeague, autoDraft, peopleOf, spent, capOf, needs, awards, endSeason, growAfterGame, seasonStats, spendShift, cannotPlay, ROSTER } from '../public/hoops/engine/league.mjs';
import { playRound, playoffs, standings } from '../public/hoops/engine/season.mjs';
import { F_RULES, F_PLACE } from '../public/hoops/engine/football.mjs';

const hoops = () => autoDraft(foundLeague(5));
const football = (people) => foundLeague(9, { sport: 'football', people, name: 'Mine' });

test('a hoops league is the same league whether or not football has been played in between', () => {
  const before = JSON.stringify(hoops());
  const fb = autoDraft(football(peopleOf(hoops()))); for (let i = 0; i < 3; i++) playRound(fb);
  assert.equal(JSON.stringify(hoops()), before);
  assert.equal(sportNow(), null); assert.equal(squadNow(), ROSTER); assert.equal(lineupNow(), 5); assert.equal(shiftPoints(20, 10), 2);
  assert.equal(hoops().sport, undefined);
  assert.equal(HOOPS_RULE_IDS.length, 24); assert.ok(HOOPS_RULE_IDS.every((id) => !F_RULES[id] || ['wildNights', 'steadyNights'].includes(id)));
  assert.equal(RULES.wildNights.favors, 'scoring');   // a rule both sports have keeps hoops' entry
});
test('a football league has the league\'s own athletes: same name, picture, age and IQ; Speed from the body; the rest new', () => {
  const h = hoops(), people = peopleOf(h), fb = football(people), ath = fb.board.filter((c) => c.kind === 'athlete');
  assert.equal(fb.sport, 'football'); assert.equal(ath.length, 12 * 10 + 24); assert.equal(people.length, 12 * 8 + 24);
  for (const p of people) { const a = ath.find((x) => x.pid === p.pid); assert.ok(a, p.name);
    assert.deepEqual([a.name, a.face, a.age, a.iq, a[F_PLACE.speed]], [p.name, p.face, p.age, p.iq, p.body]); assert.equal(a.rookie, false); assert.ok(a.potential >= overall(a)); }
  assert.equal(ath.filter((a) => String(a.pid).startsWith('football:')).length, 24);   // a bigger squad needs more people than the league had
  const one = people[0], was = h.teams.flatMap((t) => t.athletes).concat(h.board).find((a) => a.id === one.pid), now = ath.find((a) => a.pid === one.pid);
  assert.notDeepEqual([now.scoring, now.defense, now.rebounding], [was.scoring, was.defense, was.rebounding]);
  for (const a of ath) assert.ok(Math.abs(a.athleticism - (a.scoring + a.playmaking + a.defense + a.rebounding + a.iq) / 5) <= 0.5);   // the place with no number sits at the average
  assert.equal(new Set(peopleOf(fb).map((p) => p.pid)).size, 144); assert.equal(peopleOf(fb)[0].body, ath[0][F_PLACE.speed]);
});
test('its draft: squads of ten under the same cap, football house rules, three each', () => {
  const fb = autoDraft(football(peopleOf(hoops())));
  assert.equal(fb.phase, 'season');
  for (const t of fb.teams) { assert.equal(t.athletes.length, 10); assert.ok(spent(t) <= capOf(fb) + 1e-9, t.name + ' ' + spent(t)); assert.equal(t.rules.length, 3); assert.ok(t.region && t.coach);
    assert.ok(t.rules.every((c) => F_RULES[c.rule])); assert.equal(new Set(t.rules.map((c) => c.rule)).size, 3); assert.deepEqual(Object.values(needs(t)), [0, 0, 0, 0]); }
  assert.equal(capOf(fb), 120); assert.equal(cannotPlay(fb), null);
  const a = fb.teams[0].athletes[0]; useSport('football'); const inFootball = price(a); useSport(null); assert.ok(Math.abs(inFootball - Math.max(1, (overall(a) - 50) * 0.5 * 0.8)) < 1e-9);
});
test('its season: sevens play, scores are football scores, the better sides finish higher, Shift points come by sevens', () => {
  const fb = autoDraft(football(peopleOf(hoops()))); const all = [];
  for (let i = 0; i < 22; i++) { all.push(...playRound(fb)); growAfterGame(fb, {}); }
  assert.equal(all.length, 132); assert.equal(fb.round, 22);
  for (const g of all) { assert.deepEqual(g.fives.map((f) => f.length), [7, 7]); assert.notEqual(g.score[0], g.score[1]); assert.ok(['run', 'balanced', 'pass'].includes(g.plans[0])); }
  const each = all.flatMap((g) => g.score).reduce((a, b) => a + b, 0) / all.length / 2; assert.ok(each > 18 && each < 30, String(each));
  assert.equal(fb.teams.reduce((s, t) => s + t.w, 0), 132); assert.ok(standings(fb)[0].w >= 14);
  useSport('football'); assert.equal(shiftPoints(28, 7), 3); assert.equal(shiftPoints(24, 21), 0); assert.equal(shiftPoints(7, 28), 0); useSport(null);
  const st = Object.values(seasonStats(fb)); assert.ok(st.every((a) => a.yds >= 0 && a.pts === a.yds && a.ast === a.td && a.reb === a.rec && a.stl === a.tka && a.blk === a.tkl && a.to === a.gave)); assert.ok(st.some((a) => a.td > 5));
});
test('its awards name football\'s leaders; the playoffs crown a champion; the next season begins', () => {
  const fb = autoDraft(football(peopleOf(hoops()))); for (let i = 0; i < 22; i++) playRound(fb);
  const aw = awards(fb), names = aw.list.map((a) => a.name);
  for (const n of ['Most Valuable', 'Yards leader', 'Touchdown leader', 'Catches leader', 'Tackles leader', 'Takeaways leader', 'Defender of the Year']) assert.ok(names.includes(n), n);
  assert.ok(!names.includes('Scoring champion')); assert.match(aw.list[0].line, /yards and .* touchdowns a game/); assert.equal(aw.allLeague.length, 7);
  const po = playoffs(fb); assert.ok(fb.teams.includes(po.champion)); assert.equal(po.out.length, 12);
  endSeason(fb, po); assert.equal(fb.season, 2); assert.equal(fb.phase, 'draft');
  assert.ok(fb.teams.flatMap((t) => t.athletes).every((a) => a.age < 33));   // football retires at 33
  autoDraft(fb); assert.ok(fb.teams.every((t) => t.athletes.length === 10)); playRound(fb); assert.equal(fb.round, 1);
});
test('Shift points move football\'s five numbers, never the place football has no number in', () => {
  const fb = autoDraft(football(peopleOf(hoops()))), t = fb.teams[0], a = t.athletes.find((x) => x.scoring > 45 && x.iq < 95); t.shift = 3;
  const was = [a.scoring, a.iq]; spendShift(fb, t.id, a.id, 'scoring', 'iq'); assert.deepEqual([a.scoring, a.iq], [was[0] - 1, was[1] + 1]);
  assert.throws(() => spendShift(fb, t.id, a.id, 'athleticism', 'iq')); assert.throws(() => spendShift(fb, t.id, a.id, 'iq', 'athleticism'));
  const h = hoops(), ht = h.teams[0]; ht.shift = 1; spendShift(h, ht.id, ht.athletes.find((x) => x.athleticism > 45 && x.iq < 95).id, 'athleticism', 'iq');   // in hoops it is a number like any other
});
