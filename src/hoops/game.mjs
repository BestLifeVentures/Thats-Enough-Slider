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
      t[k] = (a[k] + (floor[k] || 0) + crowd) * m * (a.teamwork ?? 1);
    }
    return t;
  });
}
const avg = (t, k) => t.reduce((s, a) => s + a[k], 0) / t.length;

/** What a point of each attribute is worth under these house rules. Used to pick a five without seeing the opponent. */
export function weights(rules = {}) {
  const w = { scoring: 1, playmaking: 1, defense: 1, rebounding: 1, athleticism: 1, iq: 1 };
  if (rules.noBlocks) w.athleticism = 0;
  if (rules.secondTries3) w.rebounding = 1.4;
  if (rules.stealPoint) w.defense = 1.3;
  return w;
}
/** The computer's five: the best of the eight for this floor and these rules. It never sees the other side. */
export function pickFive(eight, setting = {}) {
  const w = weights(setting.rules); let best = null;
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
const night = (r, t) => t.map((a) => { const n = { ...a }; for (const k of ATTRS) { const s = k === 'scoring' ? P.nightScoring : P.nightOther; n[k] = a[k] + (r() * 2 - 1) * s; } return n; });

/**
 * One game. home and away are fives; setting = { floor, crowd, rules } belongs to the home side
 * (rules: the home side's two and the one the away side brought, already put together).
 * Returns the score, each athlete's normal stats, and every turn as it happened (the play-by-play costs nothing extra).
 */
export function playGame(home, away, setting = {}, seed = 1, { log = false } = {}) {
  const r = rng(seed), rules = setting.rules || {};
  const H = night(r, totals(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0 }));
  const A = night(r, totals(away, { floor: setting.floor }));
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 };
  const score = [0, 0], plays = [];
  const say = (side, text) => { if (log) plays.push({ side, text, score: [...score] }); };
  const turn = (O, D, side) => {
    for (let tries = 0; tries < P.tries; tries++) {
      if (r() < clamp(P.lost + (avg(D, 'defense') - AVERAGE) * P.lostDefense - (avg(O, 'iq') - AVERAGE) * P.lostIq)) {
        const who = pickBy(r, O, 'playmaking'), by = pickBy(r, D, 'defense');
        stat[who.id].to++; stat[by.id].stl++;
        if (rules.stealPoint) { score[1 - side] += 1; stat[by.id].pts += 1; }
        return say(side, `${who.name} loses it. Steal, ${by.name}.`);
      }
      const shooter = pickBy(r, O, 'scoring');
      const passed = r() < clamp(P.pass + (avg(O, 'playmaking') - AVERAGE) * P.passPlaymaking);
      const passer = passed ? pickBy(r, O, 'playmaking', shooter) : null;
      let missed = true;
      if (!rules.noBlocks && r() < clamp(P.block + (avg(D, 'athleticism') - shooter.athleticism) * P.blockAthleticism)) {
        const by = pickBy(r, D, 'athleticism'); stat[by.id].blk++; say(side, `${by.name} blocks ${shooter.name}.`);
      } else {
        const three = r() < P.three;
        const p = P.make + (shooter.scoring - AVERAGE) * P.makeScoring - (avg(D, 'defense') - AVERAGE) * P.makeDefense
          + (avg(O, 'playmaking') - AVERAGE) * P.makePlaymaking - (three ? P.threeHarder : 0);
        if (r() < clamp(p)) {
          const pts = tries > 0 && rules.secondTries3 ? 3 : three ? 3 : 2;
          score[side] += pts; stat[shooter.id].pts += pts; if (passer) stat[passer.id].ast++;
          return say(side, `${passer ? passer.name + ' passes to ' + shooter.name : shooter.name}. ${pts === 3 ? 'Three' : 'Two'}.`);
        }
      }
      if (missed && r() < clamp(P.loose + (avg(O, 'rebounding') - avg(D, 'rebounding')) * P.looseRebounding)) {
        const by = pickBy(r, O, 'rebounding'); stat[by.id].reb++; say(side, `${by.name} takes the loose ball. Second try.`); continue;
      }
      const by = pickBy(r, D, 'rebounding'); stat[by.id].reb++; return;
    }
  };
  for (let i = 0; i < TURNS; i++) { turn(H, A, 0); turn(A, H, 1); }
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
