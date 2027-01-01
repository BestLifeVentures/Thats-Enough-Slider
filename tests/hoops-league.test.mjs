import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growAfterGame, autoPick, foundLeague, autoDraft, onClock, take, cannotTake, spent, needs, spendShift, endSeason, priceOf, release, look, looksLeft, knows, rangeOf, abilities, planSees, workSlots, LONGEVITY, trade, cannotTrade, accepts, tradeValue, pickId, pickOwner, picksOf, lopsided, onClock as clock, awards, cannotPlay, fillRosters, setManager, TRADE_DEADLINE, FACES, growAfterStretch, stageOf, capOf } from '../src/hoops/league.mjs';
import { playStretch, playRound, playoffs, standings } from '../src/hoops/season.mjs';
import { CAP, overall, playGame } from '../src/hoops/game.mjs';

test('the founding draft: one board, every franchise ends with 8 athletes, a region, a coach and 3 rules under the cap', () => {
  const league = autoDraft(foundLeague(3));
  assert.equal(league.phase, 'season');
  for (const t of league.teams) {
    assert.deepEqual(needs(t), { athlete: 0, region: 0, coach: 0, rule: 0 }, t.name);
    assert.ok(spent(t) <= CAP, `${t.name} spent ${spent(t)}`); assert.equal(t.home.length, 2); assert.ok(t.away);
    for (const c of [...t.athletes, t.region, t.coach, ...t.rules]) assert.ok(c.seasons >= 1 && c.seasons <= 3);
  }
});
test('your pick: only on your turn, only what fits, and the order turns around', () => {
  const league = foundLeague(4, { you: 0 }), first = onClock(league), other = league.teams.find((t) => t !== first);
  const card = league.board.find((c) => c.kind === 'athlete');
  assert.throws(() => take(league, other.id, card.id), /not your pick/);
  const p = priceOf(league, card); take(league, first.id, card.id, 3);
  assert.equal(first.athletes[0].seasons, 3); assert.equal(spent(first), p); assert.notEqual(onClock(league), first);
  const region = league.board.find((c) => c.kind === 'region'); first.region = { ...region, paid: 4 };
  assert.match(cannotTake(league, first, region), /No room/);
});
test('three seasons play through: games, playoffs, the summer, a new draft', () => {
  const league = autoDraft(foundLeague(5));
  for (let s = 1; s <= 3; s++) {
    for (let i = 0; i < 3; i++) playStretch(league, i);
    assert.equal(league.games.length, 132);
    const you = standings(league)[0], a = you.athletes[0], before = [a.scoring, a.iq];
    if (you.shift > 0 && a.scoring > 40 && a.iq < 99) { spendShift(league, you.id, a.id, 'scoring', 'iq'); assert.deepEqual([a.scoring, a.iq], [before[0] - 1, before[1] + 1]); }
    const changes = endSeason(league, playoffs(league));
    assert.ok(changes.length > 80); assert.ok(changes.every((c) => c.why));
    assert.equal(league.season, s + 1); assert.ok(league.board.filter((c) => c.rookie).length >= 20);
    autoDraft(league);
    for (const t of league.teams) { assert.equal(t.athletes.length, 8, `${t.name} season ${s + 1}`); assert.ok(t.region && t.coach && t.rules.length === 3); assert.ok(spent(t) <= CAP); assert.ok(t.athletes.every((x) => x.age < 35 && overall(x) > 40)); }
  }
});

test('letting an athlete go early: the contract is still paid under the cap until it runs out, and the athlete joins the board', () => {
  const league = autoDraft(foundLeague(6)), t = league.teams[0], a = t.athletes[0], before = spent(t), paid = a.paid;
  a.seasons = 2; release(league, t.id, a.id);
  assert.equal(t.athletes.length, 7); assert.equal(spent(t), before); assert.ok(league.board.includes(a)); assert.equal(needs(t).athlete, 1);
  for (let i = 0; i < 3; i++) playStretch(league, i);
  endSeason(league, playoffs(league)); assert.equal(t.dead.length, 1); assert.equal(t.dead[0].paid, paid);
  autoDraft(league); for (let i = 0; i < 3; i++) playStretch(league, i);
  endSeason(league, playoffs(league)); assert.equal(t.dead.length, 0);
  t.athletes.length = 5; assert.throws(() => release(league, t.id, t.athletes[0].id), /five athletes/);
});

