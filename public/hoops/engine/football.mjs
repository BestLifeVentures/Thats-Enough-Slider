// Draft Party, football: one game, drive by drive. Seven a side, no positions: any seven can play, and the same seven
// play both ways. The shared rules (how athletes lift each other, Teamwork, the crowd, good and bad nights, the dice)
// are the same as hoops; only the game itself is football. Nothing here is real football: no league, team or player.
// Agreed with Miles 2026-12-31 (BLV specs/OPEN_LIST.md, Draft Hoops football).

import { rng, AVERAGE, PER_POINT, CROWD, TEAMWORK, registerSport, coachLift, onFloor } from './game.mjs';

export const F_ATTRS = ['skill', 'speed', 'tackling', 'strength', 'iq'];
export const F_PLAY = 7, F_SQUAD = 10;
export const DRIVES = 10;                       // each side has the ball this many times
export const PLANS = { run: 0.72, balanced: 0.5, pass: 0.28 };   // how much of a side's attack goes on the ground

// Every percentage in a drive. Tuned so two plain sides score about 20 each, and drafted sides that pick their best plan about 24, and a point of any number is worth about the same
// as a point of a hoops number (five points better at everything wins about 19 games in 20, in both).
export const FP = {
  td: 0.245, fg: 0.17,            // an even drive: touchdown, field goal; the rest punt
  tdEdge: 0.009, fgEdge: 0.003, edgeIq: 0.15,   // what each point of edge adds
  lost: 0.12, lostIq: 0.006, lostTackling: 0.0014, lostPass: 0.03,   // a turnover; throwing risks a little more
  pickSix: 0.3,                    // under Pick six, how many takeaways come back for 7
  start: 25,                       // a drive starts on its own 25
  night: 3,                        // how far one athlete's number moves on a good or bad night
  nightSide: 4,                    // how far a whole side moves: some nights nothing works
};

// House rules: each raises or reduces one number for both sides. A raised number counts for more, a reduced one for less.
export const F_RULES = {
  airRaid: { on: 'skill', amp: 1.4, name: 'Air raid', line: 'The ball is in the air all game. Raises Skill.' },
  rainGame: { on: 'skill', amp: 0.5, name: 'Rain game', line: 'A wet ball is hard to throw and catch. Reduces Skill.' },
  groundAndPound: { on: 'strength', amp: 1.4, name: 'Ground and pound', line: 'Games are won on the line. Raises Strength.' },
  flagRules: { on: 'strength', amp: 0.5, name: 'Flag rules', line: 'No blocking and no tackling, only flags. Reduces Strength.' },
  wideField: { on: 'speed', amp: 1.4, name: 'Wide field', line: 'More room to run into. Raises Speed.' },
  mudBowl: { on: 'speed', amp: 0.5, name: 'Mud bowl', line: 'Nobody is fast in the mud. Reduces Speed.' },
  pickSix: { on: 'tackling', amp: 1.4, name: 'Pick six', line: 'A takeaway can be run back for 7. Raises Tackling.' },
  twoHandTouch: { on: 'tackling', amp: 0.5, name: 'Two-hand touch', line: 'A touch stops the play. Reduces Tackling.' },
  noHuddle: { on: 'iq', amp: 1.5, name: 'No huddle', line: 'No time to think it over. Raises IQ.' },
  scriptedPlays: { on: 'iq', amp: 0.5, name: 'Scripted plays', line: 'Every play is called ahead of time. Reduces IQ.' },
  wildNights: { name: 'Wild nights', line: 'Good and bad nights are twice as big, so scores jump around.' },
  steadyNights: { name: 'Steady nights', line: 'Nobody has a good or bad night, so the better seven wins more often.' },
};

const clamp = (p, lo = 0.02, hi = 0.9) => Math.min(hi, Math.max(lo, p));
// Six teammates lift each athlete here, four in hoops. Each lift is scaled down so a whole side's lift adds up to the same.
export const F_PER_POINT = PER_POINT * 4 / 6;
const mult = (n) => 1 + (n - AVERAGE) * F_PER_POINT;
export const overallF = (a) => Math.round(F_ATTRS.reduce((s, k) => s + a[k], 0) / F_ATTRS.length);

