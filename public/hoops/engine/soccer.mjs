// Draft Sports, soccer: one game, attack by attack. Seven a side, no positions and no goalkeeper: the seven's Defending keeps
// goals out. Nothing here is real soccer: no league, team or player. Agreed with Miles 2026-12-31.
import { rng, AVERAGE, CROWD } from './game.mjs';
import { kit } from './kit.mjs';

export const S_ATTRS = ['shooting', 'passing', 'defending', 'speed', 'iq'];
const K = kit({ id: 'soccer', attrs: S_ATTRS, place: { shooting: 'scoring', passing: 'playmaking', defending: 'defense', speed: 'rebounding', iq: 'iq' }, play: 7, squad: 10 });
export const ATTACKS = 12;   // each side attacks about this many times
// A plan changes how open the game is, for both sides: Attack makes more of every attack get through, yours and theirs;
// Defend makes fewer. The side that finishes better wants the open game.
export const S_PLANS = { attack: 0.045, balanced: 0, defend: -0.045 };
export const SP = { through: 0.42, throughEdge: 0.013, throughIq: 0.003, goal: 0.3, goalEdge: 0.0068, goalIq: 0.002, assist: 0.7, kick: 0.75, kickEdge: 0.004 };
export const S_RULES = {
  bigGoals: { on: 'shooting', amp: 1.4, name: 'Big goals', line: 'The goals are wider. Raises Shooting.' },
  smallGoals: { on: 'shooting', amp: 0.5, name: 'Small goals', line: 'The goals are narrow. Reduces Shooting.' },
  keepTheBall: { on: 'passing', amp: 1.4, name: 'Keep the ball', line: 'The side that passes runs the game. Raises Passing.' },
  longBall: { on: 'passing', amp: 0.5, name: 'Long ball', line: 'Everything is kicked over the middle. Reduces Passing.' },
  parkTheBus: { on: 'defending', amp: 1.4, name: 'Park the bus', line: 'Everyone gets behind the ball. Raises Defending.' },
  noOffside: { on: 'defending', amp: 0.5, name: 'No offside', line: 'Attackers can wait by the goal. Reduces Defending.' },
  counterAttack: { on: 'speed', amp: 1.4, name: 'Counter attack', line: 'Win it and run. Raises Speed.' },
  tightPitch: { on: 'speed', amp: 0.5, name: 'Tight pitch', line: 'A small field with nowhere to run. Reduces Speed.' },
  setPieces: { on: 'iq', amp: 1.5, name: 'Set pieces', line: 'Free kicks and corners decide it. Raises IQ.' },
  kickAndRush: { on: 'iq', amp: 0.5, name: 'Kick and rush', line: 'No time on the ball to think. Reduces IQ.' },
  wildNights: { name: 'Wild nights', line: 'Good and bad nights are twice as big, so scores jump around.' },
  steadyNights: { name: 'Steady nights', line: 'Nobody has a good or bad night, so the better seven wins more often.' },
};
export const makeSoccer = K.make, totalsS = K.totals;
const build = (O, D) => (O.passing * 0.72 + O.speed * 0.28) - (D.defending * 0.42 + D.speed * 0.58);
/** The plan that suits a side against this one: open the game if you finish better than they do, close it if they do. */
export function bestPlanS(mine, theirs, setting = {}) {
  const amp = K.ampOf(S_RULES, setting.rules), O = K.sideOf(K.totals(mine, setting), amp), D = K.sideOf(K.totals(theirs, setting), amp);
  const edge = (O.shooting - D.defending) - (D.shooting - O.defending) + (build(O, D) - build(D, O)) * 0.5;
  return edge > 3 ? 'attack' : edge < -3 ? 'defend' : 'balanced';
}
/** One game. home and away are sevens; setting = { floor, crowd, rules, plans, mults }. A level game goes to a shootout. */
export function playSoccer(home, away, setting = {}, seed = 1, { log = false } = {}) {
  const r = rng(seed), rules = setting.rules || {}, amp = K.ampOf(S_RULES, rules), plans = setting.plans || [], nt = K.night(r, rules);
  const T = [nt(K.totals(home, { floor: setting.floor, crowd: CROWD[setting.crowd] || 0, mult: setting.mults?.[0] })), nt(K.totals(away, { floor: setting.floor, mult: setting.mults?.[1] }))];
  const S = T.map((t) => K.sideOf(t, amp)), open = (S_PLANS[plans[0]] || 0) + (S_PLANS[plans[1]] || 0);
  const stat = {}; for (const a of [...home, ...away]) stat[a.id] = { gl: 0, as: 0, sh: 0, tk: 0, kp: 0, lost: 0 };
  const score = [0, 0], line = { shots: [0, 0], so: null }, plays = []; let pos = 0;
  const say = (side, text, ev) => { if (log) plays.push({ side, pos, text, score: [...score], ...ev }); };
  const attack = (side) => { const O = S[side], D = S[1 - side]; pos++;
    const maker = K.pickBy(r, T[side], (a) => a.passing);
    if (r() >= K.clamp(SP.through + open + build(O, D) * SP.throughEdge + (O.iq - D.iq) * SP.throughIq, 0.12, 0.8)) {
      const by = K.pickBy(r, T[1 - side], (a) => a.defending * 0.7 + a.speed * 0.3); stat[by.id].tk++; stat[maker.id].lost++;
      return say(side, `${by.name} wins it from ${maker.name}`, { ev: 'stop', who: by.name, other: maker.name, x: Math.round(35 + r() * 30), y: Math.round(15 + r() * 70) }); }
    const shooter = K.pickBy(r, T[side], (a) => a.shooting, maker), passed = r() < SP.assist; stat[shooter.id].sh++; line.shots[side]++; if (passed) stat[maker.id].kp++;
    const spot = { x: Math.round(76 + r() * 18), y: Math.round(25 + r() * 50) };
    if (r() < K.clamp(SP.goal + (O.shooting - D.defending) * SP.goalEdge + (O.iq - D.iq) * SP.goalIq, 0.06, 0.7)) { score[side]++; stat[shooter.id].gl++; if (passed) stat[maker.id].as++;
      return say(side, `Goal: ${shooter.name}${passed ? ` (from ${maker.name})` : ''}`, { ev: 'goal', who: shooter.name, other: passed ? maker.name : null, pts: 1, ...spot }); }
    return say(side, `${shooter.name} shoots. No goal.`, { ev: 'shot', who: shooter.name, other: passed ? maker.name : null, ...spot });
  };
  for (let i = 0; i < ATTACKS; i++) { attack(0); attack(1); }
  if (score[0] === score[1]) {   // a shootout: five kicks each, then one each until it is settled
    const so = [0, 0], kick = (side) => { const who = K.pickBy(r, T[side], (a) => a.shooting); if (r() < K.clamp(SP.kick + (who.shooting - S[1 - side].defending) * SP.kickEdge, 0.4, 0.95)) so[side]++; };
    for (let i = 0; i < 5; i++) { kick(0); kick(1); } while (so[0] === so[1]) { kick(0); kick(1); }
    const w = so[0] > so[1] ? 0 : 1, hero = T[w].reduce((b, a) => (a.shooting > b.shooting ? a : b)); line.so = so; pos++; score[w]++;   // the shootout counts as the winning goal
    say(w, `Shootout: ${so[0]}–${so[1]}. ${hero.name} scores the winner.`, { ev: 'shootout', who: hero.name, pts: 1, so: [...so], x: 88, y: 50 });
  }
  return { score, won: score[0] > score[1] ? 'home' : 'away', stat, line, plays };
}
export function winChanceS(home, away, setting = {}, seed = 1, games = 400) { let w = 0; for (let i = 0; i < games; i++) if (playSoccer(home, away, setting, seed * 7919 + i).won === 'home') w++; return w / games; }

