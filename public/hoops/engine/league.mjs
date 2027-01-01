// Draft Hoops — a league over many seasons: the one draft board, contracts, the cap, growth and aging, Shift points.
import { ATTRS, RULES, REGIONS, CAP, SYSTEMS, CONF_WORDS, COACH_MOST, confOf, floorX, makeAthlete, overall, price, rng, rulePrice, pickFive, totals, weights, useSport, sportNow, squadNow, ruleIds } from './game.mjs';
import { standings, playoffs, lottery } from './season.mjs';

/** Athlete pictures: 144 faces, each a different kind of animal, on twelve sheets of twelve. A face is a number 0 to 143. */
export const FACES = 192;
export function nextFace(league, r) { const used = new Set([...league.teams.flatMap((t) => t.athletes), ...league.board].map((c) => c.face).filter((f) => f != null)); const start = Math.floor(r() * FACES); for (let i = 0; i < FACES; i++) { const f = (start + i * 7) % FACES; if (!used.has(f)) return f; } return start; }
export const WAIVER_YEARS = 3, ROSTER = 8, RULE_CARDS = 3, RETIRE_AT = 34, ROOKIES_A_SEASON = 20, SHIFT_MOST = 5;
// ROSTER and RETIRE_AT are hoops'. The league code asks these, so a sport with a bigger squad or a later retiring age runs on the same code.
const roster = () => squadNow(), retireAt = () => sportNow()?.retireAt ?? RETIRE_AT;
// One first name to an athlete: nobody in a league shares one (Miles 2026-12-30). 242 names; a league holds about 170 athletes at most.
export const FIRST = ['Juno', 'Sol', 'Bex', 'Odie', 'Rue', 'Tam', 'Wes', 'Ivo', 'Kade', 'Nia', 'Pax', 'Lio', 'Ari', 'Dez', 'Fen', 'Gia', 'Hal', 'Io', 'Jax', 'Kit', 'Lux', 'Mo', 'Noa', 'Oz', 'Pia', 'Quin', 'Ren', 'Sky', 'Tov', 'Uma', 'Van', 'Wyn', 'Xan', 'Yul', 'Zed', 'Bo', 'Cy', 'Dot', 'Eli', 'Fox', 'Ace', 'Abel', 'Ada', 'Alba', 'Amos', 'Andre', 'Anya', 'Arlo', 'Asa', 'Ash', 'Aya', 'Bea', 'Beck', 'Blu', 'Bram', 'Bree', 'Brio', 'Cade', 'Cal', 'Cam', 'Cato', 'Ciro', 'Clay', 'Cleo', 'Cole', 'Dara', 'Dash', 'Dax', 'Dean', 'Deja', 'Demi', 'Dion', 'Drew', 'Duke', 'Ebo', 'Eden', 'Edie', 'Elio', 'Ember', 'Emre', 'Enzo', 'Esme', 'Ezra', 'Faye', 'Finn', 'Flo', 'Ford', 'Gabe', 'Gale', 'Gem', 'Gio', 'Grey', 'Gus', 'Hana', 'Hugo', 'Ike', 'Ines', 'Iris', 'Isa', 'Jace', 'Jade', 'Jai', 'Jem', 'Jett', 'Joss', 'Jude', 'Kai', 'Kali', 'Kato', 'Keo', 'Kian', 'Koa', 'Kya', 'Lane', 'Lev', 'Lexi', 'Liv', 'Loa', 'Lola', 'Luca', 'Lyle', 'Mack', 'Mae', 'Mali', 'Mars', 'Maz', 'Mika', 'Milo', 'Mira', 'Nash', 'Nell', 'Neo', 'Nico', 'Niko', 'Noor', 'Nova', 'Nyx', 'Obi', 'Omar', 'Ona', 'Orin', 'Otis', 'Otto', 'Paz', 'Penn', 'Perry', 'Poe', 'Remy', 'Reza', 'Rhys', 'Rio', 'Roan', 'Roux', 'Rory', 'Rumi', 'Ryo', 'Sage', 'Saul', 'Seb', 'Shai', 'Shea', 'Sia', 'Silas', 'Sora', 'Suki', 'Taj', 'Tala', 'Teo', 'Tess', 'Theo', 'Tia', 'Tobi', 'Trey', 'Tru', 'Tye', 'Ugo', 'Uri', 'Vada', 'Veda', 'Vic', 'Vito', 'Wade', 'Wren', 'Yael', 'Yara', 'Yuki', 'Zane', 'Zara', 'Zeke', 'Zia', 'Zola', 'Zuri', 'Amara', 'Baz', 'Bodhi', 'Caio', 'Dre', 'Eamon', 'Femi', 'Goran', 'Hiro', 'Imani', 'Jovi', 'Kenji', 'Lazlo', 'Malik', 'Nadia', 'Osric', 'Pilar', 'Quade', 'Rafa', 'Soren', 'Tariq', 'Ulla', 'Vesper', 'Waylon', 'Xiomara', 'Yosef', 'Zenon', 'Anouk', 'Bruno', 'Cosmo', 'Dalia', 'Elan', 'Fable', 'Gideon', 'Indy', 'Jonah', 'Leif', 'Mateo', 'Nyla', 'Ozzy', 'Priya', 'Rocco', 'Stellan', 'Tatum', 'Umi', 'Viggo', 'Wilder', 'Xavi', 'Yves', 'Zephyr'];
const LAST = ['Vale', 'Reyes', 'Okafor', 'Hart', 'Lin', 'Brooks', 'Dalton', 'Mare', 'Moss', 'Calder', 'Oyelaran', 'Santos', 'Quill', 'Navarro', 'Ashby', 'Tran', 'Bellamy', 'Cruz', 'Darrow', 'Eze', 'Frost', 'Greer', 'Hollis', 'Idris', 'Juarez', 'Kovac', 'Lark', 'Mbeki', 'North', 'Osei'];
const COACH = ['Mara Stone', 'Del Whitaker', 'Ines Park', 'Abe Lowry', 'Tess Monroe', 'Gus Varga', 'Rhea Dunn', 'Cal Ibarra', 'Opal Finch', 'Ned Sato', 'Vi Marsh', 'Hugo Bale', 'Lena Roth', 'Sam Achebe', 'Joan Pell', 'Ray Okoro', 'Nora Vance', 'Theo Brandt', 'Ada Calloway', 'Luis Marek', 'Bea Kessler', 'Omar Tindall', 'June Abara', 'Cass Verdi', 'Milo Strand', 'Ruth Okabe', 'Dane Holloway', 'Fern Castell', 'Ike Maddox', 'Pia Lindqvist', 'Walt Serrano', 'Zora Banks', 'Kit Amadi', 'Lou Petrov', 'Gwen Tao', 'Arlo Voss', 'Mina Farrow', 'Jude Okonjo', 'Sal Brennan', 'Tova Reyes'];
const WORD = { scoring: 'Scoring', playmaking: 'Playmaking', defense: 'Defense', rebounding: 'Rebounding', athleticism: 'Athleticism', iq: 'IQ' };

/** How many young athletes are stars who can reach 91 to 98 (Miles 2026-12-30: of the 96 on teams, 7 or 8 between 90 and 98). */
export const STAR_SHARE = 0.16, BEST = 98;
/** A new athlete for the board. Rookies are 19 to 21 with room to grow; the rest already have a past. */
export function newAthlete(r, id, { rookie = false, used = null } = {}) {
  const fi = Math.floor(r() * FIRST.length), last = LAST[Math.floor(r() * LAST.length)]; let first = FIRST[fi];
  if (used) { for (let k = 0; k < FIRST.length && used.has(first); k++) first = FIRST[(fi + 1 + k) % FIRST.length]; used.add(first); }   // the next free name; only a league with more athletes than names repeats one
  const a = makeAthlete(r, { id, name: first + ' ' + last });
  a.age = rookie ? 19 + Math.floor(r() * 3) : 22 + Math.floor(r() * 11);
  a.rookie = rookie;
  // Talent (Miles 2026-12-30: "a little bit more gap between really good players and not really good players"): 1 athlete in 20 is
  // well above the rest, 3 in 20 above, 4 in 20 below and 2 in 20 well below. Read off the athlete's own numbers, so no extra roll.
  const h = (a.scoring * 7 + a.iq * 13 + a.defense * 3 + a.rebounding * 5) % 20, lift = h === 0 ? 7 : h <= 3 ? 4 : h <= 13 ? 0 : h <= 17 ? -4 : -7;
  for (const k of ATTRS) a[k] = Math.max(40, Math.min(99, a[k] + lift - (rookie ? 8 : 0)));
  if (rookie) { const over = overall(a) - 75; if (over > 0) for (const k of ATTRS) a[k] = Math.max(40, a[k] - over); }   // a rookie starts at 75 at most
  // What they can reach is its own roll, apart from where they start: 1 young athlete in 20 is a star who can reach 92 to 99; 3 in 10 have
  // almost nothing left (1 to 4 more); most have 5 to 10; 1 in 5 has 11 to 16. A 75 may be capped at 77, a 62 may reach 95.
  if (a.age < 25) { const u = r(); a.potential = u < STAR_SHARE ? 91 + Math.floor((u / STAR_SHARE) * 8) : Math.max(overall(a), Math.min(91, overall(a) + (u < 0.35 ? 1 + Math.floor((Math.max(0, u - STAR_SHARE) / 0.3) * 4) : u < 0.8 ? 5 + Math.floor(((u - 0.35) / 0.45) * 6) : 11 + Math.floor(((u - 0.8) / 0.2) * 6)))); }
  else a.potential = Math.min(BEST, overall(a) + (a.age < 29 ? (a.scoring + a.iq + a.age) % 4 : 0));   // an athlete in their prime may still have a little left
  const roll = r(); a.longevity = roll < 0.25 ? 'early' : roll < 0.75 ? 'steady' : 'late';
  a.known = !rookie;   // a rookie's true numbers and targets are hidden until a season is played or a manager looks
  a.kind = 'athlete'; a.shifted = 0; return a;
}
/**
 * A head coach (Miles 2026-12-30, replacing levels): a system, six numbers 0 to 10 (each point is half a percent on that total for
 * their five) and confidence, which follows how their time with the franchise is going. The six numbers are moved with Shift points,
 * the same ones athletes use, up to 10 moves a season. The field strength is kept in step with confidence for the system's steps.
 */