/** A football athlete: five numbers, and for each the ONE teammate number it multiplies (set at random, once), as in hoops. */
export function makeFootballer(r, { id, name, numbers } = {}) {
  const a = { id: id ?? 'f' + Math.floor(r() * 1e9), name: name ?? id ?? 'Athlete', gives: {}, teamwork: TEAMWORK.start };
  for (const k of F_ATTRS) { a[k] = numbers?.[k] ?? Math.round(55 + r() * 40); a.gives[k] = F_ATTRS[Math.floor(r() * F_ATTRS.length)]; }
  return a;
}

/** The five totals of each athlete on the field: the region and crowd added first, then every teammate's multipliers, then Teamwork and the coach. */
export function totalsF(seven, { floor = {}, crowd = 0, mult: coach = null } = {}) {
  return seven.map((a, i) => {
    const t = { id: a.id, name: a.name };
    for (const k of F_ATTRS) {
      let m = 1;
      seven.forEach((b, j) => { if (j !== i) for (const from of F_ATTRS) if (b.gives?.[from] === k) m *= mult(b[from]); });
      t[k] = (onFloor(a[k], floor[k]) + (typeof crowd === 'number' ? crowd : 0)) * m * (a.teamwork ?? 1) * (coach?.[k] ?? 1);
    }
    return t;
  });
}
const avg = (t, k) => t.reduce((s, a) => s + a[k], 0) / t.length;
/** What the house rules do to each number: above 1 it counts for more, below 1 for less. */
export function ampOf(rules = {}) { const w = Object.fromEntries(F_ATTRS.map((k) => [k, 1])); for (const id of Object.keys(rules)) { const x = rules[id] && F_RULES[id]; if (x?.on) w[x.on] *= x.amp; } return w; }
// A side's five averages, with the house rules applied: a number's distance from the league average is stretched or squeezed.
const sideOf = (t, amp) => Object.fromEntries(F_ATTRS.map((k) => [k, AVERAGE + (avg(t, k) - AVERAGE) * amp[k]]));

/**
 * How much better an attack is than the defense in front of it, in points of a number. On the ground it is Strength and
 * Speed against Strength and Tackling; in the air it is Skill and Speed against Tackling and Speed. The plan sets the mix.
 */
export function edgeOf(O, D, plan = 'balanced') {
  const g = PLANS[plan] ?? PLANS.balanced;
  const run = (O.strength * 0.65 + O.speed * 0.35) - (D.strength * 0.6 + D.tackling * 0.4);
  const pass = (O.skill * 0.78 + O.speed * 0.22) - (D.tackling * 0.55 + D.speed * 0.45);
  return g * run + (1 - g) * pass + (O.iq - D.iq) * FP.edgeIq;   // the smarter side reads the other a little better
}
/** The plan that goes at this defense hardest: for the Strategy card and for the computer. */
export function bestPlan(mine, theirs, setting = {}) {
  const amp = ampOf(setting.rules), O = sideOf(totalsF(mine, setting), amp), D = sideOf(totalsF(theirs, setting), amp);
  return Object.keys(PLANS).map((p) => [p, edgeOf(O, D, p)]).sort((a, b) => b[1] - a[1])[0][0];
}

/** The computer's seven: the best of the ten under these rules and this plan. It never sees the other side. */
export function pickSeven(ten, setting = {}, plan = 'balanced') {
  if (ten.length <= F_PLAY) return [...ten];
  const amp = ampOf(setting.rules), g = PLANS[plan] ?? 0.5;
  const w = { skill: (1 - g) * 0.78, strength: g * 0.65 + g * 0.6, speed: g * 0.35 + (1 - g) * 0.22 + (1 - g) * 0.45, tackling: g * 0.4 + (1 - g) * 0.55, iq: 0.6 };
  let best = null; const n = ten.length, idx = Array.from({ length: F_PLAY }, (_, i) => i);
  for (;;) {
    const seven = idx.map((i) => ten[i]), t = totalsF(seven, setting);
    const score = F_ATTRS.reduce((s, k) => s + w[k] * amp[k] * avg(t, k), 0);
    if (!best || score > best.score) best = { score, seven };
    let i = F_PLAY - 1; while (i >= 0 && idx[i] === n - F_PLAY + i) i--;
    if (i < 0) break; idx[i]++; for (let j = i + 1; j < F_PLAY; j++) idx[j] = idx[j - 1] + 1;
  }
  return best.seven;
}