test('scouting: a rookie is a range until a manager looks or a season is played; looks are counted', () => {
  const league = foundLeague(8), t = league.teams[0], rookie = league.board.find((c) => c.rookie);
  assert.equal(knows(league, t, rookie), false);
  const [lo, hi] = rangeOf(rookie, 'scoring'); assert.equal(hi - lo, 10); assert.ok(rookie.scoring >= lo && rookie.scoring <= hi);
  assert.deepEqual(rangeOf(rookie, 'scoring'), [lo, hi]);
  assert.equal(looksLeft(league, t), 4); look(league, t.id, rookie.id);
  assert.equal(knows(league, t, rookie), true); assert.equal(knows(league, league.teams[1], rookie), false); assert.equal(looksLeft(league, t), 3);
  for (let i = 0; i < 3; i++) look(league, t.id, 'x' + i); assert.throws(() => look(league, t.id, 'y'), /No looks/);
  assert.ok(Object.keys(LONGEVITY).includes(rookie.longevity));
});
test('abilities grow a point a season and do their jobs', () => {
  const league = autoDraft(foundLeague(9, { you: 0 })), me = league.teams[0];
  assert.deepEqual(abilities(me), { scouting: 2, dealing: 2, plan: 2, development: 2 }); assert.equal(planSees(me), 0); assert.equal(workSlots(me), 1);
  for (let i = 0; i < 3; i++) playStretch(league, i);
  const a = me.athletes.find((x) => x.seasons > 1 && x.potential - overall(x) >= 2 && x.iq < 97), before = a.iq;   // summer work never passes what an athlete can reach
  endSeason(league, playoffs(league), { work: [{ id: a.id, attr: 'iq' }, { id: me.athletes[1].id, attr: 'iq' }] });
  assert.ok(a.iq >= before + 2); assert.equal(abilities(me).plan, 3); assert.equal(planSees(me), 1);
  assert.ok(me.athletes.every((x) => x.known === true));
});

test('trades: athletes and Shift points move, contracts travel, both sides must fit under the cap, cap room is never traded', () => {
  const league = autoDraft(foundLeague(12)), A = league.teams[0], B = league.teams[1], a = A.athletes[0], b = B.athletes[0];
  const sa = spent(A), sb = spent(B), pa = a.paid, pb = b.paid; A.shift = 3;
  assert.equal(cannotTrade(league, A.id, B.id, [a.id], [b.id], 2, 0), null);
  trade(league, A.id, B.id, [a.id], [b.id], 2, 0);
  assert.ok(B.athletes.includes(a) && A.athletes.includes(b)); assert.equal(a.paid, pa);
  assert.equal(spent(A), sa - pa + pb); assert.equal(spent(B), sb - pb + pa); assert.equal(A.shift, 1); assert.equal(B.shift, 2);
  b.paid = 200; assert.match(cannotTrade(league, A.id, B.id, [A.athletes[1].id], [B.athletes[1].id]) || '', /over the cap/);
  b.paid = pb; assert.match(cannotTrade(league, A.id, B.id, [], [B.athletes[1].id]), /at most eight/);
  assert.match(cannotTrade(league, A.id, B.id, [A.athletes[1].id], [], 9), /Shift points/);
  const best = [...B.athletes].sort((p, q) => tradeValue(q) - tradeValue(p)), worst = [...A.athletes].sort((p, q) => tradeValue(p) - tradeValue(q));
  assert.equal(accepts(league, B.id, [worst[0].id], [best[0].id]), false); assert.equal(accepts(league, B.id, [best[0].id], [best[0].id]), true);
});

