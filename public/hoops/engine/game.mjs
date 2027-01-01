// Draft Hoops — how one game is decided. A world of its own: nothing here touches the shared engine.
// Rules written down in BLV specs/OPEN_LIST.md (Jive Life → Draft Hoops). No AI, no network: plain arithmetic.

export const ATTRS = ['scoring', 'playmaking', 'defense', 'rebounding', 'athleticism', 'iq'];
export const AVERAGE = 70;          // the league average: a number here multiplies teammates by 1.00
export const PER_POINT = 0.005;     // each point above or below the average is half a percent
export const TURNS = 50;            // each team has the ball this many times
export const TEAMWORK = { strangers: 0.97, start: 1, perSeason: 0.02, most: 1.1 };
export const CROWD = { quiet: 1, loud: 2, fierce: 3 };

// Every percentage in a turn. Tuned so a point of any attribute is worth about the same.
export const P = {
  lost: 0.13, lostIq: 0.005, lostDefense: 0.0025,
  pass: 0.5, passPlaymaking: 0.01,
  block: 0.06, blockAthleticism: 0.0025,
  make: 0.45, makeScoring: 0.0023, makeDefense: 0.0012, makePlaymaking: 0.0023, three: 1 / 3, threeHarder: 0.11,
  loose: 0.27, looseRebounding: 0.005, tries: 3,
  nightScoring: 8, nightOther: 2,
};

// The sport being played. Hoops is built into this file. Another sport registers its own game here and the league code
// (the draft, the cap, trades, contracts, seasons, playoffs) runs it through the same calls. One league is open at a
// time, so the league code says which sport before it acts: useSport(league.sport).
const GAMES = {};
let NOW = null;
export function registerSport(id, x) { GAMES[id] = x; for (const [k, v] of Object.entries(x.rules || {})) if (!RULES[k]) RULES[k] = v; }   // a rule two sports share keeps its first entry
export function useSport(id) { NOW = id && id !== 'hoops' ? GAMES[id] || null : null; return NOW; }
export const sportNow = () => NOW;
/** How many athletes a franchise holds and how many play, in the sport being played. */
export const squadNow = () => NOW?.squad ?? 8, lineupNow = () => NOW?.lineup ?? 5;
/** The house rules a league of this sport drafts from. */
export const ruleIds = () => NOW?.ruleIds ?? HOOPS_RULE_IDS;

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clamp = (p) => Math.min(0.95, Math.max(0.02, p));
export const multiplier = (n) => 1 + (n - AVERAGE) * PER_POINT;
export const overall = (a) => Math.round(ATTRS.reduce((s, k) => s + a[k], 0) / ATTRS.length);

/** An athlete: six numbers, and for each number the ONE teammate attribute it multiplies (set at random, once). */
export function makeAthlete(r, { id, name, numbers } = {}) {
  const a = { id: id ?? 'a' + Math.floor(r() * 1e9), name: name ?? id ?? 'Athlete', gives: {}, teamwork: TEAMWORK.start };
  for (const k of ATTRS) { a[k] = numbers?.[k] ?? Math.round(55 + r() * 40); a.gives[k] = ATTRS[Math.floor(r() * ATTRS.length)]; }
  return a;
}
export const averageAthlete = () => { const a = { id: 'average', name: 'League average', gives: {}, teamwork: 1 }; for (const k of ATTRS) { a[k] = AVERAGE; a.gives[k] = k; } return a; };

/**
 * A region's floor is a multiplier, not a plus (Miles 2027-01-01: "Regions should be multipliers, not pluses"; measured that day, a plus
 * for both teams moved who wins by under 1 game in 100). It makes a number count for more or less there: each athlete's distance from
 * the league average in that number is stretched or squeezed, for both teams. A team built for it gains; an average one is unchanged.
 */
