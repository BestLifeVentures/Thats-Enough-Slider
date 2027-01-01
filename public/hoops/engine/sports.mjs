// Draft Sports: the sports a league can play, each defined once, here. Rules that are the same in every sport stay in the
// shared engine; a sport's own game lives in its own file. Only a sport marked live can be started.
// Agreed with Miles 2026-12-31 (BLV specs/OPEN_LIST.md, Draft Hoops).

const sport = (id, name, o) => Object.freeze({ id, name, live: false, ...o });

/** Hoops' six numbers, in card order. A region or coach lifts one of these; `places` says which of a sport's numbers sits there. */
export const PLACES = ['scoring', 'playmaking', 'defense', 'rebounding', 'athleticism', 'iq'];

export const SPORTS = Object.freeze({
  hoops: sport('hoops', 'Hoops', {
    live: true, play: 5, squad: 8, turn: 'possession', line: 'Possession by possession',
    numbers: ['scoring', 'playmaking', 'defense', 'rebounding', 'athleticism', 'iq'],
    words: { scoring: 'Scoring', playmaking: 'Playmaking', defense: 'Defense', rebounding: 'Rebounding', athleticism: 'Athleticism', iq: 'IQ' },
    places: { scoring: 'scoring', playmaking: 'playmaking', defense: 'defense', rebounding: 'rebounding', athleticism: 'athleticism', iq: 'iq' },
    plans: ['Inside', 'Balanced', 'Outside'], stats: ['Points', 'Assists', 'Rebounds', 'Steals', 'Blocks'], retireAt: 34, shiftEvery: 5,
  }),
  football: sport('football', 'Football', {
    live: true, play: 7, squad: 10, turn: 'drive', line: 'Drive by drive',
    numbers: ['skill', 'speed', 'tackling', 'strength', 'iq'],
    words: { skill: 'Skill', speed: 'Speed', tackling: 'Tackling', strength: 'Strength', iq: 'IQ' },
    places: { scoring: 'skill', playmaking: 'speed', defense: 'tackling', rebounding: 'strength', iq: 'iq' },
    plans: ['Run', 'Balanced', 'Pass'], stats: ['Yards', 'Touchdowns', 'Catches', 'Tackles', 'Takeaways'], retireAt: 33, shiftEvery: 7,
  }),
  diamond: sport('diamond', 'Diamond', {
    live: true, play: 9, squad: 12, turn: 'batter', line: 'Innings, outs and home runs',
    numbers: ['power', 'contact', 'fielding', 'throwing', 'iq'],
    words: { power: 'Power', contact: 'Contact', fielding: 'Fielding', throwing: 'Throwing', iq: 'IQ' },
    places: { scoring: 'power', playmaking: 'contact', defense: 'fielding', rebounding: 'throwing', iq: 'iq' },
    plans: ['Swing big', 'Balanced', 'Put it in play'], stats: ['Hits', 'Home runs', 'Runs', 'Runs batted in', 'Strikeouts', 'Errors'], retireAt: 38, shiftEvery: 2,
  }),
  soccer: sport('soccer', 'Soccer', {
    live: true, play: 7, squad: 10, turn: 'attack', line: 'Attack by attack',
    numbers: ['shooting', 'passing', 'defending', 'speed', 'iq'],
    words: { shooting: 'Shooting', passing: 'Passing', defending: 'Defending', speed: 'Speed', iq: 'IQ' },
    places: { scoring: 'shooting', playmaking: 'passing', defense: 'defending', rebounding: 'speed', iq: 'iq' },
    plans: ['Attack', 'Balanced', 'Defend'], stats: ['Goals', 'Assists', 'Shots', 'Tackles'], retireAt: 35, shiftEvery: 1,
  }),
  volleyball: sport('volleyball', 'Volleyball', {
    live: true, play: 6, squad: 9, turn: 'rally', line: 'Every rally is a point',
    numbers: ['hitting', 'passing', 'blocking', 'digging', 'iq'],
    words: { hitting: 'Hitting', passing: 'Passing', blocking: 'Blocking', digging: 'Digging', iq: 'IQ' },
    places: { scoring: 'hitting', playmaking: 'passing', defense: 'blocking', rebounding: 'digging', iq: 'iq' },
    plans: ['Power', 'Balanced', 'Scrappy'], stats: ['Kills', 'Assists', 'Blocks', 'Digs', 'Aces'], retireAt: 35, shiftEvery: 0,
  }),
});

/** The order sports are shown and built in. */
export const SPORT_ORDER = ['hoops', 'football', 'diamond', 'soccer', 'volleyball'];
export const sportOf = (id) => SPORTS[id] || SPORTS.hoops;
/** The sport a saved league plays. A league from before sports had names is a hoops league. */
export const leagueSport = (league) => sportOf(league?.sport);
export const liveSports = () => SPORT_ORDER.filter((id) => SPORTS[id].live);

/** A price in a sport: the hoops price for that Overall, scaled so a full squad takes the same share of the cap. */
export const priceScale = (id) => SPORTS.hoops.squad / sportOf(id).squad;

/**
 * What a region or coach that lifts one of hoops' six numbers lifts in another sport: the number in the same place.
 * Athleticism has no place in the four new sports, so there it lifts every number a little: the same total, spread out.
 */
export function liftIn(id, place, amount = 1) {
  const s = sportOf(id), to = s.places[place];
  if (to) return { [to]: amount };
  return Object.fromEntries(s.numbers.map((k) => [k, amount / s.numbers.length]));
}
/**
 * The numbers an athlete keeps from one sport to another: IQ everywhere, Speed between football and soccer. Passing is a
 * word soccer and volleyball share, but a kick and a bump are not the same thing, so it does not carry.
 */
export const CARRY = ['iq', 'speed'];
export const carries = (a, b) => CARRY.filter((k) => sportOf(a).numbers.includes(k) && sportOf(b).numbers.includes(k));