export const COACH_SHIFT = 10, COACH_WAIVER_YEARS = 3, COACHES_SPARE = 6;
const coachWords = (c) => { c.strength = confOf(c) + 1; c.price = 3 + Math.min(2, Math.floor(ATTRS.reduce((s, k) => s + (c.cat[k] || 0), 0) / 8)); c.line = `${SYSTEMS[c.system].name}. ${SYSTEMS[c.system].line}`; return c; };
const newCoach = (r, i, name) => {
  const ids = Object.keys(SYSTEMS), system = ids[i % ids.length], favors = SYSTEMS[system].favors, q = rng(Math.floor(r() * 1e9) + i + 1), cat = {};   // one roll from the league's own stream, as before
  for (const k of ATTRS) cat[k] = Math.floor(q() * 4); cat[favors] = 5 + Math.floor(q() * 4);
  return coachWords({ kind: 'coach', id: 'c' + i, face: i % 24, name: name ?? COACH[i % COACH.length], system, cat, conf: 50, wins: 0, years: 0, favors });
};
/** A coach from before confidence gets their six numbers once: the same every time, from their own id. */
export function coachFix(league) {
  let n = 0;
  for (const c of [...league.teams.map((t) => t.coach), ...league.board].filter((x) => x?.kind === 'coach' && SYSTEMS[x.system] && !x.cat)) {
    const q = rng([...c.id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) % 1e9 + 1); c.cat = {}; for (const k of ATTRS) c.cat[k] = Math.floor(q() * 4); c.cat[c.favors] = 5 + Math.floor(q() * 4);
    c.conf = [25, 50, 75][(c.strength || 2) - 1] ?? 50; delete c.most; delete c.xp; coachWords(c); n++;
  }
  return n;
}
export const confWord = (c) => CONF_WORDS[confOf(c)];
/** Confidence moves a little each season (at most 12 from results): a winning record lifts it, a losing one drops it, a playoff run adds more. */
export function coachSeason(league, team, at, left) {
  const c = team.coach; if (!c?.cat) return 0;
  if (c.with !== team.id) { if (c.with) c.conf = 50; c.with = team.id; c.tenure = 0; }   // a new franchise is a new start
  const games = team.w + team.l, was = confOf(c), d = Math.max(-12, Math.min(12, Math.round((games ? team.w / games - 0.5 : 0) * 24) + (at < 0 ? -3 : left === 0 ? 8 : left === 1 ? 4 : 1)));   // missing the playoffs costs 3; a round or two is 1, the final 4, the title 8
  c.conf = Math.max(5, Math.min(95, (c.conf ?? 50) + Math.round((50 - (c.conf ?? 50)) * 0.15) + d));   // and it settles a little toward the middle each year c.wins = (c.wins || 0) + team.w; c.years = (c.years || 0) + 1; c.tenure = (c.tenure || 0) + 1; c.last = d; c.moved = 0; coachWords(c);
  if (confOf(c) !== was) league.log.push(`${c.name}'s confidence is ${confWord(c).toLowerCase()} now.`);
  return d;
}
/** A summer clinic: 2 cap for as long as you hold this coach, confidence +10, once a summer. */
export function coachClinic(league, teamId) {
  const team = league.teams.find((t) => t.id === teamId), c = team?.coach; if (!c?.cat) throw new Error('No head coach to send.');
  if ((c.conf ?? 50) >= 95) throw new Error(`${c.name}'s confidence is as high as it goes.`);
  if (c.clinic === league.season) throw new Error('One clinic a summer.');
  if (spent(team) + 2 > capOf(league)) throw new Error(`A clinic needs 2 cap and you have ${Math.max(0, capOf(league) - spent(team))}.`);
  c.paid = (c.paid ?? 0) + 2; c.clinic = league.season; c.conf = Math.min(95, (c.conf ?? 50) + 10); coachWords(c); return c;
}
/** A Shift point on the coach: 1 from one of their six numbers to another, up to 10 a season. */
export function shiftCoach(league, teamId, from, to) {
  const team = league.teams.find((t) => t.id === teamId), c = team?.coach;
  if (!c?.cat || from === to || !ATTRS.includes(from) || !ATTRS.includes(to)) throw new Error('Pick two different attributes.');
  if (team.shift < 1) throw new Error('No Shift points left.');
  if ((c.moved || 0) >= COACH_SHIFT) throw new Error(`${c.name} has been moved ${COACH_SHIFT} times this season.`);
  if (c.cat[from] <= 0 || c.cat[to] >= COACH_MOST) throw new Error('That number cannot move further.');
  c.cat[from]--; c.cat[to]++; c.moved = (c.moved || 0) + 1; team.shift--; return c;
}
/** A franchise the computer runs moves its coach toward what its house rules and system reward, with the Shift points its athletes left. */
export function autoCoachShift(league, teamId) {
  const team = league.teams.find((t) => t.id === teamId), c = team?.coach; if (!c?.cat) return 0;
  const w = weights(team.home ? { [team.home[0]]: true, [team.home[1]]: true } : {}, c); let n = 0;
  for (; team.shift > 0 && (c.moved || 0) < COACH_SHIFT; n++) {
    const to = ATTRS.filter((k) => c.cat[k] < COACH_MOST).sort((x, y) => w[y] - w[x] || c.cat[y] - c.cat[x])[0], from = ATTRS.filter((k) => c.cat[k] > 0 && k !== to).sort((x, y) => w[x] - w[y] || c.cat[x] - c.cat[y])[0];
    if (!to || !from || w[to] <= w[from]) break; shiftCoach(league, teamId, from, to);
  }
  return n;
}
/** The eight best veterans at the founding are lifted into 90 to 98, so a new league has its stars from day one. */
function topUp(board) {
  const vets = board.filter((c) => c.kind === 'athlete' && !c.rookie).sort((a, b) => overall(b) - overall(a) || a.id.localeCompare(b.id));
  [97, 95, 94, 93, 92, 91, 90, 90].forEach((to, i) => { const a = vets[i]; if (!a) return; for (let guard = 0; overall(a) < to && guard < 60; guard++) for (const k of ATTRS) if (a[k] < 99) a[k]++; a.potential = Math.max(a.potential, overall(a)); });
}
/** A league and its founding board: every kind of card on one board. */
/** League settings chosen before the draft: the cap, seconds a pick (0 = no limit), and whether the first draft turns around each round. */
export const SETTINGS = { cap: [100, 120, 140], seconds: [30, 60, 90, 0], order: ['snake', 'straight'], series: [1, 3, 7] };
/** First names in use, for handing out a free one. */
export const firstNames = (league) => new Set([...league.teams.flatMap((t) => t.athletes), ...league.board.filter((c) => c.kind === 'athlete')].map((a) => a.name.split(' ')[0]));
/** A league begun before names were unique: every athlete after the first with a first name gets a free one. Returns how many changed. */
export function dedupeNames(league) {
  const all = [...league.teams.flatMap((t) => t.athletes), ...league.board.filter((c) => c.kind === 'athlete')], seen = new Set(), dup = [];
  for (const a of all) { const f = a.name.split(' ')[0]; if (seen.has(f)) dup.push(a); else seen.add(f); }
  for (const a of dup) { const free = FIRST.find((n) => !seen.has(n)); if (!free) break; seen.add(free); a.name = free + a.name.slice(a.name.indexOf(' ')); }
  return dup.length;
}
export const capOf = (league) => league?.set?.cap ?? CAP;
/**
 * The people of a league, for a sport it adds: who they are and the two things that go with them into every sport.
 * Taken from the league's first sport: everyone on a franchise or on the board.
 */
export const peopleOf = (league) => { const speed = useSport(league.sport)?.speedPlace; return [...league.teams.flatMap((t) => t.athletes), ...league.board.filter((c) => c.kind === 'athlete')]
  .map((a) => ({ pid: a.pid ?? a.id, name: a.name, face: a.face, age: a.age, iq: a.iq, body: speed ? a[speed] : a.athleticism })); };