export const FLOOR_STEP = 0.075, FLOOR_MID = 70 /* the league average */, floorX = (v) => 1 + (v || 0) * FLOOR_STEP, onFloor = (n, v) => (v ? FLOOR_MID + (n - FLOOR_MID) * floorX(v) : n);
/** The six totals of each athlete in a five: the floor and crowd added first, then every teammate's multipliers, then Teamwork. */
export function totals(five, { floor = {}, crowd = 0, mult = null } = {}) {
  if (NOW?.totals) return NOW.totals(five, { floor, crowd, mult });
  return five.map((a, i) => {
    const t = { id: a.id, name: a.name };
    for (const k of ATTRS) {
      let m = 1;
      five.forEach((b, j) => { if (j !== i) for (const from of ATTRS) if (b.gives[from] === k) m *= multiplier(b[from]); });
      // crowd is a number here. A whole game setting carries the crowd as a word ('loud'); added as a word it made every total NaN,
      // so pickFive scored nothing and returned the first five on the roster (found 2026-12-29). A word counts as 0: the crowd's
      // lift is given to the home side only, in playGame.
      t[k] = (onFloor(a[k], floor[k]) + (typeof crowd === 'number' ? crowd : 0)) * m * (a.teamwork ?? 1) * (mult?.[k] ?? 1);   // mult: the head coach's six multipliers
    }
    return t;
  });
}
const avg = (t, k) => t.reduce((s, a) => s + a[k], 0) / t.length;
/**
 * A game plan (Miles 2026-12-31: "i need more input on game strategy"): how a side attacks. Inside leans its shooting on its
 * Rebounding and Athleticism against theirs; Outside on its Scoring and Playmaking against their Defense; Balanced on neither.
 * The right plan depends on who is across from you, and the wrong one costs as much as the right one gives.
 */
export const HOOPS_PLANS = ['inside', 'balanced', 'outside'], PLAN_POINT = 0.004;
export const planEdge = (O, D, plan) => (plan === 'inside' ? (avg(O, 'rebounding') + avg(O, 'athleticism') - avg(D, 'rebounding') - avg(D, 'athleticism')) / 2 : plan === 'outside' ? (avg(O, 'scoring') + avg(O, 'playmaking')) / 2 - avg(D, 'defense') : 0);
/** The plans of the sport being played, and the one that goes hardest at this opponent (for the Strategy card). */
export const plansNow = () => NOW?.plans ?? HOOPS_PLANS;
export function planFor(mine, theirs, setting = {}) {
  if (NOW?.plan) return NOW.plan(mine, theirs, setting);
  const O = totals(mine, { floor: setting.floor }), D = totals(theirs, { floor: setting.floor }), best = HOOPS_PLANS.map((p) => [p, planEdge(O, D, p)]).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0.5 ? best[0] : 'balanced';
}

/** What a point of each attribute is worth under these house rules. Used to pick a five without seeing the opponent. */
/**
 * A head coach's system: one line that changes one step of a turn for their own team, in every game, home and away.
 * Strength 1 to 3. `weigh` says which athletes it suits, so the computer picks a five that fits its coach.
 */
export const SYSTEMS = {
  careful: { name: 'Careful', line: 'You lose the ball less.', favors: 'iq', weigh: { scoring: 1.1 } },
  press: { name: 'Press', line: 'They lose the ball more.', favors: 'defense', weigh: { defense: 1.3 } },
  motion: { name: 'Motion', line: 'Your passes help a shot more.', favors: 'playmaking', weigh: { playmaking: 1.4 } },
  shot: { name: 'Shot doctor', line: 'Your tries go in more.', favors: 'scoring', weigh: { scoring: 1.3 } },
  glass: { name: 'Glass', line: 'You win more loose balls.', favors: 'rebounding', weigh: { rebounding: 1.4 } },
  wall: { name: 'Wall', line: 'You block more.', favors: 'athleticism', weigh: { athleticism: 1.4 } },
  tempo: { name: 'Tempo', line: 'You get more turns a game.', favors: 'athleticism', weigh: { scoring: 1.15 } },
  closer: { name: 'Closer', line: 'In a close game your late tries go in more.', favors: 'scoring', weigh: { scoring: 1.15, iq: 1.1 } },
};
/**
 * A head coach has no level (Miles 2026-12-30). They have six numbers, 0 to 10, one for each attribute: each point is half a percent
 * on that total for their whole five. And they have confidence, 0 to 100, which follows how their time with the franchise is going:
 * Low, Steady or High. Low halves what the coach gives, High adds half again. It also sets how hard their system works (1, 2, 3).
 */