K.join({ RULES: S_RULES, game: playSoccer, bestPlan: bestPlanS, plans: Object.keys(S_PLANS), speed: 'speed', shiftEvery: 1, retireAt: 35,
  weigh: () => ({ shooting: 0.8, passing: 0.7, defending: 1.1, speed: 0.8, iq: 0.5 }),
  // the league's six columns: goals, assists, shots, tackles, chances made, balls lost
  slots: (s) => ({ pts: s.gl, ast: s.as, reb: s.sh, stl: s.tk, blk: s.kp, to: s.lost }), statKeys: ['gl', 'as', 'sh', 'tk', 'kp', 'lost'],
  rate: (a) => (4 * a.gl + 2.5 * a.as + 0.4 * a.sh + 0.7 * a.tk + 0.6 * a.kp - 0.3 * a.lost) / a.g,
  awards: { mvp: (a) => `${a.gl} goals and ${a.as} assists in ${a.g} games`, leaders: [['gl', 'Top scorer', 'goals'], ['as', 'Assists leader', 'assists'], ['sh', 'Shots leader', 'shots'], ['tk', 'Tackles leader', 'tackles']],
    defend: { score: (a, pg) => pg(a, 'tk'), line: (a, pg) => `${pg(a, 'tk').toFixed(1)} tackles a game` }, rookie: (a) => `${a.gl} goals in a first season`, size: 7 },
});
