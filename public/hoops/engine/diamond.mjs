// Draft Sports, Diamond: one game, batter by batter, seven innings. Nine a side, no positions: the nine bat in order and the
// best arm throws, unless the manager names who does. It is one bat-and-ball game, never called baseball or softball
// (Miles 2026-12-31). Nothing here is a real league, team or player.
import { rng, AVERAGE, CROWD } from './game.mjs';
import { kit } from './kit.mjs';

export const D_ATTRS = ['power', 'contact', 'fielding', 'throwing', 'iq'];
const K = kit({ id: 'diamond', attrs: D_ATTRS, place: { power: 'scoring', contact: 'playmaking', fielding: 'defense', throwing: 'rebounding', iq: 'iq' }, play: 9, squad: 12 });
export const INNINGS = 7;
// How a side swings. Swing big: more home runs, more strikeouts. Put it in play: the opposite.
export const D_PLANS = { 'swing big': 1, balanced: 0, 'put it in play': -1 };
export const DP = {
  k: 0.165, kEdge: 0.005, kPlan: 0.035,                // a strikeout: the thrower's Throwing against the batter's Contact
  walk: 0.08, walkIq: 0.0045,                          // a walk: the batter's IQ
  hit: 0.335, hitEdge: 0.0046, hitPlan: 0.018,         // a ball in play falls in: Contact against the nine's Fielding
  hr: 0.13, hrEdge: 0.0075, hrPlan: 0.04, double: 0.24, doublePower: 0.006,
  error: 0.03, errorField: 0.0012, errorIq: 0.0014, secondScores: 0.6,
};
export const D_RULES = {
  shortFences: { on: 'power', amp: 1.4, name: 'Short fences', line: 'More fly balls leave the park. Raises Power.' },
  deepFences: { on: 'power', amp: 0.5, name: 'Deep fences', line: 'The wall is a long way off. Reduces Power.' },
  smallBall: { on: 'contact', amp: 1.4, name: 'Small ball', line: 'Games are won a base at a time. Raises Contact.' },
  bigStrikeZone: { on: 'contact', amp: 0.5, name: 'Big strike zone', line: 'Everything near the plate is a strike. Reduces Contact.' },
  highMound: { on: 'throwing', amp: 1.4, name: 'High mound', line: 'The thrower stands tall over the batter. Raises Throwing.' },
  slowPitch: { on: 'throwing', amp: 0.5, name: 'Slow pitch', line: 'Every pitch is lobbed in. Reduces Throwing.' },
  doublePlays: { on: 'fielding', amp: 1.4, name: 'Double plays', line: 'Sharp gloves turn two. Raises Fielding.' },
  roughInfield: { on: 'fielding', amp: 0.5, name: 'Rough infield', line: 'Bad hops all game. Reduces Fielding.' },
  goodEye: { on: 'iq', amp: 1.5, name: 'Good eye', line: 'Patient batters get on base. Raises IQ.' },
  swingAway: { on: 'iq', amp: 0.5, name: 'Swing away', line: 'Nobody takes a pitch. Reduces IQ.' },
  wildNights: { name: 'Wild nights', line: 'Good and bad nights are twice as big, so scores jump around.' },
  steadyNights: { name: 'Steady nights', line: 'Nobody has a good or bad night, so the better nine wins more often.' },
};
export const makeDiamond = K.make, totalsD = K.totals;
/** Swing big at a nine that throws and fields well but you out-muscle; put it in play against a nine that cannot field. */
export function bestPlanD(mine, theirs, setting = {}) {
  const amp = K.ampOf(D_RULES, setting.rules), O = K.sideOf(K.totals(mine, setting), amp), D = K.sideOf(K.totals(theirs, setting), amp);
  const big = (O.power - D.throwing) - (D.throwing - O.contact) * 0.6, small = (O.contact - D.fielding) + (D.throwing - O.contact) * 0.3;
  return big > small + 2 && big > 2 ? 'swing big' : small > big + 2 && small > 2 ? 'put it in play' : 'balanced';
}
/** Who throws for a nine: its best arm (Miles 2027-01-01: the best arm of the ones who start; nobody picks). The first of equals. */
export const throwerOf = (nine, key = 'rebounding') => nine.reduce((b, a) => (a[key] > b[key] ? a : b));   // the league keeps Throwing in that place
/**
 * One game. home and away are nines, batting in the order given. setting = { floor, crowd, rules, plans, mults, throwers: [id, id] }.
 * Every batter is a play: what happened, who is on base after it (on: three names or null), the inning and the outs.
 * pos counts half innings, so a tap in Play-by-play is a half inning. big marks the plays Watch stops on.
 */