export const CONF_WORDS = ['Low', 'Steady', 'High'], CONF_PART = [0.5, 1, 1.5], COACH_POINT = 0.005, COACH_MOST = 10;
export const confOf = (c) => { const v = c?.conf ?? 50; return v < 34 ? 0 : v < 67 ? 1 : 2; };
export const coachMult = (c) => (c?.cat ? Object.fromEntries(ATTRS.map((k) => [k, 1 + (c.cat[k] || 0) * COACH_POINT * CONF_PART[confOf(c)]])) : null);
const hard = (c) => (c?.cat ? confOf(c) + 1 : c?.strength || 1);
/**
 * A head coach in a sport other than hoops. Their six numbers lift the same places on the card. Their system changes steps of
 * a hoops game that another sport does not have, so there it does the plain thing: the number it favors counts a little more.
 */
export const SYSTEM_LIFT = 0.012;
export const coachLift = (c) => { if (!c) return null; const m = { ...(coachMult(c) || {}) }, fav = SYSTEMS[c.system]?.favors; if (fav) m[fav] = (m[fav] ?? 1) * (1 + SYSTEM_LIFT * hard(c)); return Object.keys(m).length ? m : null; };
const on = (c, name) => (c && c.system === name ? hard(c) : 0);
export function weights(rules = {}, coach = null) {
  const w = { scoring: 1, playmaking: 1, defense: 1, rebounding: 1, athleticism: 1, iq: 1 };
  if (NOW?.places) for (const k of ATTRS) if (!NOW.places.includes(k)) w[k] = 0;   // a place this sport has no number in is worth nothing
  for (const id of Object.keys(rules)) if (rules[id]) for (const [k, v] of Object.entries(RULES[id]?.weigh || {})) w[k] *= v;
  if (coach?.system) for (const [k, v] of Object.entries(SYSTEMS[coach.system]?.weigh || {})) w[k] *= 1 + (v - 1) * hard(coach) / 2;
  return w;
}
/** The computer's five: the best of the eight for this floor and these rules. It never sees the other side. */
export function pickFive(eight, setting = {}) {
  if (NOW?.pick) return NOW.pick(eight, setting);
  const w = weights(setting.rules, setting.coach); let best = null;
  const n = eight.length, idx = [0, 1, 2, 3, 4];
  for (;;) {
    const five = idx.map((i) => eight[i]), t = totals(five, setting);
    const score = ATTRS.reduce((s, k) => s + w[k] * avg(t, k), 0);
    if (!best || score > best.score) best = { score, five };
    let i = 4; while (i >= 0 && idx[i] === n - 5 + i) i--;
    if (i < 0) break; idx[i]++; for (let j = i + 1; j < 5; j++) idx[j] = idx[j - 1] + 1;
  }
  return best.five;
}

const pickBy = (r, t, k, skip) => {
  const w = t.map((a) => (a === skip ? 0 : Math.max(1, a[k] - 40))); let x = r() * w.reduce((s, v) => s + v, 0);
  for (let i = 0; i < t.length; i++) { x -= w[i]; if (x <= 0) return t[i]; } return t[t.length - 1];
};
const night = (r, t, rules) => t.map((a) => { const n = { ...a }; for (const k of ATTRS) { const s = rules.steadyNights ? 0 : k === 'scoring' ? P.nightScoring * (rules.wildNights ? 2 : 1) : P.nightOther; n[k] = a[k] + (r() * 2 - 1) * s; } return n; });

