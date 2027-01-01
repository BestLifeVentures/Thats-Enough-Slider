// Draft Sports, volleyball: one match, rally by rally, best of three sets to 15, win by two. Six a side, no positions. Every
// rally is a point. Nothing here is a real league, team or player. Agreed with Miles 2026-12-31.
import { rng, AVERAGE, CROWD } from './game.mjs';
import { kit } from './kit.mjs';

export const V_ATTRS = ['hitting', 'passing', 'blocking', 'digging', 'iq'];
const K = kit({ id: 'volleyball', attrs: V_ATTRS, place: { hitting: 'scoring', passing: 'playmaking', blocking: 'defense', digging: 'rebounding', iq: 'iq' }, play: 6, squad: 9 });
export const SET_TO = 15, SETS = 3;
// Power: your hits land more and miss more. Scrappy: you keep more balls up and hit a little softer.
export const V_PLANS = { power: 1, balanced: 0, scrappy: -1 };
export const VP = { ace: 0.055, aceEdge: 0.002, fault: 0.07, kill: 0.47, killEdge: 0.0058, killIq: 0.0016, miss: 0.065, missIq: 0.001, block: 0.2, blockEdge: 0.003, powerKill: 0.03, powerMiss: 0.025, scrappyDig: 0.03, scrappyKill: 0.012, tire: 0.03 };
export const V_RULES = {
  lowNet: { on: 'hitting', amp: 1.4, name: 'Low net', line: 'Everyone can hit over it. Raises Hitting.' },
  highNet: { on: 'hitting', amp: 0.5, name: 'High net', line: 'The net is raised. Reduces Hitting.' },
  quickSet: { on: 'passing', amp: 1.4, name: 'Quick set', line: 'A good pass is a fast hit. Raises Passing.' },
  toughServes: { on: 'passing', amp: 0.5, name: 'Tough serves', line: 'Every serve is hard to handle. Reduces Passing.' },
  roof: { on: 'blocking', amp: 1.4, name: 'Roof', line: 'A block comes straight back down. Raises Blocking.' },
  backRowOnly: { on: 'blocking', amp: 0.5, name: 'Back row only', line: 'Hits come from deep, out of reach. Reduces Blocking.' },
  longRallies: { on: 'digging', amp: 1.4, name: 'Long rallies', line: 'The ball stays up. Raises Digging.' },
  fastBall: { on: 'digging', amp: 0.5, name: 'Fast ball', line: 'A lively ball is hard to keep up. Reduces Digging.' },
  smartShots: { on: 'iq', amp: 1.5, name: 'Smart shots', line: 'Tips and placed shots win points. Raises IQ.' },
  powerOnly: { on: 'iq', amp: 0.5, name: 'Power only', line: 'Everyone just swings. Reduces IQ.' },
  wildNights: { name: 'Wild nights', line: 'Good and bad nights are twice as big, so scores jump around.' },
  steadyNights: { name: 'Steady nights', line: 'Nobody has a good or bad night, so the better six wins more often.' },
};
export const makeVolley = K.make, totalsV = K.totals;
const swing = (O, D) => (O.hitting * 0.55 + O.passing * 0.45) - (D.blocking * 0.48 + D.digging * 0.52);
/** Power at a side that cannot block or dig; scrappy against a side that out-hits you. */
export function bestPlanV(mine, theirs, setting = {}) {
  const amp = K.ampOf(V_RULES, setting.rules), O = K.sideOf(K.totals(mine, setting), amp), D = K.sideOf(K.totals(theirs, setting), amp), e = swing(O, D), f = swing(D, O);
  return e > 3 && e > f ? 'power' : f > 3 && f > e ? 'scrappy' : 'balanced';
}
/**
 * One match. home and away are sixes. Returns score (sets won), sets (each set's points), and every rally as a play: its
 * score is the points in that set; set says which set. pos counts runs of points: a new one at every 5, 10 and 15 and at a set's end.
 */