// The board's athletes become the league's people, best known first: same name, picture and age; IQ is the same number in
// every sport; the body (hoops Athleticism) sets Speed where the sport has it. Everything else is the sport's own roll.
function sameAthletes(board, people, game) {
  const mine = board.filter((c) => c.kind === 'athlete');
  people.slice(0, mine.length).forEach((p, i) => { const a = mine[i];
    Object.assign(a, { pid: p.pid, name: p.name, face: p.face, age: p.age, iq: p.iq, rookie: false, known: true });
    if (p.body != null) a[game?.speedPlace || 'athleticism'] = p.body;   // the body is Speed where a sport has it, Athleticism in hoops
    a.potential = Math.max(a.potential ?? 0, overall(a)); });
}
// A rookie who is someone another sport of this league already met: same name, picture, age and IQ, the same body, and this
// sport's own roll for the rest. Still 75 at most to start.
function samePerson(a, p, game) {
  const body = game?.speedPlace || 'athleticism';
  Object.assign(a, { pid: p.pid, name: p.name, face: p.face, age: p.age, iq: p.iq }); if (p.body != null) a[body] = p.body;
  for (let g = 0; overall(a) > 75 && g < 40; g++) for (const k of ATTRS) if (k !== 'iq' && k !== body && a[k] > 40) a[k]--;
  if (game?.fit) game.fit(a);
  a.potential = Math.max(a.potential ?? 0, overall(a));
}
/** The rookie class a league's last summer made, as people another of its sports can meet. root: this is the league's first sport. */
export const classOf = (league, root) => { const speed = useSport(league.sport)?.speedPlace, ids = new Set(league.rookieClass || []);
  return league.board.filter((c) => c.kind === 'athlete' && ids.has(c.id)).map((a) => ({ pid: a.pid ?? (root ? a.id : `${league.sport}:${a.id}`), name: a.name, face: a.face, age: a.age, iq: a.iq, body: speed ? a[speed] : a.athleticism })); };
