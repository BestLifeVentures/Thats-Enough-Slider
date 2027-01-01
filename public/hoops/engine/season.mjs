// Draft Hoops — a season: who plays whom, the standings, the playoffs and the draft lottery. No screens, no AI.
import { REGIONS, RULES, makeAthlete, pickFive, playGame, shiftPoints, rng, useSport, lineupNow } from './game.mjs';

export const STRETCHES = [8, 7, 7];   // 22 rounds: everyone twice, once at home and once away

/** A league of franchises run by the computer, for tests and for filling empty seats. */
export function makeLeague(seed = 1, size = 12) {
  const r = rng(seed), ids = Object.keys(RULES);
  return { seed, round: 0, games: [], teams: Array.from({ length: size }, (_, i) => ({
    id: 't' + i, name: 'Team ' + (i + 1), region: REGIONS[i % REGIONS.length],
    home: [ids[Math.floor(r() * 24)], ids[Math.floor(r() * 24)]], away: ids[Math.floor(r() * 24)],
    athletes: Array.from({ length: 8 }, (_, j) => makeAthlete(r, { id: `t${i}a${j}`, name: `T${i + 1}-${j + 1}` })),
    w: 0, l: 0, pf: 0, pa: 0, shift: 0,
  })) };
}

/** Every pair twice, once on each floor. Returns rounds of [homeId, awayId]. */
export function schedule(ids) {
  const t = [...ids]; if (t.length % 2) t.push(null);
  const n = t.length, first = [];
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; if (a && b) round.push(r % 2 ^ (i === 0 ? 0 : i % 2) ? [a, b] : [b, a]); }
    first.push(round); t.splice(1, 0, t.pop());
  }
  return [...first, ...first.map((round) => round.map(([h, a]) => [a, h]))];
}

/** The floor, crowd and house rules of a game: the home side's two rules and the one the away side brought. */
export const settingOf = (home, away) => ({ floor: home.region.floor, crowd: home.region.crowd, rules: { [home.home[0]]: true, [home.home[1]]: true, [away.away]: true }, systems: [coachNow(home.coach), coachNow(away.coach)], ...(home.plan || away.plan ? { plans: [home.plan || null, away.plan || null] } : {}) });
/** The coach as they are tonight, kept with the game so a replay stays the same after the coach changes. */
export const coachNow = (c) => (c?.system ? { system: c.system, strength: c.strength, conf: c.conf, cat: c.cat ? { ...c.cat } : undefined } : null);

/** A head coach makes one attribute count more for their own athletes. */
// A coach from before systems (2026-12-29) still makes one attribute count more for their own athletes; a system coach changes the game itself.
export const coached = (team, list) => (team.coach?.lifts ? list.map((x) => (x.coached ? x : { ...x, [team.coach.lifts]: x[team.coach.lifts] + team.coach.boost, coached: true })) : list);

/** One game between two franchises. Fives are picked by the computer, blind, unless given (the playoffs). */
export function playMatch(home, away, seed, { homeFive, awayFive, log = false } = {}) {
  const setting = settingOf(home, away);
  const h = coached(home, homeFive || pickFive(coached(home, home.athletes), { ...setting, coach: home.coach })), a = coached(away, awayFive || pickFive(coached(away, away.athletes), { ...setting, coach: away.coach }));
  const g = playGame(h, a, setting, seed, { log });
  return { home: home.id, away: away.id, seed, setting, fives: [h.map((x) => x.id), a.map((x) => x.id)], ...g };
}
const book = (team, mine, theirs) => { team.pf += mine; team.pa += theirs; if (mine > theirs) team.w++; else team.l++; team.shift += shiftPoints(mine, theirs); };