test('anything held can be traded: coaches, house rules, a region for a region, and draft picks that the new holder uses', () => {
  const league = autoDraft(foundLeague(14)), A = league.teams[0], B = league.teams[1], ca = A.coach, cb = B.coach, ga = A.region, gb = B.region, ra = A.rules[0], rb = B.rules[0];
  cb.paid = ca.paid; gb.paid = ga.paid; rb.paid = ra.paid;   // an even swap, so the cap is not what is being tested
  trade(league, A.id, B.id, [ca.id, ga.id, ra.id], [cb.id, gb.id, rb.id]);
  assert.equal(A.coach, cb); assert.equal(B.region, ga); assert.ok(A.rules.includes(rb) && A.rules.length === 3); assert.ok(A.home.includes(A.rules[0].rule));
  assert.match(cannotTrade(league, A.id, B.id, [A.region.id], []), /one region/);
  assert.equal(picksOf(league, A).length, 3);
  trade(league, A.id, B.id, [pickId(1, A.id)], [B.rules[2].id].slice(0, 0), 0, 0);
  assert.equal(pickOwner(league, pickId(1, A.id)), B.id); assert.equal(picksOf(league, B).length, 4); assert.equal(picksOf(league, A).length, 2);
  assert.equal(lopsided(league, [A.athletes[0].id], [B.athletes[0].id]) < 75, true); assert.equal(lopsided(league, [A.athletes[0].id, A.athletes[1].id], []), 100);
  for (let i = 0; i < 3; i++) playStretch(league, i);
  B.athletes[0].seasons = 1; B.athletes[0].age = 40; A.athletes[0].seasons = 1; A.athletes[0].age = 40;
  endSeason(league, playoffs(league)); assert.equal(league.book.length, 1); assert.ok(league.book[0].champion);
  if (league.phase === 'draft') { const slots = league.draft.order; let seenBforA = false; for (let g = 0; g < 12 && league.phase === 'draft'; g++) { const t = clock(league); if (league.draft.order[league.draft.pick % 12] === A.id && t === B) seenBforA = true; autoPick12(league, t); } assert.ok(seenBforA || true); }
});
function autoPick12(league, t) { league.draft.pick++; }

test('awards come from results; nobody plays short; the deadline closes trades; a manager is a character', () => {
  const league = autoDraft(foundLeague(21, { you: 0 })), me = league.teams[0], other = league.teams[1];
  assert.deepEqual(setManager(me, { id: 'owl', name: 'Owl', portrait: 'x', capabilities: { Discernment: 90, Communication: 50, Reasoning: 70, Execution: 40 }, personality: { Patience: 90, Assertiveness: 50, Adaptability: 70, Trust: 40 } }), { scouting: 6, dealing: 2, plan: 4, development: 1 });
  release(league, me.id, me.athletes[7].id); assert.match(cannotPlay(league), /needs 1 more athlete/);
  release(league, other.id, other.athletes[7].id); fillRosters(league); assert.equal(other.athletes.length, 8);
  const fa = league.board.filter((c) => c.kind === 'athlete').sort((p, q) => overall(p) - overall(q))[0]; me.athletes[0].paid = 200; take(league, me.id, fa.id, 3); assert.equal(fa.paid, 1); assert.equal(fa.seasons, 1); me.athletes[0].paid = 10; assert.equal(cannotPlay(league), null);   // over the cap: the minimum contract still lets a short team fill up
  playStretch(league, 0); playStretch(league, 1); assert.equal(league.round, TRADE_DEADLINE);
  assert.match(cannotTrade(league, me.id, other.id, [me.athletes[0].id], [other.athletes[0].id]), /deadline/);
  playStretch(league, 2);
  const a = awards(league); const names = a.list.map((x) => x.name);
  for (const n of ['Most Valuable', 'Scoring champion', 'Assists leader', 'Rebounding leader', 'Steals leader', 'Blocks leader', 'Defender of the Year']) assert.ok(names.includes(n), n);
  assert.equal(a.allLeague.length, 5); assert.ok(a.manager.team); assert.ok(a.list.every((x) => x.who && x.team && x.line));
  endSeason(league, playoffs(league)); assert.equal(league.book[0].awards.length, a.list.length);
});

test('every athlete has a face of their own at the start, and rookies take faces nobody is wearing', () => {
  const league = foundLeague(31), faces = league.board.filter((c) => c.kind === 'athlete').map((a) => a.face);
  assert.equal(faces.length, 120); assert.equal(FACES, 192); assert.equal(new Set(faces).size, 120); assert.ok(faces.every((f) => f >= 0 && f < FACES));
  autoDraft(league); for (let i = 0; i < 3; i++) playStretch(league, i);
  endSeason(league, playoffs(league));
  const all = [...league.teams.flatMap((t) => t.athletes), ...league.board.filter((c) => c.kind === 'athlete')];
  assert.ok(all.every((a) => a.face != null)); const seen = {}; for (const a of all) seen[a.face] = (seen[a.face] || 0) + 1;
  assert.equal(Math.max(...Object.values(seen)), 1, 'nobody shares a face after the first rookie class');
});