/**
 * One game. home and away are fives; setting = { floor, crowd, rules } belongs to the home side
 * (rules: the home side's two and the one the away side brought, already put together).
 * Returns the score, each athlete's normal stats, and every turn as it happened (the play-by-play costs nothing extra).
 */
export function playGame(home, away, setting = {}, seed = 1, { log = false } = {}) {
  if (NOW?.play) return NOW.play(home, away, setting, seed, { log });
  const r = rng(seed), rules = setting.rules || {};
  const H = night(r, totals(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0, mult: coachMult(setting.systems?.[0]) }), rules);
  const A = night(r, totals(away, { floor: setting.floor, mult: coachMult(setting.systems?.[1]) }), rules);
  const turns = rules.longGame ? 60 : rules.shortGame ? 40 : TURNS, tryMax = rules.fourTries ? 4 : rules.oneTry ? 1 : P.tries;
  const pm = rules.noPasses ? 0.5 : rules.passingDouble ? 1.5 : 1, hot = [null, null];
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 };
  const score = [0, 0], plays = [];
  let pos = 0;   // which possession this is, counted across both teams
  // Where a play happened is for show (Miles 2026-12-31: "it could be random just a fun visual"): a place that fits the play,
  // from dice of its own, so the game is the same game with or without it and every screen shows the same spot.
  const r2 = log ? rng((seed ^ 0x9e3779b9) >>> 0) : null, between = (lo, hi) => Math.round(lo + r2() * (hi - lo));
  const spot = (ev) => (ev?.ev === 'score' ? { x: ev.pts - (ev.plus || 0) >= 3 ? between(60, 72) : between(78, 93) } : ev?.ev === 'miss' ? { x: between(64, 92) } : ev?.ev === 'block' ? { x: between(85, 93) } : ev?.ev === 'steal' ? { x: between(42, 72) } : { x: between(88, 95) });
  const say = (side, text, ev) => { if (log) plays.push({ side, pos, text, score: [...score], ...ev, ...spot(ev), y: between(16, 84) }); };   // ev: what happened, for the court (kind, who, with)
  const sys = setting.systems || [null, null];
  const turn = (O, D, side, late = false) => {
    const mine = sys[side], theirs = sys[1 - side]; pos++;
    for (let tries = 0; tries < tryMax; tries++) {
      if (r() < clamp(P.lost * (rules.looseHands ? 2 : 1) * (rules.safeHands ? 0.5 : 1) * (1 - 0.12 * on(mine, 'careful')) * (1 + 0.12 * on(theirs, 'press')) + (avg(D, 'defense') - AVERAGE) * P.lostDefense - (avg(O, 'iq') - AVERAGE) * P.lostIq * (rules.smartGame ? 2 : 1))) {
        const who = pickBy(r, O, 'playmaking'), by = pickBy(r, D, 'defense');
        stat[who.id].to++; stat[by.id].stl++;
        if (rules.stealPoint) { score[1 - side] += 1; stat[by.id].pts += 1; }
        return say(side, `Steal: ${by.name} (from ${who.name})`, { ev: 'steal', who: by.name, other: who.name });
      }
      const star = O.reduce((b, a) => (a.scoring > b.scoring ? a : b));
      const shooter = rules.hotHand && hot[side] ? hot[side] : rules.starBall && r() < 0.5 ? star : rules.shareBall ? O[Math.floor(r() * O.length)] : pickBy(r, O, 'scoring');
      hot[side] = null;
      const passed = pm > 0 && r() < clamp(P.pass + (avg(O, 'playmaking') - AVERAGE) * P.passPlaymaking * pm + 0.08 * on(mine, 'motion'));
      const passer = passed ? pickBy(r, O, 'playmaking', shooter) : null;
      let missed = true, blocked = false;
      if (!rules.noBlocks && r() < clamp((P.block + (avg(D, 'athleticism') - shooter.athleticism) * P.blockAthleticism) * (rules.blocksDouble ? 1.5 : 1) * (1 + 0.35 * on(theirs, 'wall')))) {
        const by = pickBy(r, D, 'athleticism'); stat[by.id].blk++;
        if (rules.blockPoint) { score[1 - side] += 1; stat[by.id].pts += 1; }
        say(side, `Block: ${by.name} (on ${shooter.name})`, { ev: 'block', who: by.name, other: shooter.name }); blocked = true;
        if (rules.blockedToDefense) { stat[by.id].reb++; return; }
      } else {
        const three = r() < P.three;
        const p = P.make + (shooter.scoring - AVERAGE) * P.makeScoring - (avg(D, 'defense') - AVERAGE) * P.makeDefense
          + (avg(O, 'playmaking') - AVERAGE) * P.makePlaymaking * pm - (three ? P.threeHarder : 0) + (rules.openGame ? 0.06 : 0) - (rules.tightGame ? 0.06 : 0)
          + planEdge(O, D, setting.plans?.[side]) * PLAN_POINT + 0.012 * on(mine, 'shot') + (passer ? 0.012 * on(mine, 'motion') : 0) + (late && Math.abs(score[0] - score[1]) <= 5 ? 0.045 * on(mine, 'closer') : 0);
        if (r() < clamp(p)) {
          const pts = (tries > 0 && rules.secondTries3 ? 3 : three ? 3 : 2) + (passer && rules.passedPlus1 ? 1 : 0);
          hot[side] = shooter; score[side] += pts; stat[shooter.id].pts += pts; if (passer) stat[passer.id].ast++;
          return say(side, `${shooter.name}: ${pts} points${passer ? ` (assist ${passer.name})` : ''}`, { ev: 'score', who: shooter.name, other: passer?.name || null, pts, plus: passer && rules.passedPlus1 ? 1 : 0, rule: passer && rules.passedPlus1 ? 'passedPlus1' : tries > 0 && rules.secondTries3 ? 'secondTries3' : undefined });   // plus: the extra point a house rule added, so the screen can say so
        }
      }
      if (missed && tries < tryMax - 1 && r() < clamp(P.loose + (avg(O, 'rebounding') - avg(D, 'rebounding')) * P.looseRebounding * (rules.looseCoin ? 0.5 : 1) + 0.04 * on(mine, 'glass'))) {
        const by = pickBy(r, O, 'rebounding'); stat[by.id].reb++; say(side, `Rebound: ${by.name}. Second try.`, { ev: 'reb', who: by.name }); continue;
      }
      const by = pickBy(r, D, 'rebounding'); stat[by.id].reb++;
      return blocked ? say(side, `Rebound: ${by.name}`, { ev: 'dreb', who: by.name }) : say(side, `Miss: ${shooter.name} (rebound ${by.name})`, { ev: 'miss', who: shooter.name, other: by.name });
    }
  };
  for (let i = 0; i < turns; i++) { const late = i >= turns - 10; turn(H, A, 0, late); turn(A, H, 1, late); }
  for (let k = 0; k < on(sys[0], 'tempo'); k++) turn(H, A, 0, true);   // Tempo: more turns for that side
  for (let k = 0; k < on(sys[1], 'tempo'); k++) turn(A, H, 1, true);
  while (score[0] === score[1]) { turn(H, A, 0); turn(A, H, 1); }   // level at the end: keep playing
  return { score, won: score[0] > score[1] ? 'home' : 'away', stat, plays };
}

