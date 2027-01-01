// Draft Party: what every sport after hoops shares. A sport names its numbers, which place on the card each sits in, how
// many play, and how one game goes; the kit gives it the rest: how athletes lift each other, good and bad nights, house rules
// that raise or reduce a number, the computer's lineup, and the turning of the league's place names into the sport's own and
// back. The league code then runs it like any other (see game.mjs, registerSport).
import { AVERAGE, PER_POINT, TEAMWORK, registerSport, coachLift, onFloor } from './game.mjs';

export function kit({ id, attrs, place, play, squad }) {
  // More teammates lift each athlete than in hoops' five. Each lift is scaled so a whole side's lift adds up to the same.
  const perPoint = PER_POINT * 4 / (play - 1), mult = (n) => 1 + (n - AVERAGE) * perPoint;
  const KEY = Object.fromEntries(Object.entries(place).map(([k, p]) => [p, k])), places = Object.values(place);
  const avg = (t, k) => t.reduce((s, a) => s + a[k], 0) / t.length;
  const clamp = (p, lo = 0.02, hi = 0.95) => Math.min(hi, Math.max(lo, p));
  const overall = (a) => Math.round(attrs.reduce((s, k) => s + a[k], 0) / attrs.length);
  /** An athlete of this sport: its numbers, and for each the ONE teammate number it multiplies (set at random, once). */
  const make = (r, { id: aid, name, numbers } = {}) => { const a = { id: aid ?? id[0] + Math.floor(r() * 1e9), name: name ?? aid ?? 'Athlete', gives: {}, teamwork: TEAMWORK.start };
    for (const k of attrs) { a[k] = numbers?.[k] ?? Math.round(55 + r() * 40); a.gives[k] = attrs[Math.floor(r() * attrs.length)]; } return a; };
  /** Each athlete's numbers with teammates in: the region and crowd first, then every teammate's multipliers, Teamwork and the coach. */
  const totals = (list, { floor = {}, crowd = 0, mult: coach = null } = {}) => list.map((a, i) => { const t = { id: a.id, name: a.name };
    for (const k of attrs) { let m = 1; list.forEach((b, j) => { if (j !== i) for (const from of attrs) if (b.gives?.[from] === k) m *= mult(b[from]); });
      t[k] = (onFloor(a[k], floor[k]) + (typeof crowd === 'number' ? crowd : 0)) * m * (a.teamwork ?? 1) * (coach?.[k] ?? 1); } return t; });
  /** What the house rules do to each number: above 1 it counts for more, below 1 for less. */
  const ampOf = (RULES, rules = {}) => { const w = Object.fromEntries(attrs.map((k) => [k, 1])); for (const rid of Object.keys(rules)) { const x = rules[rid] && RULES[rid]; if (x?.on) w[x.on] *= x.amp; } return w; };
  // A side's averages with the house rules applied: a number's distance from the league average is stretched or squeezed.
  const sideOf = (t, amp) => Object.fromEntries(attrs.map((k) => [k, AVERAGE + (avg(t, k) - AVERAGE) * amp[k]]));
  const one = (a, amp) => Object.fromEntries(attrs.map((k) => [k, AVERAGE + (a[k] - AVERAGE) * amp[k]]));
  /** Tonight: a whole side can be up or down, and each athlete a little more. Steady nights switch it off, Wild nights double it. */
  const night = (r, rules, { side = 4, each = 3 } = {}) => { const big = rules.steadyNights ? 0 : rules.wildNights ? 2 : 1;
    return (t) => { const s = (r() * 2 - 1) * side * big; return t.map((a) => { const n = { ...a }; for (const k of attrs) n[k] = a[k] + s + (r() * 2 - 1) * each * big; return n; }); }; };
  const pickBy = (r, t, f, skip) => { const w = t.map((a) => (a === skip ? 0 : Math.max(1, f(a) - 40))); let x = r() * w.reduce((s, v) => s + v, 0);
    for (let i = 0; i < t.length; i++) { x -= w[i]; if (x <= 0) return t[i]; } return t[t.length - 1]; };
  /** The best `play` of a squad by a score of its totals. The computer never sees the other side. */
  const choose = (list, setting, score) => { if (list.length <= play) return [...list]; let best = null; const n = list.length, idx = Array.from({ length: play }, (_, i) => i);
    for (;;) { const pick = idx.map((i) => list[i]), v = score(totals(pick, setting)); if (!best || v > best.v) best = { v, pick };
      let i = play - 1; while (i >= 0 && idx[i] === n - play + i) i--; if (i < 0) break; idx[i]++; for (let j = i + 1; j < play; j++) idx[j] = idx[j - 1] + 1; }
    return best.pick; };
  // ---- as a league sport: numbers are kept by place; here they become the sport's own and go back
  const as = (a) => ({ id: a.id, name: a.name, teamwork: a.teamwork, ...Object.fromEntries(attrs.map((k) => [k, a[place[k]]])), gives: Object.fromEntries(attrs.map((k) => [k, KEY[a.gives?.[place[k]]]])) });
  const lift = (by = {}, none = 0, join = (x, y) => x + y, part = (v) => v / attrs.length) => { const out = Object.fromEntries(attrs.map((k) => [k, none]));
    for (const [p, v] of Object.entries(by || {})) { if (KEY[p]) out[KEY[p]] = join(out[KEY[p]], v); else for (const k of attrs) out[k] = join(out[k], part(v)); } return out; };
  const multOf = (m) => (m ? lift(m, 1, (x, y) => x * y, (v) => 1 + (v - 1) / attrs.length) : null);
  const settingOf = (s = {}) => ({ floor: lift(s.floor), crowd: s.crowd, rules: s.rules || {}, mults: [multOf(coachLift(s.systems?.[0])), multOf(coachLift(s.systems?.[1]))], plans: s.plans || [null, null] });
  const back = (t) => t.map((x) => { const o = { id: x.id, name: x.name }; for (const k of attrs) o[place[k]] = x[k]; o.athleticism = attrs.reduce((s, k) => s + x[k], 0) / attrs.length; return o; });
  /**
   * Put the sport in front of the league code. x: { RULES, game(home, away, setting, seed, opts), weigh(plan), bestPlan(mine, theirs, setting),
   * slots(stat) → the six table columns, statKeys, rate, awards, plans, priceScale, shiftEvery, retireAt, speed }.
   */
  const join = (x) => registerSport(id, {
    squad, lineup: play, places, speedPlace: x.speed ? place[x.speed] : undefined,
    ruleIds: Object.keys(x.RULES), rules: Object.fromEntries(Object.entries(x.RULES).filter(([, v]) => v.on).map(([rid, v]) => [rid, { favors: place[v.on], name: v.name, line: v.line, weigh: { [place[v.on]]: v.amp }, suits: v.amp > 1 ? 'Pick it if your side has more of it than theirs.' : 'Pick it if their side has more of it than yours.' }])),
    priceScale: 8 / squad, shiftEvery: x.shiftEvery, retireAt: x.retireAt, plans: x.plans, statKeys: x.statKeys, rate: x.rate, awards: x.awards,
    fit: (a) => { a.athleticism = Math.round(places.reduce((s, p) => s + a[p], 0) / places.length); return a; },
    totals: (list, o = {}) => back(totals(list.map(as), { floor: lift(o.floor), crowd: o.crowd, mult: multOf(o.mult) })),
    plan: (mine, theirs, s = {}) => x.bestPlan(mine.map(as), theirs.map(as), { floor: lift(s.floor), rules: s.rules || {} }),
    pick: (list, s = {}) => { const w = x.weigh(s.plan || 'balanced'), amp = ampOf(x.RULES, s.rules), ids = new Set(choose(list.map(as), { floor: lift(s.floor), mult: multOf(coachLift(s.coach)) }, (t) => attrs.reduce((v, k) => v + w[k] * amp[k] * avg(t, k), 0)).map((a) => a.id)); return list.filter((a) => ids.has(a.id)); },
    play: (home, away, s = {}, seed = 1, o = {}) => { const H = home.map(as), A = away.map(as), st = settingOf(s);
      st.plans = [st.plans[0] || x.bestPlan(H, A, st), st.plans[1] || x.bestPlan(A, H, { floor: {}, rules: st.rules })];
      const g = x.game(H, A, st, seed, o); for (const v of Object.values(g.stat)) Object.assign(v, x.slots(v)); return { ...g, plans: st.plans }; },
  });
  return { attrs, place, play, squad, avg, clamp, overall, make, totals, ampOf, sideOf, one, night, pickBy, choose, join };
}