export function playDiamond(home, away, setting = {}, seed = 1, { log = false } = {}) {
  const r = rng(seed), rules = setting.rules || {}, amp = K.ampOf(D_RULES, rules), plans = setting.plans || [], nt = K.night(r, rules);
  const T = [nt(K.totals(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0, mult: setting.mults?.[0] })), nt(K.totals(away, { floor: setting.floor, mult: setting.mults?.[1] }))];
  const P = T.map((t) => t.map((a) => ({ ...a, ...K.one(a, amp) }))), S = T.map((t) => K.sideOf(t, amp));
  const arm = P.map((t, i) => t.find((a) => a.id === (setting.throwers?.[i] ?? throwerOf(i ? away : home, 'throwing').id)) || t[0]);
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { h: 0, hr: 0, r: 0, rbi: 0, k: 0, e: 0 };
  const score = [0, 0], line = { hits: [0, 0], errors: [0, 0], extra: false, innings: 0 }, plays = [], at = [0, 0]; let pos = 0;
  const half = (side, inning) => { pos++; let outs = 0, bases = [null, null, null]; const O = P[side], D = S[1 - side], p = arm[1 - side], plan = D_PLANS[plans[side]] || 0;
    const say = (text, ev) => { if (log) plays.push({ side, pos, inning, outs, text, score: [...score], on: bases.map((b) => b?.name || null), ...ev }); };
    const home_ = (b, batter) => { score[side]++; stat[b.id].r++; stat[batter.id].rbi++; };
    const move = (n, batter) => { let runs = 0; for (let i = 2; i >= 0; i--) { const b = bases[i]; if (!b) continue; bases[i] = null; const to = i + n + (n === 1 && i === 1 && r() < DP.secondScores ? 1 : 0); if (to >= 3) { home_(b, batter); runs++; } else bases[to] = b; } return runs; };
    while (outs < 3) { const b = O[at[side]++ % O.length];
      if (r() < K.clamp(DP.k + (p.throwing - b.contact) * DP.kEdge + plan * DP.kPlan, 0.05, 0.5)) { outs++; stat[p.id].k++; say(`${b.name} strikes out`, { ev: 'k', who: p.name, other: b.name, big: bases.some(Boolean) && outs === 3 }); continue; }
      if (r() < K.clamp(DP.walk + (b.iq - AVERAGE) * DP.walkIq - (p.iq - AVERAGE) * DP.walkIq * 0.5, 0.02, 0.25)) {   // a walk moves only the runners who are forced
        let runs = 0; if (bases[0]) { if (bases[1]) { if (bases[2]) { home_(bases[2], b); runs++; } bases[2] = bases[1]; } bases[1] = bases[0]; } bases[0] = b;
        say(`${b.name} walks${runs ? '. A run comes in.' : ''}`, { ev: 'bb', who: b.name, pts: runs || undefined, big: runs > 0 }); continue; }
      const spot = { x: Math.round(20 + r() * 60), y: Math.round(12 + r() * 50) };
      if (r() < K.clamp(DP.hit + (b.contact - D.fielding) * DP.hitEdge - plan * DP.hitPlan, 0.12, 0.6)) { stat[b.id].h++; line.hits[side]++;
        if (r() < K.clamp(DP.hr + (b.power - p.throwing) * DP.hrEdge + plan * DP.hrPlan, 0.01, 0.45)) { const runs = move(4, b) + 1; score[side]++; stat[b.id].r++; stat[b.id].rbi++; stat[b.id].hr++; bases = [null, null, null];
          say(`Home run: ${b.name}${runs > 1 ? `. ${runs} runs.` : ''}`, { ev: 'hr', who: b.name, pts: runs, big: true, x: spot.x, y: 6 }); continue; }
        const two = r() < K.clamp(DP.double + (b.power - AVERAGE) * DP.doublePower, 0.05, 0.5), runs = move(two ? 2 : 1, b); bases[two ? 1 : 0] = b;
        say(`${b.name} ${two ? 'doubles' : 'singles'}${runs ? `. ${runs} run${runs > 1 ? 's' : ''} score${runs > 1 ? '' : 's'}.` : ''}`, { ev: two ? 'double' : 'single', who: b.name, pts: runs || undefined, big: runs > 0 || two, ...spot }); continue; }
      const f = K.pickBy(r, T[1 - side], (a) => a.fielding);
      if (r() < K.clamp(DP.error - (D.fielding - AVERAGE) * DP.errorField - (D.iq - AVERAGE) * DP.errorIq, 0.004, 0.12)) { stat[f.id].e++; line.errors[1 - side]++; const runs = move(1, b); bases[0] = b;
        say(`Error: ${f.name}. ${b.name} is safe.`, { ev: 'error', who: f.name, other: b.name, pts: runs || undefined, big: true, ...spot }); continue; }
      outs++; say(`${b.name} is out, ${f.name} makes the play`, { ev: 'out', who: f.name, other: b.name, ...spot });
    }
  };
  for (let i = 1; i <= INNINGS; i++) { half(1, i); if (i === INNINGS && score[0] > score[1]) { line.innings = i; break; } half(0, i); line.innings = i; }
  while (score[0] === score[1]) { line.extra = true; line.innings++; half(1, line.innings); half(0, line.innings); }
  return { score, won: score[0] > score[1] ? 'home' : 'away', stat, line, plays };
}
export function winChanceD(home, away, setting = {}, seed = 1, games = 400) { let w = 0; for (let i = 0; i < games; i++) if (playDiamond(home, away, setting, seed * 7919 + i).won === 'home') w++; return w / games; }