/** The home side's chance to win, from replaying the same game. Runs where it is asked for (a phone); no AI. */
export function winChance(home, away, setting = {}, seed = 1, games = 500) {
  let w = 0; for (let i = 0; i < games; i++) if (playGame(home, away, setting, seed * 7919 + i).won === 'home') w++;
  return w / games;
}
/** Impact: how much this athlete moved their team's chance to win this game, against a league-average athlete in their place. */
export function impact(home, away, setting, athleteId, seed = 1, games = 500) {
  const side = home.some((a) => a.id === athleteId) ? 'home' : 'away';
  const swap = (five) => five.map((a) => (a.id === athleteId ? averageAthlete() : a));
  const mine = (h, a) => { const c = winChance(h, a, setting, seed, games); return side === 'home' ? c : 1 - c; };
  return mine(home, away) - (side === 'home' ? mine(swap(home), away) : mine(home, swap(away)));
}

/** The 24 house rules, four for each attribute. Every one is about something a manager can see on a card. */
const rule = (favors, name, line, weigh, suits) => ({ favors, name, line, weigh, suits });
export const RULES = {
  starBall: rule('scoring', 'Star ball', 'Your best scorer takes half the tries. Raises Scoring.', { scoring: 1.2 }, 'Pick it if you have one great scorer.'),
  hotHand: rule('scoring', 'Hot hand', 'Whoever scores takes the next try too. Raises Scoring a little.', { scoring: 1.1 }, 'Pick it if your scorers are better than theirs.'),
  wildNights: rule('scoring', 'Wild nights', 'Good and bad nights are twice as big, so scores jump around.', undefined, 'Pick it if you are the weaker team: more upsets.'),
  steadyNights: rule('scoring', 'Steady nights', 'Nobody has a good or bad night, so the better five wins more often.', undefined, 'Pick it if you are the stronger team.'),
  passedPlus1: rule('playmaking', 'Good pass', 'A score that came from a pass is worth 1 more. Raises Playmaking.', { playmaking: 1.4 }, 'Pick it if your five passes well.'),
  shareBall: rule('playmaking', 'Share the ball', 'All five shoot the same amount. Reduces Scoring a little.', { scoring: 0.9 }, 'Pick it if your five is even and they lean on one star.'),
  passingDouble: rule('playmaking', 'Ball movement', 'Raises Playmaking by half: passes help a shot much more.', { playmaking: 1.5 }, 'Pick it if your five passes well.'),
  noPasses: rule('playmaking', 'Iso ball', 'Reduces Playmaking by half: passes help a shot much less.', { playmaking: 0.5 }, 'Pick it if they pass better than you.'),
  stealPoint: rule('defense', 'Steals score', 'A steal is worth 1 point. Raises Defense.', { defense: 1.3 }, 'Pick it if your five defends well.'),
  looseHands: rule('defense', 'Loose hands', 'Twice as many lost balls for both teams. Raises Defense and IQ.', { defense: 1.2, iq: 1.3 }, 'Pick it if your five is smart and defends.'),
  tightGame: rule('defense', 'Tight game', 'Every try is harder, so scores are lower.', undefined, 'Pick it if you win with defense and second tries.'),
  openGame: rule('defense', 'Open game', 'Every try is easier, so scores are higher.', undefined, 'Pick it if you win by outscoring people.'),
  secondTries3: rule('rebounding', 'Second tries score 3', 'A score after you win a loose ball is worth 3. Raises Rebounding.', { rebounding: 1.4 }, 'Pick it if your five rebounds well.'),
  fourTries: rule('rebounding', 'Extra try', 'One more try after a miss. Raises Rebounding a little.', { rebounding: 1.2 }, 'Pick it if your five rebounds well.'),
  oneTry: rule('rebounding', 'One and done', 'No second tries after a miss. Reduces Rebounding to almost nothing.', { rebounding: 0.2 }, 'Pick it if they rebound much better than you.'),
  looseCoin: rule('rebounding', 'Small ball', 'Reduces Rebounding by half: a loose ball is closer to a coin flip.', { rebounding: 0.5 }, 'Pick it if they rebound better than you.'),
  noBlocks: rule('athleticism', 'No blocks', 'Nothing is blocked. Athleticism counts for nothing.', { athleticism: 0 }, 'Pick it if they are far more athletic than you.'),
  blockPoint: rule('athleticism', 'Blocks score', 'A block is worth 1 point. Raises Athleticism.', { athleticism: 1.4 }, 'Pick it if your five is athletic.'),
  blockedToDefense: rule('athleticism', 'Blocked means lost', 'A blocked ball goes to the side that blocked it. Raises Athleticism a little.', { athleticism: 1.2 }, 'Pick it if your five is athletic.'),
  blocksDouble: rule('athleticism', 'More blocks', 'Raises Athleticism by half: more tries get blocked.', { athleticism: 1.5 }, 'Pick it if your five is athletic.'),
  safeHands: rule('iq', 'Safe hands', 'Half as many lost balls for both teams. Reduces IQ and Defense.', { iq: 0.6, defense: 0.8 }, 'Pick it if they are smarter and defend better than you.'),
  smartGame: rule('iq', 'Smart game', 'IQ counts twice.', { iq: 2 }, 'Pick it if your five is the smarter one.'),
  longGame: rule('iq', 'Long game', '60 turns each instead of 50, so the better five has more time to show it.', undefined, 'Pick it if you are the stronger team.'),
  shortGame: rule('iq', 'Short game', '40 turns each instead of 50, so there are more upsets.', undefined, 'Pick it if you are the weaker team.'),
};