const pickBy = (r, t, f, skip) => {
  const w = t.map((a) => (a === skip ? 0 : Math.max(1, f(a) - 40))); let x = r() * w.reduce((s, v) => s + v, 0);
  for (let i = 0; i < t.length; i++) { x -= w[i]; if (x <= 0) return t[i]; } return t[t.length - 1];
};

/**
 * One game. home and away are sevens. setting = { floor, crowd, rules, plans: [home, away], mults: [home, away] }:
 * the region's lift and the crowd belong to the home side; mults are each head coach's multipliers.
 * Returns the score, each athlete's stats, each side's line, and every drive as it happened.
 * A drive in `plays` carries yard: how far it got, 0 to 100, for the light on the field.
 */
export function playFootball(home, away, setting = {}, seed = 1, { log = false } = {}) {
  const r = rng(seed), rules = setting.rules || {}, amp = ampOf(rules), plans = setting.plans || ['balanced', 'balanced'];
  const big = rules.steadyNights ? 0 : rules.wildNights ? 2 : 1;
  const night = (t) => { const side = (r() * 2 - 1) * FP.nightSide * big; return t.map((a) => { const n = { ...a }; for (const k of F_ATTRS) n[k] = a[k] + side + (r() * 2 - 1) * FP.night * big; return n; }); };
  const T = [night(totalsF(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0, mult: setting.mults?.[0] })), night(totalsF(away, { floor: setting.floor, mult: setting.mults?.[1] }))];
  const S = T.map((t) => sideOf(t, amp)), mid = (S[0].iq + S[1].iq + S[0].tackling + S[1].tackling) / 4;
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { yds: 0, td: 0, rec: 0, tkl: 0, tka: 0, gave: 0 };
  const score = [0, 0], line = { td: [0, 0], fg: [0, 0], punt: [0, 0], lost: [0, 0], yds: [0, 0] }, plays = [];
  let pos = 0;
  const say = (side, text, ev) => { if (log) plays.push({ side, pos, text, score: [...score], ...ev }); };
  // Credit a drive's yards: some on the ground to a runner, the rest to catches; the defense makes the tackles.
  let lastAir = null;
  const credit = (side, yards) => {
    const O = T[side], D = T[1 - side], g = PLANS[plans[side]] ?? 0.5;
    const ground = Math.round(yards * clamp(g + (r() - 0.5) * 0.3, 0.05, 0.95)), air = yards - ground;
    const runner = pickBy(r, O, (a) => a.strength * 0.5 + a.speed * 0.5); stat[runner.id].yds += ground;
    let left = air, catcher = runner;
    while (left > 0) { catcher = pickBy(r, O, (a) => a.skill * 0.6 + a.speed * 0.4); const got = Math.min(left, 6 + Math.floor(r() * 14)); stat[catcher.id].yds += got; stat[catcher.id].rec++; left -= got; }
    for (let k = 0, n = 1 + Math.floor(yards / 14); k < n; k++) stat[pickBy(r, D, (a) => a.tackling).id].tkl++;
    line.yds[side] += yards;
    lastAir = air > ground;   // how this drive moved most: through the air or on the ground (for the words only)
    return air > ground ? catcher : runner;
  };
  const drive = (side) => {
    const O = S[side], D = S[1 - side], g = PLANS[plans[side]] ?? 0.5; pos++;
    const edge = edgeOf(O, D, plans[side]);
    // Measured against the two sides in this game, not the league: two smart, hard-tackling sides still turn it over as often as two plain ones.
    const pLost = clamp(FP.lost + (0.5 - g) * 2 * FP.lostPass - (O.iq - mid) * FP.lostIq + (D.tackling - mid) * FP.lostTackling, 0.03, 0.35);
    if (r() < pLost) {
      const yard = Math.round(FP.start + r() * 50), by = pickBy(r, T[1 - side], (a) => a.tackling * 0.6 + a.iq * 0.4), from = credit(side, yard - FP.start);
      stat[by.id].tka++; stat[from.id].gave++; line.lost[side]++;
      if (rules.pickSix && r() < FP.pickSix) { score[1 - side] += 7; stat[by.id].td++; line.td[1 - side]++; return say(side, `${by.name} takes it away and runs it back. Touchdown.`, { ev: 'picksix', who: by.name, other: from.name, pts: 7, yard, air: lastAir, rule: 'pickSix' }); }
      return say(side, `${lastAir ? 'Interception' : 'Fumble'}: ${by.name} (from ${from.name})`, { ev: 'takeaway', who: by.name, other: from.name, yard, air: lastAir });
    }
    const pTd = clamp(FP.td + edge * FP.tdEdge, 0.04, 0.7), pFg = clamp(FP.fg + edge * FP.fgEdge, 0.05, 0.3), u = r();
    if (u < pTd) { const who = credit(side, 100 - FP.start); score[side] += 7; stat[who.id].td++; line.td[side]++; return say(side, `Touchdown: ${who.name}`, { ev: 'td', who: who.name, pts: 7, yard: 100, air: lastAir }); }
    if (u < pTd + pFg) { const yard = Math.round(88 - 22 * ((u - pTd) / pFg)), who = credit(side, yard - FP.start); score[side] += 3; line.fg[side]++; return say(side, `Field goal. ${who.name} got them to the ${100 - yard}.`, { ev: 'fg', who: who.name, pts: 3, yard }); }
    // A punt: the nearer the roll was to scoring, the further the drive got before it stalled.
    const yard = Math.round(62 - 34 * ((u - pTd - pFg) / (1 - pTd - pFg))), who = credit(side, yard - FP.start), stop = pickBy(r, T[1 - side], (a) => a.tackling);
    line.punt[side]++; return say(side, `Punt. ${stop.name} stopped ${who.name} ${yard > 50 ? `at the ${100 - yard}` : `at their own ${yard}`}.`, { ev: 'punt', who: stop.name, other: who.name, yard });
  };
  for (let i = 0; i < DRIVES; i++) { drive(0); drive(1); }
  while (score[0] === score[1]) { drive(0); drive(1); }   // level at the end: one more drive each
  return { score, won: score[0] > score[1] ? 'home' : 'away', stat, line, plays };
}