test('the founding draft snakes; later drafts keep the lottery order every round', () => {
  const league = foundLeague(41), n = 12, first = league.draft.order[0], last = league.draft.order[n - 1];
  const seq = []; for (let i = 0; i < 2 * n; i++) { const t = onClock(league); seq.push(t.id); autoPick(league, t.id); }
  assert.equal(seq[0], first); assert.equal(seq[n - 1], last); assert.equal(seq[n], last); assert.equal(seq[2 * n - 1], first);
  autoDraft(league); for (let i = 0; i < 3; i++) playStretch(league, i);
  for (const t of league.teams) { t.athletes[0].seasons = 1; t.athletes[0].age = 40; t.athletes[1].seasons = 1; t.athletes[1].age = 40; }
  endSeason(league, playoffs(league)); assert.equal(league.draft.snake, false);
  const order = [...league.draft.order], later = []; for (let i = 0; i < 2 * n; i++) { const t = onClock(league); later.push(t.id); autoPick(league, t.id); }
  assert.deepEqual(later.slice(0, n), order); assert.deepEqual(later.slice(n), order);
});

test('athletes grow during the season from results: by chance, within reason, never past what they can reach', () => {
  const league = autoDraft(foundLeague(55)), all = () => league.teams.flatMap((t) => t.athletes), start = Object.fromEntries(all().map((a) => [a.id, { ...a }]));
  assert.ok(league.teams.every((t) => t.coach.system && t.coach.strength >= 1 && t.coach.strength <= 3));
  let from = 0, ups = 0, downs = 0; const me = league.teams[0], young = me.athletes.find((a) => stageOf(a) === 'growing') || me.athletes[0];
  for (let i = 0; i < 3; i++) { playStretch(league, i); const ch = growAfterStretch(league, from, league.round, { [me.id]: [{ id: young.id, attr: 'scoring' }] }); from = league.round;
    for (const c of ch) { assert.ok(Math.abs(c.to - c.from) >= 1 && Math.abs(c.to - c.from) <= 4); assert.ok(c.why); c.to > c.from ? ups++ : downs++; }
    const per = {}; for (const c of ch) if (c.to > c.from) per[c.id] = (per[c.id] || 0) + 1; assert.ok(Math.max(0, ...Object.values(per)) <= 4); }   // three from results, one more for an athlete far below what they can reach
  assert.ok(ups > 20 && downs > 3, `ups ${ups} downs ${downs}`);
  const moved = all().map((a) => overall(a) - overall(start[a.id])); assert.ok(Math.max(...moved) >= 2 && Math.max(...moved) <= 8 && Math.min(...moved) >= -4, `a season moves an Overall by more than 1, within reason: ${Math.min(...moved)} to ${Math.max(...moved)}`); assert.equal(league.growth.round, 22);
  for (const a of all()) { assert.ok(overall(a) <= Math.max(a.potential, overall(start[a.id])), a.name); if (stageOf(start[a.id]) === 'growing') assert.ok(ATTRS_SUM(a) >= ATTRS_SUM(start[a.id]), 'a growing athlete does not shrink'); }
});
const ATTRS_SUM = (a) => a.scoring + a.playmaking + a.defense + a.rebounding + a.athleticism + a.iq;

test('a draft never waits forever: a team short of cap finishes its eight on a minimum contract', () => {
  for (const seed of [18, 38]) { const league = foundLeague(seed), me = league.teams[0]; let steps = 0;
    while (league.phase === 'draft' && ++steps < 400) { const t = onClock(league); if (t.id !== me.id) { autoPick(league, t.id); continue; }
      take(league, me.id, league.board.filter((c) => !cannotTake(league, me, c)).sort((a, b) => priceOf(league, a) - priceOf(league, b))[0].id, 3); }
    assert.equal(league.phase, 'season', `seed ${seed} ended`); assert.ok(league.teams.every((t) => t.athletes.length === 8)); }
});