/** Play the next round of the regular season. Shift points are earned here and never taken away. */
/** fives: { teamId: [five athlete ids] } hand-picked for this round (the versus setting); anything missing or not five of that team's own plays the best five. */
export function playRound(league, { fives = {} } = {}) {
  useSport(league.sport);
  const rounds = schedule(league.teams.map((t) => t.id)), by = Object.fromEntries(league.teams.map((t) => [t.id, t]));
  if (league.round >= rounds.length) return [];
  const out = rounds[league.round].map(([h, a], i) => {
    // a five chosen for this one game comes first; then the lineup a manager set to play every game; else the best five
    const hand = (t) => { const ids = fives[t.id] ?? t.lineup, five = Array.isArray(ids) && new Set(ids).size === lineupNow() ? ids.map((id) => t.athletes.find((x) => x.id === id)) : null; return five && five.every(Boolean) ? five : undefined; };
    const g = playMatch(by[h], by[a], league.seed * 1000 + league.round * 50 + i, { homeFive: hand(by[h]), awayFive: hand(by[a]) });
    book(by[h], g.score[0], g.score[1]); book(by[a], g.score[1], g.score[0]);
    const { plays, ...kept } = g; league.games.push({ round: league.round, ...kept }); return g;
  });
  league.round++; return out;
}
export function playStretch(league, which) { const out = []; for (let i = 0; i < STRETCHES[which]; i++) out.push(...playRound(league)); return out; }

/** Best first: wins, then points for less points against. */
export const standings = (league) => [...league.teams].sort((a, b) => b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa) || a.id.localeCompare(b.id));

/**
 * The playoffs. Everyone is in, every round is one game. With twelve, ranks 1 to 4 sit out round one.
 * Each round the best-ranked franchise left picks who they play, then the next best; the better rank is at home.
 * choose(picker, options) returns the franchise picked (default: the lowest ranked). fives(team, setting) may hand-pick a five.
 */
export function playoffs(league, { choose, fives } = {}) {
  useSport(league.sport);
  const rank = standings(league), place = Object.fromEntries(rank.map((t, i) => [t.id, i + 1]));
  let size = 1; while (size * 2 <= rank.length) size *= 2;                 // 12 → 8
  const byes = size * 2 > rank.length && size < rank.length ? rank.slice(0, 2 * size - rank.length) : [];
  let alive = rank.filter((t) => !byes.includes(t)), waiting = byes; const rounds = [], out = [];
  for (let n = 0; alive.length + waiting.length > 1; n++) {
    if (alive.length < 2 || (n > 0 && waiting.length)) { alive = [...waiting, ...alive].sort((a, b) => place[a.id] - place[b.id]); waiting = []; }
    const left = [...alive], games = [], next = [];
    while (left.length > 1) {
      const picker = left.shift(), opp = (choose && choose(picker, left)) || left[left.length - 1];
      left.splice(left.indexOf(opp), 1);
      const setting = settingOf(picker, opp);
      const g = playMatch(picker, opp, league.seed * 5000 + n * 100 + games.length, { homeFive: fives?.(picker, setting), awayFive: fives?.(opp, setting) });
      const won = g.won === 'home' ? picker : opp; next.push(won); out.push(won === picker ? opp : picker);
      games.push({ home: picker.id, away: opp.id, score: g.score, won: won.id });
    }
    rounds.push(games); alive = next.sort((a, b) => place[a.id] - place[b.id]);
  }
  return { rounds, champion: alive[0], out: [...out, alive[0]] };            // out: first out … champion last
}

/**
 * The draft lottery. Every franchise is in it; the earlier it went out, the more chances, and steeply: chances are the square of
 * how many went out after you plus one (first out of twelve 144, champion 1), so the worst team lands a top-3 pick most years.
 * The first three picks are drawn; the rest go worst to best. `out` is the playoffs' order of going out.
 */
export function lottery(out, seed = 1, drawn = 3) {
  const r = rng(seed), pool = out.map((t, i) => ({ t, chances: (out.length - i) ** 2 })), order = [];
  for (let k = 0; k < drawn && pool.length; k++) {
    let x = r() * pool.reduce((s, p) => s + p.chances, 0), i = 0;
    for (; i < pool.length - 1; i++) { x -= pool[i].chances; if (x <= 0) break; }
    order.push(pool.splice(i, 1)[0].t);
  }
  return [...order, ...pool.map((p) => p.t)];
}
