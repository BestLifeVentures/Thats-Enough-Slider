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

/** The six totals of each athlete in a five: the floor and crowd added first, then every teammate's multipliers, then Teamwork. */
export function totals(five, { floor = {}, crowd = 0 } = {}) {
  return five.map((a, i) => {
    const t = { id: a.id, name: a.name };
    for (const k of ATTRS) {
      let m = 1;
      five.forEach((b, j) => { if (j !== i) for (const from of ATTRS) if (b.gives[from] === k) m *= multiplier(b[from]); });
      // crowd is a number here. A whole game setting carries the crowd as a word ('loud'); added as a word it made every total NaN,
      // so pickFive scored nothing and returned the first five on the roster (found 2026-12-29). A word counts as 0: the crowd's
      // lift is given to the home side only, in playGame.
      t[k] = (a[k] + (floor[k] || 0) + (typeof crowd === 'number' ? crowd : 0)) * m * (a.teamwork ?? 1);
    }
    return t;
  });
}
const avg = (t, k) => t.reduce((s, a) => s + a[k], 0) / t.length;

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
const on = (c, name) => (c && c.system === name ? c.strength || 1 : 0);
export function weights(rules = {}, coach = null) {
  const w = { scoring: 1, playmaking: 1, defense: 1, rebounding: 1, athleticism: 1, iq: 1 };
  for (const id of Object.keys(rules)) if (rules[id]) for (const [k, v] of Object.entries(RULES[id]?.weigh || {})) w[k] *= v;
  if (coach?.system) for (const [k, v] of Object.entries(SYSTEMS[coach.system]?.weigh || {})) w[k] *= 1 + (v - 1) * (coach.strength || 1) / 2;
  return w;
}
/** The computer's five: the best of the eight for this floor and these rules. It never sees the other side. */
export function pickFive(eight, setting = {}) {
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
  const r = rng(seed), rules = setting.rules || {};
  const H = night(r, totals(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0 }), rules);
  const A = night(r, totals(away, { floor: setting.floor }), rules);
  const turns = rules.longGame ? 60 : rules.shortGame ? 40 : TURNS, tryMax = rules.fourTries ? 4 : rules.oneTry ? 1 : P.tries;
  const pm = rules.noPasses ? 0.5 : rules.passingDouble ? 1.5 : 1, hot = [null, null];
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 };
  const score = [0, 0], plays = [];
  const say = (side, text) => { if (log) plays.push({ side, text, score: [...score] }); };
  const sys = setting.systems || [null, null];
  const turn = (O, D, side, late = false) => {
    const mine = sys[side], theirs = sys[1 - side];
    for (let tries = 0; tries < tryMax; tries++) {
      if (r() < clamp(P.lost * (rules.looseHands ? 2 : 1) * (rules.safeHands ? 0.5 : 1) * (1 - 0.12 * on(mine, 'careful')) * (1 + 0.12 * on(theirs, 'press')) + (avg(D, 'defense') - AVERAGE) * P.lostDefense - (avg(O, 'iq') - AVERAGE) * P.lostIq * (rules.smartGame ? 2 : 1))) {
        const who = pickBy(r, O, 'playmaking'), by = pickBy(r, D, 'defense');
        stat[who.id].to++; stat[by.id].stl++;
        if (rules.stealPoint) { score[1 - side] += 1; stat[by.id].pts += 1; }
        return say(side, `${who.name} loses it. Steal, ${by.name}.`);
      }
      const star = O.reduce((b, a) => (a.scoring > b.scoring ? a : b));
      const shooter = rules.hotHand && hot[side] ? hot[side] : rules.starBall && r() < 0.5 ? star : rules.shareBall ? O[Math.floor(r() * O.length)] : pickBy(r, O, 'scoring');
      hot[side] = null;
      const passed = pm > 0 && r() < clamp(P.pass + (avg(O, 'playmaking') - AVERAGE) * P.passPlaymaking * pm + 0.08 * on(mine, 'motion'));
      const passer = passed ? pickBy(r, O, 'playmaking', shooter) : null;
      let missed = true;
      if (!rules.noBlocks && r() < clamp((P.block + (avg(D, 'athleticism') - shooter.athleticism) * P.blockAthleticism) * (rules.blocksDouble ? 1.5 : 1) * (1 + 0.35 * on(theirs, 'wall')))) {
        const by = pickBy(r, D, 'athleticism'); stat[by.id].blk++; say(side, `${by.name} blocks ${shooter.name}.`);
        if (rules.blockPoint) { score[1 - side] += 1; stat[by.id].pts += 1; }
        if (rules.blockedToDefense) { stat[by.id].reb++; return; }
      } else {
        const three = r() < P.three;
        const p = P.make + (shooter.scoring - AVERAGE) * P.makeScoring - (avg(D, 'defense') - AVERAGE) * P.makeDefense
          + (avg(O, 'playmaking') - AVERAGE) * P.makePlaymaking * pm - (three ? P.threeHarder : 0) + (rules.openGame ? 0.06 : 0) - (rules.tightGame ? 0.06 : 0)
          + 0.012 * on(mine, 'shot') + (passer ? 0.012 * on(mine, 'motion') : 0) + (late && Math.abs(score[0] - score[1]) <= 5 ? 0.045 * on(mine, 'closer') : 0);
        if (r() < clamp(p)) {
          const pts = (tries > 0 && rules.secondTries3 ? 3 : three ? 3 : 2) + (passer && rules.passedPlus1 ? 1 : 0);
          hot[side] = shooter; score[side] += pts; stat[shooter.id].pts += pts; if (passer) stat[passer.id].ast++;
          return say(side, `${passer ? passer.name + ' passes to ' + shooter.name : shooter.name}. ${pts} points.`);
        }
      }
      if (missed && tries < tryMax - 1 && r() < clamp(P.loose + (avg(O, 'rebounding') - avg(D, 'rebounding')) * P.looseRebounding * (rules.looseCoin ? 0.5 : 1) + 0.04 * on(mine, 'glass'))) {
        const by = pickBy(r, O, 'rebounding'); stat[by.id].reb++; say(side, `${by.name} takes the loose ball. Second try.`); continue;
      }
      const by = pickBy(r, D, 'rebounding'); stat[by.id].reb++; return;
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
const rule = (favors, name, line, weigh) => ({ favors, name, line, weigh });
export const RULES = {
  starBall: rule('scoring', 'Star ball', 'The best scorer takes half the tries.', { scoring: 1.2 }),
  hotHand: rule('scoring', 'Hot hand', 'Whoever scores takes the next try.', { scoring: 1.1 }),
  wildNights: rule('scoring', 'Wild nights', 'Scoring swings twice as far.'),
  steadyNights: rule('scoring', 'Steady nights', 'Nobody has a good or bad night.'),
  passedPlus1: rule('playmaking', 'Good pass', 'A passed-to score is worth 1 more.', { playmaking: 1.4 }),
  shareBall: rule('playmaking', 'Share the ball', 'All five shoot equally.', { scoring: 0.9 }),
  passingDouble: rule('playmaking', 'Passing counts more', 'Playmaking counts one and a half times.', { playmaking: 1.5 }),
  noPasses: rule('playmaking', 'Passing counts less', 'Playmaking counts half.', { playmaking: 0.5 }),
  stealPoint: rule('defense', 'Steals are worth a point', 'A steal scores 1.', { defense: 1.3 }),
  looseHands: rule('defense', 'Loose hands', 'Twice as many lost balls.', { defense: 1.2, iq: 1.3 }),
  tightGame: rule('defense', 'Tight game', 'Every try is harder.'),
  openGame: rule('defense', 'Open game', 'Every try is easier.'),
  secondTries3: rule('rebounding', 'Second tries score 3', 'A score after a loose ball is worth 3.', { rebounding: 1.4 }),
  fourTries: rule('rebounding', 'Four tries a turn', 'One more try after a miss.', { rebounding: 1.2 }),
  oneTry: rule('rebounding', 'One try a turn', 'No second tries.', { rebounding: 0.2 }),
  looseCoin: rule('rebounding', 'Scrappy', 'Rebounding counts half.', { rebounding: 0.5 }),
  noBlocks: rule('athleticism', 'No blocks', 'Nothing is blocked.', { athleticism: 0 }),
  blockPoint: rule('athleticism', 'Blocks are worth a point', 'A block scores 1.', { athleticism: 1.4 }),
  blockedToDefense: rule('athleticism', 'Blocked means lost', 'A blocked ball goes to the blocking side.', { athleticism: 1.2 }),
  blocksDouble: rule('athleticism', 'More blocks', 'Half as many blocks again.', { athleticism: 1.5 }),
  safeHands: rule('iq', 'Safe hands', 'Half as many lost balls.', { iq: 0.6, defense: 0.8 }),
  smartGame: rule('iq', 'Smart game', 'IQ counts twice.', { iq: 2 }),
  longGame: rule('iq', 'Long game', '60 turns each.'),
  shortGame: rule('iq', 'Short game', '40 turns each.'),
};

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
export const price = (a) => Math.max(1, (overall(a) - 50) * 0.5);
/** Shift points from one game: 1 for every 5 points of the winning margin, 4 at most. Losing takes none away. */
export const shiftPoints = (mine, theirs) => (mine > theirs ? Math.min(4, Math.floor((mine - theirs) / 5)) : 0);