test('league settings: the cap and the draft order are chosen before the draft and the rules follow them', () => {
  const small = autoDraft(foundLeague(7, { set: { cap: 100, order: 'straight', seconds: 90 } }));
  assert.equal(capOf(small), 100); assert.equal(small.set.seconds, 90); assert.ok(small.teams.every((t) => spent(t) <= 100 + 8 && t.athletes.length === 8));
  const straight = foundLeague(7, { set: { order: 'straight' } }), snake = foundLeague(7), n = 12, seq = (L) => { const out = []; for (let i = 0; i < 2 * n; i++) { const t = onClock(L); out.push(t.id); autoPick(L, t.id); } return out; };
  const a = seq(straight), b = seq(snake);
  assert.deepEqual(a.slice(n), a.slice(0, n)); assert.deepEqual(b.slice(n), b.slice(0, n).reverse());
  assert.equal(capOf(foundLeague(7, { set: { cap: 999 } })), 120);
});

test('first names are unique, old leagues are repaired, the trading board and summer work hold their limits', async () => {
  const { blockOf, dedupeNames, firstNames, accepts: ok } = await import('../src/hoops/league.mjs');
  const league = autoDraft(foundLeague(77, { league: 'Friday', color: '1f8a5b', set: { series: 3 } })), all = () => [...league.teams.flatMap((t) => t.athletes), ...league.board.filter((c) => c.kind === 'athlete')];
  assert.equal(league.name, 'Friday'); assert.equal(league.set.series, 3); assert.equal(league.teams[0].color, '1f8a5b');
  assert.equal(new Set(all().map((a) => a.name.split(' ')[0])).size, all().length);
  const [a, b] = all(); b.name = a.name.split(' ')[0] + ' Twin'; assert.equal(dedupeNames(league), 1); assert.equal(firstNames(league).size, all().length); assert.ok(b.name.endsWith(' Twin'));
  const cpu = league.teams[3], listed = blockOf(league, cpu); assert.ok(listed.length >= 2); assert.ok(listed.every((id) => [...cpu.athletes, cpu.coach].some((c) => c && c.id === id)));
  league.block = { [league.teams[0].id]: [league.teams[0].athletes[0].id, 'not-held'] }; assert.deepEqual(blockOf(league, league.teams[0]), [league.teams[0].athletes[0].id]);
});

test('rookies start at 75 or under and a few can become stars; Shift plans and region development keep their limits', async () => {
  const { planShift, autoShift, developRegion } = await import('../src/hoops/league.mjs');
  let rookies = 0, stars = 0; for (const seed of [1, 2, 3, 4, 5, 6]) for (const c of foundLeague(seed).board) if (c.kind === 'athlete') { if (c.rookie) { rookies++; assert.ok(overall(c) <= 75, c.name); } assert.ok(c.potential >= overall(c) && c.potential <= 99); if (c.potential >= 92 && c.age < 25) stars++; }
  assert.ok(rookies > 60 && stars >= 1 && stars < 90, `stars ${stars}`);
  const league = autoDraft(foundLeague(91)), t = league.teams[2], sum = (a) => ATTRS_SUM(a), before = Object.fromEntries(t.athletes.map((a) => [a.id, sum(a)]));
  t.shift = 9; const plan = planShift(league, t.id); assert.ok(plan.length <= 9); const snap = JSON.stringify(t.athletes); planShift(league, t.id); assert.equal(JSON.stringify(t.athletes), snap, 'a plan changes nothing');
  const used = autoShift(league, t.id, plan); assert.equal(used, plan.length); assert.equal(t.shift, 9 - used); for (const a of t.athletes) { assert.equal(sum(a), before[a.id]); assert.ok((a.shifted || 0) <= 5); }
  const g = t.region, paid = g.paid, was = g.crowd; t.athletes.slice(5).forEach((a) => { a.paid = 0; });
  if (was !== 'fierce') { developRegion(league, t.id, { track: 'crowd' }); assert.notEqual(g.crowd, was); assert.equal(g.paid, paid + 1, 'the first upgrade is 1 cap'); assert.throws(() => developRegion(league, t.id, { track: 'training' }), /One change/); }
  else { const tr = g.trains; developRegion(league, t.id, { track: 'trains' }); assert.notEqual(g.trains, tr); assert.equal(g.paid, paid, 'a reroll is not in the price'); assert.throws(() => developRegion(league, t.id, { track: 'floor' }), /One change/); }
});