export function foundLeague(seed = 1, { size = 12, you = 0, name = 'Your team', league = 'My league', color = null, set = {}, sport = 'hoops', people = null } = {}) {
  const game = useSport(sport), r = rng(seed), board = [], used = new Set();
  const faces = Array.from({ length: FACES }, (_, i) => i); for (let i = FACES - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  for (let i = 0; i < size * roster() + 24; i++) { const a = newAthlete(r, 'a' + i, { rookie: r() < 0.2, used }); a.face = faces[i % FACES]; board.push(a); }
  REGIONS.slice(0, Math.max(size, 12)).forEach((g, i) => board.push({ kind: 'region', id: 'g' + i, ...g }));
  for (let i = 0; i < size + 2; i++) board.push(newCoach(r, i));
  const r2 = rng(seed * 31 + 7); for (let i = size + 2; i < size + COACHES_SPARE; i++) board.push(newCoach(r2, i));   // six coaches nobody holds, so there is a choice (their own rolls, so the rest of the league is as before)
  topUp(board);
  // Another sport in a league that already plays one: the same athletes, with the same name, picture and age, and this sport's
  // own numbers. After the stars are lifted, so a person's IQ is the same number in every sport whoever they are.
  if (people) { sameAthletes(board, people, game); for (const a of board) if (a.kind === 'athlete' && !a.pid) a.pid = `${sport}:${a.id}`; }   // someone this sport added is its own person
  if (game?.fit) for (const a of board) if (a.kind === 'athlete') { game.fit(a); a.potential = Math.max(a.potential ?? 0, overall(a)); }
  // Two of each house rule, or more where a sport has few rules, so every franchise can hold three.
  const copies = Math.max(2, Math.ceil(size * RULE_CARDS * 1.3 / ruleIds().length));
  for (const id of ruleIds()) for (let c = 0; c < copies; c++) board.push({ kind: 'rule', id: `r-${id}-${c}`, rule: id, name: RULES[id].name, line: RULES[id].line, favors: RULES[id].favors, price: rulePrice(id) });
  const teams = Array.from({ length: size }, (_, i) => ({ id: 't' + i, name: i === you ? name : 'Team ' + (i + 1), you: i === you, ...(i === you && color ? { color } : {}), region: null, coach: null, rules: [], home: [], away: null, athletes: [], w: 0, l: 0, pf: 0, pa: 0, shift: 0 }));
  const order = teams.map((t) => t.id); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { name: league, ...(sport !== 'hoops' ? { sport } : {}), seed, season: 1, round: 0, games: [], teams, board, next: size * roster() + 24, draft: { order, pick: 0, snake: set.order !== 'straight' }, set: { versus: !!set.versus, cap: SETTINGS.cap.includes(set.cap) ? set.cap : CAP, seconds: SETTINGS.seconds.includes(set.seconds) ? set.seconds : null, order: set.order === 'straight' ? 'straight' : 'snake', series: SETTINGS.series.includes(set.series) ? set.series : 1 }, phase: 'draft', log: [] };
}

export const priceOf = (league, card) => (card.kind !== 'athlete' ? card.price : card.rookie && league.phase === 'draft' ? Math.max(2, 9 - Math.floor(league.draft.pick / league.teams.length)) : price(card));
export const spent = (t) => [...t.athletes, ...t.rules, t.region, t.coach, ...(t.dead || [])].filter(Boolean).reduce((s, c) => s + (c.paid ?? 0), 0);
export const needs = (t) => ({ athlete: roster() - t.athletes.length, region: t.region ? 0 : 1, coach: t.coach ? 0 : 1, rule: RULE_CARDS - t.rules.length });
const needCount = (t) => Object.values(needs(t)).reduce((a, b) => a + b, 0);
const floorCost = { athlete: 2, region: 4, coach: 3, rule: 1 };
/** Whose pick it is. The founding draft turns around each round (a snake); every later draft keeps the lottery's order, round after round. A franchise with nothing left to fill is passed over. */
export function onClock(league) {
  useSport(league.sport);
  const n = league.teams.length, by = Object.fromEntries(league.teams.map((t) => [t.id, t]));
  for (let guard = 0; guard < n * 2; guard++) {
    const round = Math.floor(league.draft.pick / n), i = league.draft.pick % n;
    const snake = league.draft.snake ?? league.season === 1;   // the founding draft turns around each round; later drafts keep the lottery's order every round
    const slot = by[league.draft.order[snake && round % 2 ? n - 1 - i : i]];
    const t = round < PICK_ROUNDS ? by[pickOwner(league, pickId(round + 1, slot.id))] : slot;   // a traded pick is used by whoever holds it
    if (needCount(t) > 0) return t;
    league.draft.pick++;
  }
  return null;
}
/**
 * The minimum contract. A franchise that is short of eight athletes can never be stuck: outside the draft it may always sign
 * one of the three lowest-rated free agents for 1, for one season, even when that goes over the cap.
 */
export function minimumFor(league, team, card) {
  // House rules cost 1 to 3 (2026-12-29). A team with no room left for any rule on the board may still take one of the cheapest at 1,
  // for one season, so every franchise always ends a draft with its three.
  if (card.kind === 'rule') { if (team.rules.length >= RULE_CARDS || league.board.some((c) => c.kind === 'rule' && fits(league, team, c))) return false;
    return league.board.filter((c) => c.kind === 'rule' && !team.rules.some((x) => x.rule === c.rule)).sort((a, b) => a.price - b.price).slice(0, 3).includes(card); }
  if (card.kind !== 'athlete' || team.athletes.length >= roster()) return false;
  // In the draft the minimum contract opens only when no athlete left fits under the cap, so a team can always finish its eight.
  if (league.phase === 'draft' && league.board.some((c) => c.kind === 'athlete' && fits(league, team, c))) return false;
  return league.board.filter((c) => c.kind === 'athlete').sort((a, b) => overall(a) - overall(b)).slice(0, 3).includes(card);
}
const fits = (league, team, card) => { const need = needs(team); let reserve = 0; for (const k of Object.keys(need)) reserve += (need[k] - (k === card.kind ? 1 : 0)) * floorCost[k]; return spent(team) + priceOf(league, card) + reserve <= capOf(league); };
/** Why a card cannot be taken, or null when it can. */
export function cannotTake(league, team, card) {
  const need = needs(team);
  if (!need[card.kind]) return `No room for another ${card.kind}.`;
  let reserve = 0; for (const k of Object.keys(need)) reserve += (need[k] - (k === card.kind ? 1 : 0)) * floorCost[k];
  if (spent(team) + priceOf(league, card) + reserve > capOf(league)) return minimumFor(league, team, card) ? null : 'That would leave too little under the cap to fill the rest.';
  return null;
}
/** Take one card for one to three seasons. */
/**
 * A first contract (Miles 2026-12-31: "dont want to take too long"): nobody chooses years in a draft. An athlete's is read off
 * their age, so contracts end in different summers; a region's and a coach's is one season, a tryout; a house rule's is two.
 */
export const firstContract = (c) => (c.kind === 'athlete' ? (c.age <= 24 ? 3 : c.age <= 29 ? 2 : 1) : c.kind === 'region' || c.kind === 'coach' ? 1 : 2);
export function take(league, teamId, cardId, seasons = 2) {
  useSport(league.sport);
  const team = league.teams.find((t) => t.id === teamId), card = league.board.find((c) => c.id === cardId);
  if (!team || !card) throw new Error('No such card.');
  if (league.phase === 'draft' && onClock(league) !== team) throw new Error('It is not your pick.');
  const why = cannotTake(league, team, card); if (why) throw new Error(why);
  const cheap = !fits(league, team, card) && minimumFor(league, team, card);
  card.paid = cheap ? 1 : priceOf(league, card); card.seasons = cheap ? 1 : league.phase === 'draft' ? firstContract(card) : Math.min(3, Math.max(1, seasons)); if (card.rookie) card.rookieSeason = league.season; card.rookie = false;   // in a draft the card sets its own length
  league.board.splice(league.board.indexOf(card), 1);
  // when it was taken, for its card: a draft pick (season, round, pick) or signed as a free agent
  card.got = league.phase === 'draft' ? { season: league.season, pick: league.draft.pick + 1, round: Math.floor(league.draft.pick / league.teams.length) + 1, by: team.id } : { season: league.season, signed: true, by: team.id };
  if (card.kind === 'athlete') team.athletes.push(card); else if (card.kind === 'region') team.region = card; else if (card.kind === 'coach') { team.coach = card; if (card.cat && card.with !== team.id) { if (card.with) card.conf = 50; card.with = team.id; card.tenure = 0; card.strength = confOf(card) + 1; } delete card.unsigned; }
  else { team.rules.push(card); const ids = team.rules.map((c) => c.rule); team.home = [ids[0], ids[1] ?? ids[0]]; team.away = ids[2] ?? ids[0]; }
  league.log.push(`${team.name} took ${card.name} for ${Math.round(card.paid * 10) / 10}.`);
  if (league.phase === 'draft') (league.taken ||= []).push({ n: league.draft.pick + 1, team: team.id, kind: card.kind, id: card.id, name: card.name });   // every pick, in order, for the draft screen
  if (league.phase === 'draft') { league.draft.pick++; if (!onClock(league)) (league.phase = 'season', league.picks = {}); }
  return card;
}
/** The computer's pick: the card that helps most that it can still afford. Also used when a timer runs out. */
export function autoPick(league, teamId) {
  const team = league.teams.find((t) => t.id === teamId), need = needs(team);
  const kind = need.region ? 'region' : need.athlete > 3 ? 'athlete' : need.coach ? 'coach' : need.athlete ? 'athlete' : 'rule';
  // The computer spends the cap it has: an athlete's price only counts against them above this team's share per open athlete slot,
  // so a team that took a cheap region uses the room on better athletes.
  const other = need.region * floorCost.region + need.coach * floorCost.coach + need.rule * floorCost.rule, share = need.athlete ? (capOf(league) - spent(team) - other) / need.athlete : 0;
  // A person who lets the game draft for them can say how (Miles 2027-01-01): win now looks only at today, build young at what an
  // athlete can become and how long they have. No AI: the same arithmetic with other weights. The computer's teams stay balanced.
  const how = team.autoPlan, up = how === 'now' ? 0 : how === 'young' ? 0.8 : 0.3, old = (c) => (how === 'young' ? Math.max(0, c.age - 24) * 0.7 : how === 'now' && c.rookie ? 3 : 0);
  const worth = (c) => (c.kind === 'athlete' ? overall(c) + (c.potential - overall(c)) * up - old(c) - Math.max(0, priceOf(league, c) - share) * 1.5 : c.kind === 'coach' ? c.price : c.kind === 'region' ? c.price : 1);
  const ok = league.board.filter((c) => c.kind === kind && !cannotTake(league, team, c) && !(kind === 'rule' && team.rules.some((x) => x.rule === c.rule)));
  const best = ok.sort((a, b) => worth(b) - worth(a))[0] || league.board.filter((c) => !cannotTake(league, team, c) && !(sportNow() && c.kind === 'rule' && team.rules.some((x) => x.rule === c.rule))).sort((a, b) => priceOf(league, a) - priceOf(league, b))[0];   // outside hoops a franchise never holds the same house rule twice
  if (!best) {   // nothing this team can take: move on, and end the draft when nobody can take anything (it must never wait forever)
    const anyone = league.teams.some((t) => league.board.some((c) => !cannotTake(league, t, c)));
    league.draft.pick++; if (!anyone || !onClock(league)) (league.phase = 'season', league.picks = {}); return null; }
  return take(league, teamId, best.id, kind === 'athlete' && best.age < 25 ? 3 : 2);
}
export function autoDraft(league, until = () => false) { for (let t; league.phase === 'draft' && (t = onClock(league)) && !until(t);) autoPick(league, t.id); return league; }

/** Move one point between two attributes of one athlete. Costs one Shift point; five at most on an athlete a season. */
export function spendShift(league, teamId, athleteId, from, to) {
  useSport(league.sport);
  const team = league.teams.find((t) => t.id === teamId), a = team?.athletes.find((x) => x.id === athleteId);
  const has = (k) => ATTRS.includes(k) && (!sportNow()?.places || sportNow().places.includes(k));
  if (!a || from === to || !has(from) || !has(to)) throw new Error('Pick an athlete and two different attributes.');
  if (team.shift < 1) throw new Error('No Shift points left.');
  if ((a.shifted || 0) >= SHIFT_MOST) throw new Error(`${a.name} has been moved ${SHIFT_MOST} times this season.`);
  if (a[from] <= 40 || a[to] >= 99) throw new Error('That number cannot move further.');
  a[from]--; a[to]++; a.shifted = (a.shifted || 0) + 1; team.shift--; return a;
}

/**
 * Let an athlete go before the contract ends. The franchise keeps paying the contract until it runs out
 * (it still counts under the cap), and the athlete joins the board for anyone to take.
 */
export function release(league, teamId, athleteId) {
  const team = league.teams.find((t) => t.id === teamId), a = team?.athletes.find((x) => x.id === athleteId);
  if (!a) throw new Error('No such athlete on this team.');
  if (team.athletes.length <= 5) throw new Error('A franchise needs five athletes to play.');
  (team.dead ||= []).push({ name: a.name, paid: a.paid, seasons: a.seasons });
  team.athletes.splice(team.athletes.indexOf(a), 1);
  delete a.paid; delete a.seasons; a.unsigned = 0; league.board.push(a);
  league.log.push(`${team.name} let ${a.name} go and keeps paying the contract.`);
  return a;
}

/**
 * Where a franchise's Shift points would do the most good: one move at a time, the move that lifts the best five's six totals most
 * (weighed by its own house rules and coach), until the points run out or nothing helps. Returns [{ id, name, from, to }]; changes nothing.
 */
export function planShift(league, teamId, most = Infinity) {
  const team = league.teams.find((t) => t.id === teamId); if (!team || team.athletes.length < 5 || !team.region) return [];
  const rules = team.home ? { [team.home[0]]: true, [team.home[1]]: true } : {}, w = weights(rules, team.coach), floor = team.region.floor;
  const ids = pickFive(team.athletes, { floor, rules, coach: team.coach }).map((a) => a.id), five = team.athletes.filter((a) => ids.includes(a.id)).map((a) => ({ ...a }));
  const score = () => totals(five, { floor }).reduce((x, t) => x + ATTRS.reduce((y, k) => y + t[k] * (w[k] ?? 1), 0), 0);
  const used = Object.fromEntries(five.map((a) => [a.id, a.shifted || 0])), moves = [];
  for (let n = Math.min(most, team.shift); n > 0; n--) { const now = score(); let best = null;
    for (const a of five) { if (used[a.id] >= SHIFT_MOST) continue; for (const from of ATTRS) for (const to of ATTRS) { if (from === to || a[from] <= 40 || a[to] >= 99) continue; a[from]--; a[to]++; const gain = score() - now; a[from]++; a[to]--; if (gain > 0.05 && (!best || gain > best.gain)) best = { a, from, to, gain }; } }
    if (!best) break; best.a[best.from]--; best.a[best.to]++; used[best.a.id]++; moves.push({ id: best.a.id, name: best.a.name, from: best.from, to: best.to }); }
  return moves;
}
/** Spend them that way. Used for every franchise the computer runs when the regular season ends, and by a person who accepts the preview. */
export function autoShift(league, teamId, moves = planShift(league, teamId)) { let n = 0; for (const m of moves) { try { spendShift(league, teamId, m.id, m.from, m.to); n++; } catch { break; } } return n; }

/**
 * Develop your region over a summer (Miles 2026-12-30: "alter your current city... and develop it"). One change a summer, paid in cap
 * for as long as you hold the region: a louder crowd (quiet → loud → fierce, 2 cap a step) or a new thing its training room grows (1 cap).
 */
export const CROWDS = ['quiet', 'loud', 'fierce'], TRAIN_BOOST = [0.08, 0.14, 0.2], FLOOR_MOST = 6, REGION_UPGRADES = 3, REROLL_COST = 3;
/** What an upgrade costs (Miles 2026-12-30): the region's first is 1 cap, its second 2, its third 3; a training room step is always 1. It joins the region's price for good. */
export const upgradeCost = (g, track) => (track === 'training' ? 1 : Math.min(3, (g.upgrades || 0) + 1));
/** The three things a region can reroll: a new attribute at random, 3 cap for the coming season only, and the change stays. */
export const REROLLS = ['plus', 'minus', 'trains'];
/** A region has three upgrades in it, across all its tracks, so no two end up the same. */
export const upgradesLeft = (g) => REGION_UPGRADES - (g.upgrades || 0);
export const trainLevel = (g) => Math.min(3, Math.max(1, g?.trainLevel || 1)), trainBoost = (g) => TRAIN_BOOST[trainLevel(g) - 1];
const plusKey = (g) => Object.keys(g.floor).find((k) => g.floor[k] > 0);
/** The three tracks a region can be developed on, each with where it is, what the next step gives and what it costs. null next = finished. */
export function regionTracks(g) {
  const c = CROWDS.indexOf(g.crowd), pk = plusKey(g), tl = trainLevel(g);
  return [
    { id: 'crowd', name: 'Crowd', now: `${g.crowd}: +${c + 1} to every number at home`, next: c < 2 ? `${CROWDS[c + 1]}: +${c + 2} to every number at home` : null, cost: upgradeCost(g, 'crowd'), step: c + 1, of: 3 },
    { id: 'floor', name: 'Floor', now: `${WORD[pk]} counts ×${floorX(g.floor[pk]).toFixed(2)} at home, for both fives`, next: g.floor[pk] < FLOOR_MOST ? `${WORD[pk]} counts ×${floorX(g.floor[pk] + 1).toFixed(2)}` : null, cost: upgradeCost(g, 'floor'), step: g.floor[pk] - 3, of: 3 },
    { id: 'training', name: 'Training room', now: `${WORD[g.trains]}: +${Math.round(trainBoost(g) * 100)}% chance to gain, 3 times a season`, next: tl < 3 ? `+${Math.round(TRAIN_BOOST[tl] * 100)}% chance to gain` : null, cost: 1, step: tl, of: 3 },
  ];
}
/**
 * Develop a region over a summer. One change a summer. track: 'crowd' (louder), 'floor' (its plus number, +1), 'training' (a better
 * training room) or 'trains' with a new attribute (what the room grows; its level stays). The cost is paid in cap for as long as the
 * region is held, and all but 'trains' raise its price for good.
 */
export function developRegion(league, teamId, { track } = {}) {
  const team = league.teams.find((t) => t.id === teamId), g = team?.region; if (!g) throw new Error('No region to develop.');
  if (g.developed === league.season) throw new Error('One change to your region a summer.');
  const reroll = REROLLS.includes(track), t = regionTracks(g).find((x) => x.id === track), cost = reroll ? REROLL_COST : t?.cost;
  if (!reroll) { if (!t) throw new Error('Choose what to develop.'); if (!t.next) throw new Error(`${t.name} is already as far as it goes.`); if (upgradesLeft(g) < 1) throw new Error(`${g.name} has used its ${REGION_UPGRADES} upgrades.`); }
  if (spent(team) + cost > capOf(league)) throw new Error(`That needs ${cost} cap and you have ${Math.max(0, capOf(league) - spent(team))}.`);
  if (reroll) {   // a new attribute at random; the floor's plus and minus are never the same one
    const pk = plusKey(g), mk = Object.keys(g.floor).find((k) => g.floor[k] < 0), r = rng(league.seed * 71 + league.season * 13 + league.teams.indexOf(team) * 7 + REROLLS.indexOf(track) + 1);
    const open = ATTRS.filter((k) => (track === 'trains' ? k !== g.trains : k !== pk && k !== mk)), to = open[Math.floor(r() * open.length)];
    if (track === 'trains') g.trains = to; else { const from = track === 'plus' ? pk : mk, f = { ...g.floor }; f[to] = f[from]; delete f[from]; g.floor = f; }
    (team.dead ||= []).push({ name: `${g.name} reroll`, paid: cost, seasons: 1 });   // paid for the coming season only
  } else {
    if (track === 'crowd') g.crowd = CROWDS[CROWDS.indexOf(g.crowd) + 1];
    else if (track === 'floor') { g.floor = { ...g.floor }; g.floor[plusKey(g)]++; }   // its own copy: the twelve regions share one floor object until then
    else g.trainLevel = trainLevel(g) + 1;
    g.price += cost; g.upgrades = (g.upgrades || 0) + 1; g.paid = (g.paid ?? 0) + cost;
  }
  g.developed = league.season; league.log.push(`${team.name} ${reroll ? 'changed' : 'developed'} ${g.name}.`); return g;
}
/** A franchise the computer runs develops too: with 6 or more cap free it takes the next step on one of its region's tracks (three upgrades a region); with 5 more it sends its coach to a clinic. */
export function computerSummer(league, team) {
  const room = () => capOf(league) - spent(team), did = [];
  if (team.region && room() >= 6 && upgradesLeft(team.region) > 0) { const open = regionTracks(team.region).filter((x) => x.next), t = open[(team.id.charCodeAt(team.id.length - 1) + league.season) % Math.max(1, open.length)]; if (t) { try { developRegion(league, team.id, { track: t.id }); did.push(t.id); } catch {} } }
  if (team.coach?.cat && (team.coach.conf ?? 50) < 34 && room() >= 5) { try { coachClinic(league, team.id); did.push('clinic'); } catch {} }
  return did;
}

/** Longevity, three kinds: until what age an athlete still grows, and from what age they fall. */
export const LONGEVITY = { early: { grow: 24, fall: 28, word: 'Early' }, steady: { grow: 25, fall: 30, word: 'Steady' }, late: { grow: 28, fall: 33, word: 'Late' } };

/** The manager's four abilities, 0 to 10. Each gains 1 for every season managed. */
/** What keeping a card costs when its contract ends: its price tag, less the manager's Dealing in whole cap points. */
export const dealOff = (team) => Math.min(3, Math.ceil(abilities(team).dealing / 3));
export const resignTag = (team, c) => Math.max(1, (c.kind === 'athlete' ? price(c) : c.price) - dealOff(team));
export const abilities = (team) => (team.manager ||= { scouting: 2, dealing: 2, plan: 2, development: 2 });
export const looksLeft = (league, team) => 3 + Math.floor(abilities(team).scouting / 2) - (league.looks?.[team.id]?.length || 0);
export const planSees = (team) => { const n = abilities(team).plan; return n >= 8 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0; };
export const workSlots = (team) => { const n = abilities(team).development; return n >= 9 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0; };
/** Does this franchise know the athlete's true numbers and targets? Veterans: everyone does. Rookies: only after a look. */
export const knows = (league, team, a) => a.known !== false || !!league.looks?.[team.id]?.includes(a.id);
/** What everyone sees of a number that is not known yet: a range ten wide with the true number somewhere inside. */
export function rangeOf(a, k) { let h = 0; for (const c of a.id + k) h = (h * 31 + c.charCodeAt(0)) >>> 0; const lo = Math.max(40, a[k] - (h % 11)); return [lo, lo + 10]; }
/** Spend one private look on one athlete. */
export function look(league, teamId, athleteId) {
  const team = league.teams.find((t) => t.id === teamId);
  if (looksLeft(league, team) < 1) throw new Error('No looks left before this draft.');
  ((league.looks ||= {})[teamId] ||= []).push(athleteId); return true;
}

export const TRADE_DEADLINE = 15;   // no trades once the second stretch has been played, until the playoffs are over
/** Why the next games cannot be played yet, or null. Nobody plays with a short roster. */
export function cannotPlay(league) {
  useSport(league.sport);
  const short = league.teams.filter((t) => t.human || t.you).find((t) => t.athletes.length < roster());
  return short ? `${short.name} needs ${roster() - short.athletes.length} more athlete${roster() - short.athletes.length > 1 ? 's' : ''} before anyone plays.` : null;
}
/** Franchises the computer runs sign the best free agents they can afford until they are full. */
export function fillRosters(league) {
  useSport(league.sport);
  for (const t of league.teams) if (!(t.human || t.you)) for (let guard = 0; t.athletes.length < roster() && guard < roster(); guard++) {
    const free = league.board.filter((x) => x.kind === 'athlete'), fit = free.filter((x) => spent(t) + price(x) <= capOf(league)).sort((x, y) => overall(y) - overall(x))[0];
    const c = fit || free.sort((x, y) => overall(x) - overall(y))[0]; if (!c) break;   // nothing fits: the minimum contract
    c.paid = fit ? price(c) : 1; c.seasons = 1; c.rookie = false; league.board.splice(league.board.indexOf(c), 1); t.athletes.push(c);
  }
}
/** A manager is one of the Jive Life characters. The four abilities start from the character and gain 1 each season managed. */
// Where each character starts (Miles 2027-01-01: "robot was literally the same outline as Toaster, but robot was better at everything";
// a high number gave the same result as a low one). Set by hand: every character adds up to 14, has one or two clear strengths that
// already do more on day one, and is weak somewhere. Order: scouting, dealing, plan, development. Anyone not listed uses the formula.
export const MANAGER_START = { 'origin-owl': [6, 2, 5, 1], 'origin-fox': [4, 4, 5, 1], 'origin-otter': [4, 5, 3, 2], 'origin-cactus': [2, 6, 3, 3], 'origin-robot': [2, 1, 5, 6],
  'origin-toaster': [5, 2, 2, 5], 'origin-mushroom': [5, 2, 5, 2], 'origin-octopus': [2, 3, 6, 3], 'seasonal-santa': [2, 4, 2, 6], 'seasonal-elf': [4, 1, 4, 5] };
export function setManager(team, character) {
  const c = character.capabilities, p = character.personality, start = (x, y) => Math.max(1, Math.min(6, Math.round(((x + y) / 2 - 30) / 10)));
  team.character = { id: character.id, name: character.name, portrait: character.portrait };
  const set = MANAGER_START[character.id];
  team.manager = set ? { scouting: set[0], dealing: set[1], plan: set[2], development: set[3] } : { scouting: start(c.Discernment, p.Patience), dealing: start(c.Communication, p.Assertiveness), plan: start(c.Reasoning, p.Adaptability), development: start(c.Execution, p.Trust) };
  return team.manager;
}
/** Every athlete's season added up from the games played. */
export function seasonStats(league) {
  const by = {}, extra = useSport(league.sport)?.statKeys || [];   // a sport's own counts, added up beside the ones every sport has
  for (const g of league.games) [g.home, g.away].forEach((tid, side) => { for (const id of g.fives[side]) { const st = g.stat?.[id]; if (!st) continue; const a = (by[id] ||= { id, team: tid, g: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0, ...Object.fromEntries(extra.map((k) => [k, 0])) }); a.g++; a.team = tid; for (const k of ['pts', 'ast', 'reb', 'stl', 'blk', 'to', ...extra]) a[k] += st[k] || 0; } });
  return by;
}
/** What an athlete is worth a game, from results only: the number the awards rank by, shown all season on the stats tables. */
export const rateOf = (a) => (sportNow()?.rate ? sportNow().rate(a) : (a.pts + 1.5 * a.ast + 1.2 * a.reb + 2 * a.stl + 2 * a.blk - 2 * a.to) / a.g);
/** The season's awards, all from results: what real leagues give out. */
export function awards(league) {
  useSport(league.sport);
  const by = seasonStats(league), teams = Object.fromEntries(league.teams.map((t) => [t.id, t])), all = league.teams.flatMap((t) => t.athletes);
  const who = (id) => all.find((a) => a.id === id), list = Object.values(by).filter((a) => a.g >= 10 && who(a.id));
  const rate = rateOf, pg = (a, k) => a[k] / a.g;
  const value = (a) => rate(a) * (0.5 + teams[a.team].w / Math.max(1, teams[a.team].w + teams[a.team].l));
  const top = (f, pool = list) => [...pool].sort((x, y) => f(y) - f(x))[0], out = [];
  const add = (name, a, line) => { if (a) out.push({ name, id: a.id, who: who(a.id).name, team: teams[a.team].name, line }); };
  const S = sportNow()?.awards;   // another sport names its own leaders; the awards themselves are the same
  const mvp = top(value); add('Most Valuable', mvp, mvp && (S ? S.mvp(mvp, pg) : `${pg(mvp, 'pts').toFixed(1)} points, ${pg(mvp, 'ast').toFixed(1)} assists, ${pg(mvp, 'reb').toFixed(1)} rebounds a game`));
  for (const [k, name, word] of S?.leaders || [['pts', 'Scoring champion', 'points'], ['ast', 'Assists leader', 'assists'], ['reb', 'Rebounding leader', 'rebounds'], ['stl', 'Steals leader', 'steals'], ['blk', 'Blocks leader', 'blocks']]) { const a = top((x) => pg(x, k)); add(name, a, a && `${pg(a, k).toFixed(1)} ${word} a game`); }
  const [d1, d2, w1, w2] = S?.defender || ['stl', 'blk', 'steals', 'blocks'];
  const d = top((x) => (S?.defend ? S.defend.score(x, pg) : pg(x, d1) + pg(x, d2))); add('Defender of the Year', d, d && (S?.defend ? S.defend.line(d, pg) : `${pg(d, d1).toFixed(1)} ${w1} and ${pg(d, d2).toFixed(1)} ${w2} a game`));
  const rk = top(value, list.filter((a) => who(a.id).rookieSeason === league.season)); add('Rookie of the Year', rk, rk && (S ? S.rookie(rk, pg) : `${pg(rk, 'pts').toFixed(1)} points a game in a first season`));
  const was = league.lastRate || {}, imp = top((a) => rate(a) - was[a.id], list.filter((a) => was[a.id] != null)); if (imp && rate(imp) - was[imp.id] > 0) add('Most Improved', imp, 'the biggest jump from last season');
  const five = [...list].sort((x, y) => value(y) - value(x)).slice(0, S?.size ?? 5).map((a) => ({ id: a.id, who: who(a.id).name, team: teams[a.team].name }));
  const avgAll = all.reduce((x, a) => x + overall(a), 0) / Math.max(1, all.length), over = (t) => t.w - (11 + (t.athletes.reduce((x, a) => x + overall(a), 0) / Math.max(1, t.athletes.length) - avgAll) * 1.2);
  const boss = [...league.teams].sort((x, y) => over(y) - over(x))[0];
  return { list: out, allLeague: five, manager: boss ? { team: boss.name, line: `${boss.w}–${boss.l} with a roster expected to win ${Math.round(boss.w - over(boss))}` } : null, rate: Object.fromEntries(list.map((a) => [a.id, rate(a)])) };
}

/** Draft picks that can be traded: the next draft's first three rounds. A pick is named by its round and the franchise it began with. */
export const PICK_ROUNDS = 3;
export const pickId = (round, teamId) => `pick:${round}:${teamId}`;
export const pickOwner = (league, id) => league.picks?.[id] ?? id.split(':')[2];
export const picksOf = (league, team) => { const out = []; for (let r = 1; r <= PICK_ROUNDS; r++) for (const t of league.teams) if (pickOwner(league, pickId(r, t.id)) === team.id) out.push({ kind: 'pick', id: pickId(r, t.id), round: r, from: t.id, name: `Round ${r} pick${t.id === team.id ? '' : ' (from ' + t.name + ')'}` }); return out; };
/** Everything a franchise holds that can change hands. */
export const assetsOf = (league, team) => [...team.athletes, team.coach, team.region, ...team.rules, ...picksOf(league, team)].filter(Boolean);
/** What something is worth to a franchise the computer runs. */
export const tradeValue = (c) => c.kind === 'pick' ? [0, 8, 4, 2][c.round] : c.kind === 'coach' ? (c.cat ? c.price * 2 : (c.strength || c.boost || 1) * 3) : c.kind === 'region' ? c.price : c.kind === 'rule' ? 1
  : overall(c) + (c.potential - overall(c)) * 0.3 - Math.max(0, c.age - 29) * 2;
const setRules = (t) => { const ids = t.rules.map((c) => c.rule); t.home = [ids[0] ?? null, ids[1] ?? ids[0] ?? null]; t.away = ids[2] ?? ids[0] ?? null; };
/**
 * A trade between two franchises. Anything held can move: athletes, the head coach, the region, house rules,
 * the next draft's first three picks, and Shift points. Contracts travel with their cards. Cap room itself is never traded.
 * Afterwards both franchises must fit under the cap, hold five to eight athletes, exactly one region, at most one coach and three rules.
 * Returns why not, or null when it can go through.
 */
export function cannotTrade(league, aId, bId, giveA = [], giveB = [], shiftA = 0, shiftB = 0) {
  const A = league.teams.find((t) => t.id === aId), B = league.teams.find((t) => t.id === bId);
  if (!A || !B || A === B) return 'Pick two different franchises.';
  const hold = (T, ids) => ids.map((id) => assetsOf(league, T).find((x) => x.id === id));
  const fromA = hold(A, giveA), fromB = hold(B, giveB);
  if (fromA.includes(undefined) || fromB.includes(undefined)) return 'Something in the trade is not held by that team.';
  if (!fromA.length && !fromB.length) return 'Nothing is being traded.';
  if (league.phase === 'playoffs' || (league.phase === 'season' && league.round >= TRADE_DEADLINE)) return 'The trade deadline has passed. Trades open again after the playoffs.';
  if (shiftA > A.shift || shiftB > B.shift || shiftA < 0 || shiftB < 0) return 'Not enough Shift points.';
  const sum = (l) => l.reduce((x, c) => x + (c.paid ?? 0), 0), n = (l, k) => l.filter((c) => c.kind === k).length;
  for (const [T, out, inn] of [[A, fromA, fromB], [B, fromB, fromA]]) {
    const athletes = T.athletes.length - n(out, 'athlete') + n(inn, 'athlete');
    if (athletes > roster()) return `${T.name} would have ${athletes} athletes. A franchise holds at most ${{ 8: 'eight', 9: 'nine', 10: 'ten', 12: 'twelve' }[roster()] || roster()}.`;
    if (athletes < roster()) {   // a short roster must be fillable: enough free agents it could still afford
      const room = capOf(league) - (spent(T) - sum(out) + sum(inn)), cheapest = league.board.filter((c) => c.kind === 'athlete').map((c) => price(c)).sort((x, y) => x - y).slice(0, roster() - athletes);
      if (cheapest.length < roster() - athletes || cheapest.reduce((x, y) => x + y, 0) > room) return `${T.name} would be short and could not afford free agents to fill the roster.`;
    }
    if ((T.region ? 1 : 0) - n(out, 'region') + n(inn, 'region') !== 1) return `${T.name} must end with one region. Trade a region for a region.`;
    if ((T.coach ? 1 : 0) - n(out, 'coach') + n(inn, 'coach') > 1) return `${T.name} would have two head coaches.`;
    if (T.rules.length - n(out, 'rule') + n(inn, 'rule') > RULE_CARDS) return `${T.name} would hold more than three house rules.`;
    if (spent(T) - sum(out) + sum(inn) > capOf(league)) return `${T.name} would be over the cap.`;
  }
  return null;
}
/**
 * The trading board: what a franchise says it is open to trading. A person lists anything they hold (league.block[teamId]).
 * A franchise the computer runs lists the two best-paid athletes outside its best five, and its head coach when the coach is the weakest kind.
 */
export function blockOf(league, team) {
  const held = assetsOf(league, team);
  if (team.human || team.you) return (league.block?.[team.id] || []).filter((id) => held.some((c) => c.id === id));
  if (team.athletes.length < 7 || !team.region) return [];
  const five = new Set(pickFive(team.athletes, { floor: team.region.floor }).map((a) => a.id));
  const out = team.athletes.filter((a) => !five.has(a.id)).sort((a, b) => (b.paid ?? 0) - (a.paid ?? 0) || a.id.localeCompare(b.id)).slice(0, 2).map((a) => a.id);
  if (team.coach && (team.coach.cat ? confOf(team.coach) === 0 : (team.coach.strength || 1) === 1)) out.push(team.coach.id);
  return out;
}
/** Would a franchise the computer runs say yes? It wants at least as much as it gives; a Shift point counts as one. */
export function accepts(league, teamId, gets = [], gives = [], shiftGets = 0, shiftGives = 0) {
  const all = league.teams.flatMap((t) => assetsOf(league, t)), val = (ids) => ids.reduce((x, id) => x + tradeValue(all.find((c) => c.id === id)), 0);
  const team = league.teams.find((t) => t.id === teamId), open = new Set(team ? blockOf(league, team) : []);   // what it listed on the trading board goes for a little less
  return val(gets) + shiftGets >= gives.reduce((x, id) => x + tradeValue(all.find((c) => c.id === id)) * (open.has(id) ? 0.85 : 1), 0) + shiftGives;
}
/** How one-sided a trade is, as the share of everything in it that goes one way. 50 is even; 75 and up is flagged for the league. */
export function lopsided(league, giveA = [], giveB = [], shiftA = 0, shiftB = 0) {
  const all = league.teams.flatMap((t) => assetsOf(league, t)), val = (ids) => ids.reduce((x, id) => x + Math.max(0, tradeValue(all.find((c) => c.id === id))), 0);
  const a = val(giveA) + shiftA, b = val(giveB) + shiftB; return a + b ? Math.round((Math.max(a, b) / (a + b)) * 100) : 50;
}
export function trade(league, aId, bId, giveA = [], giveB = [], shiftA = 0, shiftB = 0) {
  const why = cannotTrade(league, aId, bId, giveA, giveB, shiftA, shiftB); if (why) throw new Error(why);
  const A = league.teams.find((t) => t.id === aId), B = league.teams.find((t) => t.id === bId);
  const move = (from, to, ids) => { for (const id of ids) { const c = assetsOf(league, from).find((x) => x.id === id);
    if (c.kind === 'pick') { (league.picks ||= {})[c.id] = to.id; continue; }
    if (c.kind === 'athlete') { from.athletes.splice(from.athletes.indexOf(c), 1); to.athletes.push(c); } else if (c.kind === 'rule') { from.rules.splice(from.rules.indexOf(c), 1); to.rules.push(c); }
    else { from[c.kind] = null; to.__in = [...(to.__in || []), c]; } } };
  move(A, B, giveA); move(B, A, giveB);
  for (const T of [A, B]) { for (const c of T.__in || []) T[c.kind] = c; delete T.__in; setRules(T); }
  A.shift += shiftB - shiftA; B.shift += shiftA - shiftB;
  league.log.push(`${A.name} and ${B.name} made a trade.`); return true;
}

/** Where an athlete is in their career: growing, in their prime, or slowing. */
export const stageOf = (a) => { const life = LONGEVITY[a.longevity] || LONGEVITY.steady; return a.age < life.grow ? 'growing' : a.age >= life.fall ? 'slowing' : 'prime'; };
const STAT_OF = { scoring: 'pts', playmaking: 'ast', rebounding: 'reb', defense: 'stl', athleticism: 'blk', iq: 'to' };
const STAT_WORD = { pts: 'points', ast: 'assists', reb: 'rebounds', stl: 'steals', blk: 'blocks', to: 'lost balls' };
/**
 * Growth during the season, from success and by chance. Call it after a stretch with the rounds just played.
 * Each attribute has the stat it produces. An athlete is set against everyone else who played: how good their stat was,
 * against how good their number says it should be. Doing better than the number raises the CHANCE of gaining a point in it;
 * doing worse, for an athlete past their prime, raises the chance of losing one. Young athletes gain more easily. Nobody goes
 * above what they can reach, and nobody moves more than two points up in a stretch. `focus` is { teamId: [{ id, attr }] }:
 * that athlete's success in that attribute counts double. Returns every change with its reason.
 */
const GAINS_A_STRETCH = 3, CATCH_MOST = 4, CATCH_PER = 3;
/**
 * After every game (Miles 2026-12-30: "can each game count and changes happen as they need to?"). The same rules as a stretch,
 * read over the last GROW_WINDOW games, with each chance cut to one game's share, so a season moves athletes about as far as
 * three stretches did. keep adds to the changes already listed (several games played at once).
 */
export const GROW_WINDOW = 7;
export function growAfterGame(league, focus = {}, { keep = false } = {}) {
  useSport(league.sport);
  const to = league.round, from = Math.max(0, to - GROW_WINDOW), was = keep ? league.growth?.changes || [] : [];
  // nobody rockets: at most GAINS_A_STRETCH + 1 gains in any GROW_WINDOW games, the same ceiling a stretch had
  const log = (league.grew ||= {}); for (const id of Object.keys(log)) { log[id] = log[id].filter((r) => r > to - GROW_WINDOW && r <= to); if (!log[id].length) delete log[id]; }
  const changes = growAfterStretch(league, from, to, focus, { share: 1.2 / GROW_WINDOW /* 1.2: measured 2026-12-30 over 12 seasons so a season moves athletes as far as three stretches did (0.79 against 0.82 Overall on average) */, ok: (id) => (log[id]?.length || 0) <= GAINS_A_STRETCH, mark: (id) => (log[id] ||= []).push(to) });
  league.growth = { round: to, changes: [...was, ...changes] }; return changes;
}
export function growAfterStretch(league, fromRound, toRound, focus = {}, { share = 1, ok = () => true, mark = () => {} } = {}) {
  const r = rng(league.seed * 131 + league.season * 17 + toRound), games = league.games.filter((g) => g.round >= fromRound && g.round < toRound), line = {};
  for (const g of games) g.fives.forEach((five) => { for (const id of five) { const st = g.stat?.[id]; if (!st) continue; const x = (line[id] ||= { g: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 }); x.g++; for (const k of Object.keys(STAT_WORD)) x[k] += st[k]; } });
  const need = Math.max(2, Math.floor((toRound - fromRound) / 2)), played = [];
  for (const t of league.teams) for (const a of t.athletes) if (line[a.id]?.g >= need) played.push({ a, t, s: line[a.id] });
  const changes = []; if (played.length < 10) return changes;
  const z = (list) => { const m = list.reduce((x, v) => x + v, 0) / list.length, sd = Math.sqrt(list.reduce((x, v) => x + (v - m) ** 2, 0) / list.length) || 1; return (v) => (v - m) / sd; };
  for (const attr of ATTRS) {
    const st = STAT_OF[attr], per = (p) => (st === 'to' ? -1 : 1) * p.s[st] / p.s.g, zs = z(played.map(per)), za = z(played.map((p) => p.a[attr]));
    for (const p of played) {
      const stage = stageOf(p.a), foc = (focus[p.t.id] || []).some((f) => f.id === p.a.id && f.attr === attr), room = p.a.potential - overall(p.a);
      let diff = zs(per(p)) - za(p.a[attr]); if (foc && diff > 0) diff *= 2;
      const up = Math.max(0, Math.min(0.75, { growing: 0.3, prime: 0.1, slowing: 0.02 }[stage] + 0.2 * diff + (p.t.region?.trains === attr ? trainBoost(p.t.region) : 0) + (foc ? 0.08 : 0) + (stage === 'growing' ? Math.min(0.2, Math.max(0, room - 6) * 0.015) : 0)));   // far below what they can reach: they close the gap faster
      const down = stage === 'slowing' ? Math.max(0, Math.min(0.6, 0.22 - 0.15 * diff)) : stage === 'prime' && diff < -0.7 ? 0.1 : 0;
      const roll = r(), gained = (p.up || 0);
      const said = `${(p.s[st] / p.s.g).toFixed(1)} ${STAT_WORD[st]} a game`;
      // How far one change goes: a strong showing moves more. Growing athletes jump furthest; an athlete slowing with age can drop fast.
      const size = (most) => Math.max(1, Math.min(most, 1 + Math.floor(r() * most * 0.75 + Math.max(0, Math.abs(diff) - 0.5))));
      if (roll < up * share && gained < GAINS_A_STRETCH && ok(p.a.id) && overall(p.a) < p.a.potential && p.a[attr] < 99) { mark(p.a.id); const was = p.a[attr]; p.a[attr] = Math.min(99, was + size(stage === 'growing' ? 4 : 2)); while (overall(p.a) > p.a.potential && p.a[attr] > was + 1) p.a[attr]--;   // never past what they can reach
        p.up = gained + 1; changes.push({ team: p.t.id, id: p.a.id, name: p.a.name, attr, from: was, to: p.a[attr], why: `${said}${diff > 0.4 && p.s[st] > 0 && st !== 'to' ? ', better than their number' : diff > 0.4 && st === 'to' ? ', careful with the ball' : stage === 'growing' ? ' · still growing' : ''}${foc ? ' · your Focus' : ''}` }); }
      else if (roll > 1 - down * share && p.a[attr] > 40) { const was = p.a[attr]; p.a[attr] = Math.max(40, was - size(stage === 'slowing' ? 3 : 1)); changes.push({ team: p.t.id, id: p.a.id, name: p.a.name, attr, from: was, to: p.a[attr], why: `${said}${stage === 'slowing' ? ' · slowing with age' : ', well short of their number'}` }); }
    }
  }
  // The bench grows too, in practice (Miles 2026-12-30: no energy system; the bench is "for developmental purposes"). A young athlete
  // who hardly played still gains, more slowly than one who plays: one or two points, at most twice a stretch.
  const did = new Set(played.map((p) => p.a.id));
  for (const t of league.teams) for (const a of t.athletes) { if (did.has(a.id) || stageOf(a) !== 'growing') continue; let got = 0;
    for (const attr of ATTRS) { const room = a.potential - overall(a); if (room <= 0 || got >= 2 || a[attr] >= 99) break;
      const foc = (focus[t.id] || []).some((f) => f.id === a.id && f.attr === attr);
      if (r() < share * (0.1 + Math.min(0.2, Math.max(0, room - 6) * 0.015) + (t.region?.trains === attr ? trainBoost(t.region) : 0) + (foc ? 0.1 : 0)) && ok(a.id)) { mark(a.id); const was = a[attr]; a[attr] = Math.min(99, was + 1 + (r() < 0.4 ? 1 : 0)); while (overall(a) > a.potential && a[attr] > was + 1) a[attr]--; got++; changes.push({ team: t.id, id: a.id, name: a.name, attr, from: was, to: a[attr], why: `in practice${foc ? ' · your Focus' : ''}` }); } } }
  // An athlete still far below what they can reach closes the gap every stretch, playing or not: 2 to 4 points in what they do best.
  // This is what lets a rare star who starts at 68 become a 95 by their late twenties (measured 2026-12-30).
  for (const t of league.teams) for (const a of t.athletes) { const room = a.potential - overall(a); if (stageOf(a) !== 'growing' || room < 8) continue; if (share < 1 && (r() >= share || !ok(a.id))) continue; mark(a.id);
    const foc = (focus[t.id] || []).find((f) => f.id === a.id && ATTRS.includes(f.attr)), attr = foc && a[foc.attr] < 96 ? foc.attr : [...ATTRS].filter((k) => a[k] < 96).sort((x, y) => a[y] - a[x])[0]; if (!attr) continue;
    const was = a[attr]; a[attr] = Math.min(99, was + Math.min(CATCH_MOST, Math.floor(room / CATCH_PER))); changes.push({ team: t.id, id: a.id, name: a.name, attr, from: was, to: a[attr], why: `growing into what they can be${foc && attr === foc.attr ? ' · your Focus' : ''}` }); }
  league.growth = { round: toRound, changes }; return changes;
}

/** One athlete's change over a summer, with the reason in plain words. */
export function develop(r, a, trains) {
  const before = overall(a), notes = [];
  const life = LONGEVITY[a.longevity] || LONGEVITY.steady;
  if (a.age >= life.fall) { a.athleticism = Math.max(40, a.athleticism - 1); notes.push('a year older, a step slower'); }   // growth itself happens after each stretch, from results
  a.age++; a.shifted = 0; a.known = true;
  return { id: a.id, name: a.name, from: before, to: overall(a), why: notes[0] || (a.age <= life.grow ? 'a year older, still growing' : 'a year older') };
}

/**
 * The summer after the playoffs: everyone ages and changes, contracts run down, the oldest retire, a rookie class arrives,
 * and the draft order is set by the lottery. keep(team, card) says whether a franchise re-signs an expiring card (at its price tag).
 * drop(team, rule) says a manager let a house rule go; house rules never expire by themselves.
 */
export function endSeason(league, result, { keep, drop, work = [], rookies = null, taken = null } = {}) {
  const game = useSport(league.sport);
  const r = rng(league.seed * 97 + league.season), changes = [];
  for (const t of league.teams) {
    for (const a of t.athletes) changes.push({ team: t.id, ...develop(r, a, t.region?.trains) });
    if (t.coach) { const at = result.out.indexOf(t), left = result.out.length - 1 - at; coachSeason(league, t, at, left); }   // confidence follows the record and the playoff run
    for (const w of (Array.isArray(work) ? (t.you ? work : []) : work[t.id] || []).slice(0, workSlots(t))) { const a = t.athletes.find((x) => x.id === w.id); if (a && ATTRS.includes(w.attr)) { const was = a[w.attr]; for (let n = 0; n < 2; n++) if (a[w.attr] < 99 && overall(a) < a.potential) a[w.attr]++;   // summer work: up to 2 points where you chose, never past what they can reach
      const c = changes.find((x) => x.id === a.id); if (c) { c.to = overall(a); c.why = a[w.attr] > was ? `summer work: ${WORD[w.attr]} ${was} → ${a[w.attr]}` : 'summer work: already at what they can reach'; } } }
    t.dead = (t.dead || []).filter((d) => --d.seasons > 0);
    const cards = [...t.athletes, ...t.rules, t.region, t.coach].filter(Boolean);
    for (const c of cards) {
      // A house rule stays with its franchise: no contract runs down and nothing is paid again (Miles 2026-12-29: not redrafted
      // every year). It leaves only when its manager lets it go in the summer (drop); then it joins the board and the next draft
      // fills the open place.
      if (c.kind === 'rule') { if (!(drop && drop(t, c))) continue; t.rules.splice(t.rules.indexOf(c), 1); const ids = t.rules.map((x) => x.rule); t.home = [ids[0], ids[1] ?? ids[0]]; t.away = ids[2] ?? ids[0]; delete c.paid; c.unsigned = 0; league.board.push(c); league.log.push(`${t.name} let ${c.name} go.`); continue; }
      c.seasons--;
      if (c.seasons > 0 && !(c.kind === 'athlete' && c.age >= retireAt())) continue;
      const retiring = c.kind === 'athlete' && c.age >= retireAt();
      const tag = resignTag(t, c);
      const stay = !retiring && (keep ? keep(t, c, tag) : (c.kind !== 'athlete' || overall(c) >= 66) && spent(t) - c.paid + tag <= capOf(league));
      if (stay) { c.paid = tag; c.seasons = 2; continue; }
      if (c.kind === 'athlete') t.athletes.splice(t.athletes.indexOf(c), 1); else if (c.kind === 'region') t.region = null; else if (c.kind === 'coach') t.coach = null; else t.rules.splice(t.rules.indexOf(c), 1);
      delete c.paid; if (!retiring) { c.unsigned = 0; if (c.kind === 'coach' && c.cat) { c.conf = 50; c.with = null; c.strength = 2; } league.board.push(c); }
      league.log.push(retiring ? `${c.name} retired.` : `${t.name} let ${c.name} go.`);
    }
  }
  for (const t of league.teams) { const m = abilities(t); for (const k of Object.keys(m)) m[k] = Math.min(10, m[k] + 1); }
  league.looks = {};
  league.board = league.board.filter((c) => c.kind !== 'athlete' || ((c.known === false ? (c.age++, 0) : develop(r, c)), (c.unsigned = (c.unsigned ?? 0) + 1) < WAIVER_YEARS && c.age < retireAt()));   // three seasons unsigned, or 34, and they retire
  for (const t of league.teams) if (!(t.human || t.you)) computerSummer(league, t);
  // A coach nobody signs for three seasons retires and a new one arrives: always six to choose from. A coach with a franchise never retires.
  league.board = league.board.filter((c) => { if (c.kind !== 'coach') return true; c.unsigned = (c.unsigned ?? 0) + 1; if (c.unsigned < COACH_WAIVER_YEARS) return true; league.log.push(`${c.name} retired from coaching.`); return false; });
  { const have = league.board.filter((c) => c.kind === 'coach').length, r3 = rng(league.seed * 53 + league.season), taken = new Set([...league.teams.map((t) => t.coach), ...league.board].filter((c) => c?.kind === 'coach').map((c) => c.name));
    for (let k = have; k < COACHES_SPARE; k++) { const i = 100 + league.season * 10 + k, name = COACH.find((n, j) => j >= (i * 7) % COACH.length && !taken.has(n)) ?? COACH.find((n) => !taken.has(n)); if (name) taken.add(name); const c = newCoach(r3, i, name); c.unsigned = 0; league.board.push(c); } }
  // One rookie class for a league that plays several sports (Miles 2027-01-01): rookies is the class another of its sports already
  // met this year, so the same people arrive here, with this sport's own numbers. taken is first names in use in its other sports.
  const used = firstNames(league); for (const n of taken || []) used.add(n);
  const here = new Set([...league.teams.flatMap((t) => t.athletes), ...league.board].map((c) => c.pid).filter(Boolean)), made = [];
  for (let i = 0; i < ROOKIES_A_SEASON; i++) { const a = newAthlete(r, 'a' + league.next++, { rookie: true, used }); a.face = nextFace(league, r);
    const p = rookies?.[i]; if (p && !here.has(p.pid)) samePerson(a, p, game); league.board.push(a); made.push(a.id); }
  league.rookieClass = made;
  const aw = awards(league); league.lastRate = aw.rate;
  (league.book ||= []).push({ season: league.season, champion: result.champion.name, awards: aw.list, allLeague: aw.allLeague, manager: aw.manager, table: standings(league).map((t) => ({ name: t.name, region: t.region?.name, w: t.w, l: t.l, you: !!t.you })) });
  const order = lottery(result.out, league.seed + league.season).map((t) => t.id);
  for (const t of league.teams) { t.w = t.l = t.pf = t.pa = 0; }
  league.taken = [];
  Object.assign(league, { season: league.season + 1, round: 0, games: [], draft: { order, pick: 0, snake: false }, phase: 'draft', champion: result.champion.id });
  if (!onClock(league)) (league.phase = 'season', league.picks = {});
  return changes;
}
export { standings, playoffs };