/** The home side's chance to win, from replaying the same game. */
export function winChanceF(home, away, setting = {}, seed = 1, games = 400) {
  let w = 0; for (let i = 0; i < games; i++) if (playFootball(home, away, setting, seed * 7919 + i).won === 'home') w++;
  return w / games;
}

// ---------------------------------------------------------------------------------------------------------------------
// Football as a league sport. The league code keeps every athlete's numbers by PLACE on the card (hoops' six names), so
// the draft, cap, trades, contracts, growth, regions and coaches run unchanged. Football has a number in five of the six
// places; this is where place names turn into football's own and back.
// ---------------------------------------------------------------------------------------------------------------------
export const F_PLACE = { skill: 'scoring', speed: 'playmaking', tackling: 'defense', strength: 'rebounding', iq: 'iq' };
const F_KEY = Object.fromEntries(Object.entries(F_PLACE).map(([k, p]) => [p, k]));
const F_PLACES = Object.values(F_PLACE);
// An athlete as the league keeps them → as football plays them.
const asF = (a) => ({ id: a.id, name: a.name, teamwork: a.teamwork, ...Object.fromEntries(F_ATTRS.map((k) => [k, a[F_PLACE[k]]])), gives: Object.fromEntries(F_ATTRS.map((k) => [k, F_KEY[a.gives?.[F_PLACE[k]]]])) });
// A lift by place → by football number. A lift on the place football has no number in is spread over all five.
const liftF = (by = {}, none = 0, join = (x, y) => x + y, part = (v) => v / F_ATTRS.length) => { const out = Object.fromEntries(F_ATTRS.map((k) => [k, none]));
  for (const [place, v] of Object.entries(by || {})) { if (F_KEY[place]) out[F_KEY[place]] = join(out[F_KEY[place]], v); else for (const k of F_ATTRS) out[k] = join(out[k], part(v)); } return out; };
const multF = (c) => { const m = coachLift(c); return m ? liftF(m, 1, (x, y) => x * y, (v) => 1 + (v - 1) / F_ATTRS.length) : null; };
const settingF = (setting = {}) => ({ floor: liftF(setting.floor), crowd: setting.crowd, rules: setting.rules || {}, mults: [multF(setting.systems?.[0]), multF(setting.systems?.[1])] });