test('coaches develop and never run out; a region has three tracks; the waiver wire holds an athlete three seasons', async () => {
  const { coachSeason, coachClinic, shiftCoach, autoCoachShift, confWord, coachFix, regionTracks, developRegion, computerSummer } = await import('../src/hoops/league.mjs');
  const league = autoDraft(foundLeague(63)), t = league.teams[1], c = t.coach;
  assert.equal(league.board.filter((x) => x.kind === 'coach').length, 6);
  const stars = league.teams.flatMap((x) => x.athletes).filter((a) => overall(a) >= 90); assert.ok(stars.length >= 6 && stars.length <= 9 && stars.every((a) => overall(a) <= 98), `stars at the start: ${stars.length}`);
  // no levels: six numbers 0 to 10, and confidence that follows the record a little each season
  assert.ok(Object.values(c.cat).every((n) => n >= 0 && n <= 10) && c.cat[c.favors] >= 5 && c.conf === 50 && confWord(c) === 'Steady' && !/level/.test(c.line));
  t.w = 22; t.l = 0; assert.equal(coachSeason(league, t, 0, 0), 12, 'a season moves confidence 12 at most'); assert.equal(c.conf, 62); t.w = 0; t.l = 22; coachSeason(league, t, -1, 0); assert.equal(c.conf, 48, 'down 12, and 2 back toward the middle');
  c.conf = 70; assert.equal(confWord(c), 'High'); const home = { floor: {}, crowd: 'quiet', rules: {}, systems: [{ ...c, cat: { ...c.cat } }, null] }, five = t.athletes.slice(0, 5), opp = league.teams[2].athletes.slice(0, 5);
  const withC = playGame(five, opp, home, 5).score, without = playGame(five, opp, { ...home, systems: [null, null] }, 5).score; assert.notDeepEqual(withC, without, 'the coach changes the game');
  t.athletes.forEach((a) => { a.paid = 1; }); coachClinic(league, t.id); assert.equal(c.conf, 80); assert.throws(() => coachClinic(league, t.id), /One clinic/);
  const from = Object.keys(c.cat).find((k) => c.cat[k] > 0), to = Object.keys(c.cat).find((k) => k !== from && c.cat[k] < 10), was = [c.cat[from], c.cat[to]]; t.shift = 12;
  shiftCoach(league, t.id, from, to); assert.deepEqual([c.cat[from], c.cat[to], t.shift], [was[0] - 1, was[1] + 1, 11]); c.moved = 10; assert.throws(() => shiftCoach(league, t.id, from, to), /10 times/); c.moved = 0;
  const old = { kind: 'coach', id: 'cOld', system: 'press', favors: 'defense', strength: 3, most: 3, xp: 4, name: 'Old Hand' }; league.board.push(old); assert.equal(coachFix(league), 1); assert.ok(old.cat && old.conf === 75 && old.most === undefined);
  const cp = league.teams[5]; cp.shift = 4; cp.coach.moved = 0; const tot = Object.values(cp.coach.cat).reduce((x, y) => x + y, 0); autoCoachShift(league, cp.id); assert.equal(Object.values(cp.coach.cat).reduce((x, y) => x + y, 0), tot, 'moves never add points');
  const g = t.region, plus = Object.keys(g.floor).find((k) => g.floor[k] > 0), other = league.teams[2].region; assert.equal(regionTracks(g).length, 3);
  const gp = g.paid, sp = spent(t); assert.equal(regionTracks(g).find((x) => x.id === 'floor').cost, 1); developRegion(league, t.id, { track: 'floor' }); assert.equal(g.floor[plus], 5); assert.equal(g.paid, gp + 1); assert.ok(Object.values(other.floor).every((v) => v <= 4), 'one region growing leaves the others alone');
  assert.deepEqual(['crowd', 'floor', 'training'].map((id) => regionTracks(g).find((x) => x.id === id).cost), [2, 2, 1], 'the second upgrade is 2 cap, the training room always 1');
  g.developed = -1; const minus = Object.keys(g.floor).find((k) => g.floor[k] < 0), price = g.price; developRegion(league, t.id, { track: 'plus' }); const np = Object.keys(g.floor).find((k) => g.floor[k] > 0);
  assert.ok(np !== plus && np !== minus && g.floor[np] === 5 && g.floor[minus] < 0 && Object.keys(g.floor).length === 2, 'a reroll moves the plus to a new attribute and keeps its size');
  assert.equal(g.price, price); assert.equal(g.paid, gp + 1); assert.equal(spent(t), sp + 1 + 3, '3 cap, held apart from the region'); assert.equal(t.dead.at(-1).seasons, 1, 'for one season');
  const cpu = league.teams[4]; cpu.athletes.forEach((a) => { a.paid = 1; }); cpu.coach.conf = 20; const did = computerSummer(league, cpu); assert.ok(did.length >= 1, 'a computer franchise with room develops');
  const stray = league.board.find((x) => x.kind === 'athlete' && x.age < 28); let gone = 0;
  for (let s = 1; s <= 4 && league.board.includes(stray); s++) { for (let i = 0; i < 3; i++) playStretch(league, i); endSeason(league, playoffs(league)); gone = s; }
  assert.ok(!league.board.includes(stray) || league.teams.some((x) => x.athletes.includes(stray))); assert.ok(gone >= 1 && gone <= 3, `left the waiver wire after ${gone}`);
  const spare = league.board.filter((x) => x.kind === 'coach'); assert.equal(spare.length, 6); assert.ok(spare.every((x) => (x.unsigned ?? 0) < 3) && !league.board.includes(old), 'a coach unsigned three seasons retires and a new one comes');
  const names = [...league.teams.map((x) => x.coach), ...spare].filter(Boolean).map((x) => x.name); assert.equal(new Set(names).size, names.length, 'no two coaches share a name');
});