export function playVolleyball(home, away, setting = {}, seed = 1, { log = false } = {}) {
  const r = rng(seed), rules = setting.rules || {}, amp = K.ampOf(V_RULES, rules), plans = setting.plans || [], nt = K.night(r, rules);
  const T = [nt(K.totals(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0, mult: setting.mults?.[0] })), nt(K.totals(away, { floor: setting.floor, mult: setting.mults?.[1] }))];
  const S = T.map((t) => K.sideOf(t, amp)), plan = [V_PLANS[plans[0]] || 0, V_PLANS[plans[1]] || 0];
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { kl: 0, set: 0, bk: 0, dg: 0, ace: 0, err: 0 };
  const score = [0, 0], sets = [], plays = [], total = [0, 0]; let pos = 1, serve = 0, order = [0, 0];
  for (let n = 0; n < SETS && Math.max(...score) < 2; n++) { const pts = [0, 0]; let mark = 0;
    const say = (side, text, ev) => { total[side]++; if (log) plays.push({ side, pos, set: n + 1, text, score: [...pts], total: [...total], sets: [...score], pts: 1, ...ev }); const m = Math.floor(Math.max(...pts) / 5); if (m > mark) { mark = m; pos++; } };
    const point = (side) => { pts[side]++; if (side !== serve) { serve = side; order[side]++; } };
    while (Math.max(...pts) < SET_TO || Math.abs(pts[0] - pts[1]) < 2) { const sv = T[serve][order[serve] % T[serve].length], R = 1 - serve;
      if (r() < VP.fault) { stat[sv.id].err++; point(R); say(R, `${sv.name} serves long`, { ev: 'fault', who: sv.name, x: 96, y: Math.round(20 + r() * 60) }); continue; }
      if (r() < K.clamp(VP.ace + (sv.hitting - S[R].passing) * VP.aceEdge, 0.01, 0.25)) { stat[sv.id].ace++; point(serve); say(serve, `Ace: ${sv.name}`, { ev: 'ace', who: sv.name, big: true, x: Math.round(60 + r() * 34), y: Math.round(15 + r() * 70) }); continue; }
      // the rally: the side receiving attacks first, and the ball goes back and forth until it lands
      for (let A = R, hits = 0; ; A = 1 - A, hits++) { const D = 1 - A, O = S[A], E = S[D];
        const hitter = K.pickBy(r, T[A], (a) => a.hitting), setter = K.pickBy(r, T[A], (a) => a.passing, hitter), spot = { x: Math.round(58 + r() * 36), y: Math.round(12 + r() * 76) };
        if (r() < K.clamp(VP.miss - (O.iq - AVERAGE) * VP.missIq + plan[A] * (plan[A] > 0 ? VP.powerMiss : 0), 0.01, 0.2)) { stat[hitter.id].err++; point(D); say(D, `${hitter.name} hits it out`, { ev: 'out', who: hitter.name, x: 99, y: spot.y }); break; }
        const p = VP.kill + swing(O, E) * VP.killEdge + (O.iq - E.iq) * VP.killIq + (plan[A] > 0 ? VP.powerKill : plan[A] < 0 ? -VP.scrappyKill : 0) - (plan[D] < 0 ? VP.scrappyDig : 0) + hits * VP.tire;
        if (r() < K.clamp(p, 0.15, 0.85)) { stat[hitter.id].kl++; stat[setter.id].set++; point(A); say(A, `Kill: ${hitter.name} (set ${setter.name})`, { ev: 'kill', who: hitter.name, other: setter.name, big: r() < 0.22 || Math.max(...pts) >= SET_TO - 1, ...spot }); break; }
        if (r() < K.clamp(VP.block + (E.blocking - O.hitting) * VP.blockEdge, 0.04, 0.5)) { const by = K.pickBy(r, T[D], (a) => a.blocking); stat[by.id].bk++; point(D); say(D, `Block: ${by.name} (on ${hitter.name})`, { ev: 'block', who: by.name, other: hitter.name, big: true, x: 52, y: spot.y }); break; }
        stat[K.pickBy(r, T[D], (a) => a.digging).id].dg++;
      }
    }
    sets.push(pts); score[pts[0] > pts[1] ? 0 : 1]++; pos++; if (log && plays.length) Object.assign(plays[plays.length - 1], { big: true, setEnd: true, sets: [...score] });
  }
  return { score, won: score[0] > score[1] ? 'home' : 'away', stat, sets, line: { points: total }, plays };
}
export function winChanceV(home, away, setting = {}, seed = 1, games = 400) { let w = 0; for (let i = 0; i < games; i++) if (playVolleyball(home, away, setting, seed * 7919 + i).won === 'home') w++; return w / games; }

K.join({ RULES: V_RULES, game: playVolleyball, bestPlan: bestPlanV, plans: Object.keys(V_PLANS), shiftEvery: 1, retireAt: 35,
  weigh: () => ({ hitting: 1, passing: 0.7, blocking: 0.8, digging: 0.8, iq: 0.5 }),
  // the league's six columns: kills, sets, digs, aces, blocks, errors
  slots: (s) => ({ pts: s.kl, ast: s.set, reb: s.dg, stl: s.ace, blk: s.bk, to: s.err }), statKeys: ['kl', 'set', 'bk', 'dg', 'ace', 'err'],
  rate: (a) => (a.kl + 0.6 * a.set + 1.6 * a.bk + 0.5 * a.dg + 1.8 * a.ace - a.err) / a.g,
  awards: { mvp: (a, pg) => `${pg(a, 'kl').toFixed(1)} kills and ${pg(a, 'dg').toFixed(1)} digs a game`, leaders: [['kl', 'Kills leader', 'kills'], ['set', 'Assists leader', 'assists'], ['bk', 'Blocks leader', 'blocks'], ['dg', 'Digs leader', 'digs'], ['ace', 'Aces leader', 'aces']],
    defend: { score: (a, pg) => pg(a, 'bk') * 1.5 + pg(a, 'dg'), line: (a, pg) => `${pg(a, 'bk').toFixed(1)} blocks and ${pg(a, 'dg').toFixed(1)} digs a game` }, rookie: (a, pg) => `${pg(a, 'kl').toFixed(1)} kills a game in a first season`, size: 6 },
});