/** What a house rule costs under the cap: 1 for a small change (a number moves up to 20%), 2 for a medium one (up to 50%), 3 for a big
 * one (a number counts twice, or for almost nothing). A rule with no number behind it costs 1. (Miles 2026-12-29: "between 1 and 3".) */
/** Hoops' own house rules, listed before any other sport adds its rules to the table. */
export const HOOPS_RULE_IDS = Object.keys(RULES);
export const rulePrice = (id) => { const d = Math.max(0, ...Object.values(RULES[id]?.weigh || {}).map((v) => Math.abs(v - 1))); return d > 0.5 ? 3 : d > 0.2 ? 2 : 1; };

/** The twelve regions: the floor (for both fives), the crowd (home only) and what the training room grows. */
const region = (name, plus, minus, crowd, trains) => ({ name, floor: { [plus]: 4, [minus]: -3 }, crowd, trains, price: { quiet: 4, loud: 6, fierce: 8 }[crowd] });
export const REGIONS = [
  region('Pacific Northwest', 'playmaking', 'athleticism', 'loud', 'iq'), region('Golden Coast', 'scoring', 'defense', 'quiet', 'scoring'),
  region('Desert Southwest', 'athleticism', 'rebounding', 'quiet', 'athleticism'), region('Rocky Mountain', 'athleticism', 'scoring', 'fierce', 'rebounding'),
  region('Great Plains', 'rebounding', 'playmaking', 'loud', 'defense'), region('Lone Star', 'scoring', 'iq', 'fierce', 'athleticism'),
  region('Gulf Coast', 'playmaking', 'defense', 'loud', 'playmaking'), region('Deep South', 'defense', 'playmaking', 'fierce', 'rebounding'),
  region('Great Lakes', 'defense', 'scoring', 'loud', 'defense'), region('Mid-Atlantic', 'iq', 'athleticism', 'loud', 'playmaking'),
  region('New England', 'iq', 'rebounding', 'fierce', 'iq'), region('Appalachia', 'rebounding', 'iq', 'quiet', 'scoring'),
];
export const CAP = 120;
/** An athlete's price tag: half a point for each point of Overall above 50. No tiers. */
export const price = (a) => Math.max(1, (overall(a) - 50) * 0.5 * (NOW?.priceScale ?? 1));   // a bigger squad pays less each, so a full squad takes the same share of the cap
/** Shift points from one game: 1 for every 5 points of the winning margin, 4 at most. Losing takes none away. */
export const shiftPoints = (mine, theirs) => (mine > theirs ? Math.min(4, Math.floor((mine - theirs) / (NOW?.shiftEvery || 5))) : 0);