K.join({ RULES: D_RULES, game: playDiamond, bestPlan: bestPlanD, plans: Object.keys(D_PLANS), shiftEvery: 2, retireAt: 38,
  weigh: () => ({ power: 0.8, contact: 1, fielding: 0.9, throwing: 0.5, iq: 0.5 }),
  // the league's six columns: hits, home runs, runs, runs batted in, strikeouts, errors
  slots: (s) => ({ pts: s.h, ast: s.hr, reb: s.r, stl: s.rbi, blk: s.k, to: s.e }), statKeys: ['h', 'hr', 'r', 'rbi', 'k', 'e'],
  rate: (a) => (a.h + 2.5 * a.hr + a.r + a.rbi + 0.35 * a.k - 1.5 * a.e) / a.g,
  awards: { mvp: (a) => `${a.h} hits and ${a.hr} home runs in ${a.g} games`, leaders: [['h', 'Hits leader', 'hits'], ['hr', 'Home run leader', 'home runs'], ['r', 'Runs leader', 'runs'], ['rbi', 'Runs batted in leader', 'runs batted in'], ['k', 'Strikeout leader', 'strikeouts']],
    defend: { score: (a, pg) => pg(a, 'k') - pg(a, 'e'), line: (a, pg) => `${pg(a, 'k').toFixed(1)} strikeouts a game` }, rookie: (a) => `${a.h} hits in a first season`, size: 9 },
});