/** One league game of football: the same call the league code makes for hoops. A side with no plan plays the one that suits it. */
function playAsLeague(home, away, setting = {}, seed = 1, { log = false } = {}) {
  const H = home.map(asF), A = away.map(asF), s = settingF(setting);
  const plans = [setting.plans?.[0] || bestPlan(H, A, { ...s, mult: s.mults[0] }), setting.plans?.[1] || bestPlan(A, H, { floor: {}, rules: s.rules, mult: s.mults[1] })];
  const g = playFootball(H, A, { ...s, plans }, seed, { log });
  // The league's tables have six columns. Football's counts sit in them in this order: yards, touchdowns, catches, takeaways, tackles, giveaways.
  for (const st of Object.values(g.stat)) Object.assign(st, { pts: st.yds, ast: st.td, reb: st.rec, stl: st.tka, blk: st.tkl, to: st.gave });
  return { ...g, plans };
}
/** The computer's seven from a squad, returned as the league's own athletes. */
function pickAsLeague(squad, setting = {}) {
  const ids = new Set(pickSeven(squad.map(asF), { floor: liftF(setting.floor), rules: setting.rules || {}, mult: multF(setting.coach) }, setting.plan || 'balanced').map((a) => a.id));
  return squad.filter((a) => ids.has(a.id));
}
// The house rules as cards: which place they sit under (for the card's color) and what they weigh when the computer chooses.
const cardRules = Object.fromEntries(Object.entries(F_RULES).filter(([, x]) => x.on).map(([id, x]) => [id, { favors: F_PLACE[x.on], name: x.name, line: x.line, weigh: { [F_PLACE[x.on]]: x.amp }, suits: x.amp > 1 ? `Pick it if your seven has more of it than theirs.` : `Pick it if their seven has more of it than yours.` }]));

/** What each athlete brings with teammates in, by place, for the cards that show a seven before it plays. */
function totalsAsLeague(list, opts = {}) {
  const t = totalsF(list.map(asF), { floor: liftF(opts.floor), crowd: opts.crowd, mult: opts.mult ? liftF(opts.mult, 1, (x, y) => x * y, (v) => 1 + (v - 1) / F_ATTRS.length) : null });
  return t.map((x) => { const o = { id: x.id, name: x.name }; for (const k of F_ATTRS) o[F_PLACE[k]] = x[k]; o.athleticism = F_ATTRS.reduce((s, k) => s + x[k], 0) / F_ATTRS.length; return o; });
}
registerSport('football', {
  totals: totalsAsLeague,
  plans: Object.keys(PLANS), plan: (mine, theirs, setting = {}) => bestPlan(mine.map(asF), theirs.map(asF), { floor: liftF(setting.floor), rules: setting.rules || {} }),
  squad: F_SQUAD, lineup: F_PLAY, places: F_PLACES, speedPlace: F_PLACE.speed,
  ruleIds: Object.keys(F_RULES), rules: cardRules,
  priceScale: 8 / F_SQUAD, shiftEvery: 7, retireAt: 33,
  play: playAsLeague, pick: pickAsLeague,
  // The sixth place has no football number. It is kept at the athlete's average so an Overall means the same thing everywhere.
  fit: (a) => { a.athleticism = Math.round(F_PLACES.reduce((s, p) => s + a[p], 0) / F_PLACES.length); return a; },
  statKeys: ['yds', 'td', 'rec', 'tkl', 'tka', 'gave'],
  rate: (a) => (a.yds / 10 + 6 * a.td + 0.5 * a.rec + 0.5 * a.tkl + 3 * a.tka) / a.g,
  awards: {
    mvp: (a, pg) => `${pg(a, 'yds').toFixed(0)} yards and ${pg(a, 'td').toFixed(1)} touchdowns a game`,
    leaders: [['yds', 'Yards leader', 'yards'], ['td', 'Touchdown leader', 'touchdowns'], ['rec', 'Catches leader', 'catches'], ['tkl', 'Tackles leader', 'tackles'], ['tka', 'Takeaways leader', 'takeaways']],
    defender: ['tkl', 'tka', 'tackles', 'takeaways'], rookie: (a, pg) => `${pg(a, 'yds').toFixed(0)} yards a game in a first season`, size: F_PLAY,
  },
});