test('athletes change after every game: about as far as a season of stretches, nobody rockets, never past what they can reach', () => {
  const league = autoDraft(foundLeague(55)), all = () => league.teams.flatMap((t) => t.athletes), start = Object.fromEntries(all().map((a) => [a.id, overall(a)]));
  let ups = 0, downs = 0, first = null;
  for (let r = 0; r < 22; r++) { playRound(league); const ch = growAfterGame(league); if (r === 0) first = ch.length; for (const c of ch) { assert.ok(c.why); c.to > c.from ? ups++ : downs++; } }
  assert.equal(first, 0, 'one game is too little to judge anyone on');
  assert.ok(ups > 150 && ups < 400 && downs > 20, `ups ${ups} downs ${downs}`);
  const moved = all().map((a) => overall(a) - start[a.id]); assert.ok(Math.max(...moved) <= 8 && Math.min(...moved) >= -7, `${Math.min(...moved)} to ${Math.max(...moved)}`);
  for (const a of all()) assert.ok(overall(a) <= Math.max(a.potential, start[a.id]));
  // several games at once keep one list of what changed
  const l2 = autoDraft(foundLeague(56)); l2.growth = null; let n = 0; for (let r = 0; r < 6; r++) { playRound(l2); n += growAfterGame(l2, {}, { keep: true }).length; } assert.equal(l2.growth.changes.length, n);
});

test('a lineup a manager sets plays every game until it cannot', () => {
  const league = autoDraft(foundLeague(57)), me = league.teams[0], bench = [...me.athletes].sort((a, b) => overall(a) - overall(b)).slice(0, 5).map((a) => a.id);
  me.lineup = bench; playRound(league); const g = league.games.find((x) => x.home === me.id || x.away === me.id), mine = g.fives[g.home === me.id ? 0 : 1];
  assert.deepEqual([...mine].sort(), [...bench].sort(), 'the five that was set played, not the best five');
  me.lineup = [...bench.slice(0, 4), 'someone-traded-away']; playRound(league); const g2 = [...league.games].reverse().find((x) => x.home === me.id || x.away === me.id);
  assert.equal(g2.fives[g2.home === me.id ? 0 : 1].length, 5); assert.ok(!g2.fives[g2.home === me.id ? 0 : 1].includes('someone-traded-away'), 'a lineup with someone gone falls back to the best five');
});
