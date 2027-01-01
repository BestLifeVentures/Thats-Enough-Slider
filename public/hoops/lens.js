// Draft Party: the words of each sport, shared by the phone screens and the league screen for a TV. Every screen is written
// once, for hoops; a league of another sport looks through its lens. No rules live here.
import { SPORTS } from './engine/sports.mjs';

// One lens per sport. `text` is made from the sport's counts and words; `extra` adds what is its own.
export const NUM = { 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 12: 'twelve' }, cap1 = (w) => w[0].toUpperCase() + w.slice(1), ZW = '\u200b';
// A word that must not be changed again by a later rule is written with an unseen break inside it.
const keepWord = (w) => w.slice(0, 2) + ZW + w.slice(2);
function mkLens({ id, words, nick, cols, ground = 'field', unit, start, how, kick, small, forDefense = [], why, moments, names, extra = [], systems = {}, abbr = {}, word = null }) {
  const sp = SPORTS[id], n = NUM[sp.play], q = NUM[sp.squad], list = sp.numbers.map((k) => sp.words[k]), said = list.slice(0, -1).join(', ') + ' and ' + list.at(-1);
  const places = Object.keys(sp.places), [Pts, Ast, Reb, Stl, Blk, TO] = cols;
  return { words, nick, places, how, kick, small, forDefense, why, moments, names, systems, abbr, word,
    exact: { Pts, Ast, Reb, Stl, Blk, TO, PTS: Pts.toUpperCase(), AST: Ast.toUpperCase(), REB: Reb.toUpperCase(), STL: Stl.toUpperCase(), BLK: Blk.toUpperCase(), 'Tip-off': start },
    text: [[/\bScoring, Playmaking, Defense, Rebounding, Athleticism and IQ\b/g, said], [/\bSix things\b/g, 'Five things'], [/\bSix numbers\b/g, 'Five numbers'], [/\bsix numbers\b/g, keepWord('five') + ' numbers'], [/\ball six\b/g, 'all ' + keepWord('five')], [/\bthe five numbers\b/g, 'the ' + keepWord('five') + ' numbers'], [/\bMove the five numbers\b/g, 'Move the ' + keepWord('five') + ' numbers'],
      [/\bfive to eight\b/g, `${n} to ${q}`], [/\bfives\b/g, n + 's'], [/\bfive\b/g, n], [/\bFive\b/g, cap1(n)], [/\bthe 5 who\b/g, `the ${sp.play} who`], [/\btheir 8\b/g, `their ${sp.squad}`], [/\b8 athletes\b/g, `${sp.squad} athletes`], [/\beight\b/g, q],
      [/\bMade-up basketball\b/g, 'Made-up ' + sp.name.toLowerCase()], [/\bbasketball\b/g, sp.name.toLowerCase()], ...(ground === 'court' ? [] : [[/\bcourt\b/g, ground], [/\bon the floor\b/g, 'on the ' + ground]]),
      [/\bpossessions\b/g, unit + 's'], [/\bpossession\b/g, unit], [/\bPossession\b/g, cap1(unit)], [/\bTip-off\b/g, start], [/\bfor every 5 points\b/g, names.shift], [/\bWin by 5 or more\b/g, names.win],
      [/\bpoints a game\b/g, names.pts + ' a game'], [/\bassists\b/g, names.ast], [/\brebounds\b/g, names.reb], [/\bsteals\b/g, names.stl], [/\bblocks\b/g, names.blk], [/\blost balls\b/g, names.to], ...extra] };
}
export const LENS = {
  football: mkLens({ id: 'football', word: (p) => (p.ev === 'takeaway' && p.air != null ? (p.air ? 'Interception' : 'Fumble') : p.ev === 'picksix' && p.air === false ? 'Scoop and score' : null),   // said only when the game knows how the ball was lost
    abbr: { scoring: 'SKL', playmaking: 'SPD', defense: 'TKL', rebounding: 'STR', iq: 'IQ', athleticism: 'ALL' }, systems: { careful: 'Film room', press: 'Blitz', motion: 'Spread', shot: 'Playmakers', glass: 'Trenches', wall: 'Conditioning', tempo: 'No huddle', closer: 'Two-minute drill' }, unit: 'drive', start: 'Kickoff', cols: ['Yds', 'TD', 'Rec', 'Tka', 'Tkl', 'Lost'],
    words: { scoring: 'Skill', playmaking: 'Speed', defense: 'Tackling', rebounding: 'Strength', athleticism: 'Every number', iq: 'IQ' },
    nick: { scoring: 'The Playmaker', playmaking: 'The Burner', defense: 'The Hammer', rebounding: 'The Bull', athleticism: 'The Rocket', iq: 'The Professor' },
    names: { pts: 'yards', ast: 'touchdowns', reb: 'catches', stl: 'takeaways', blk: 'tackles', to: 'giveaways', shift: 'for every 7 points', win: 'Win by 7 or more' },
    extra: [[/\bshoots\b/g, 'throws'], [/\bshot better\b/g, 'moved the ball better']],
    how: 'Each team has the ball ten times. A drive ends in a touchdown (7), a field goal (3), a punt or a takeaway. On the ground it is your Strength and Speed against their Strength and Tackling. In the air it is your Skill and Speed against their Tackling and Speed. IQ keeps the ball safe. Level at the end, both sides get one more drive.',
    kick: { td: 'Touchdown', fg: 'Field goal', punt: 'Punt', takeaway: 'Turnover', picksix: 'Pick six' },
    small: (p) => (p.ev === 'punt' ? `tackled ${p.other}` : p.ev === 'takeaway' || p.ev === 'picksix' ? `from ${p.other}` : p.ev === 'fg' ? 'three points' : p.ev === 'td' && p.air != null ? (p.air ? 'on a catch' : 'on the ground') : ''),
    forDefense: ['punt', 'takeaway', 'picksix'],
    why: (who, won, A, B) => { const e = [['stl', 1, `${who} took the ball away: ${A.stl} takeaways to ${B.stl}.`], ['pts', 60, `${who} moved the ball: ${A.pts} yards to ${B.pts}.`], ['blk', 8, `${who} hit harder: ${A.blk} tackles to ${B.blk}.`]].map(([k, per, line]) => [(A[k] - B[k]) / per, line]).sort((x, y) => y[0] - x[0])[0];
      return e[0] >= 0.5 ? e[1] : won ? 'You finished your drives. The rest was even.' : 'They finished their drives. The rest was even.'; } }),
  soccer: mkLens({ id: 'soccer', abbr: { scoring: 'SHT', playmaking: 'PAS', defense: 'DEF', rebounding: 'SPD', iq: 'IQ', athleticism: 'ALL' }, systems: { careful: 'Possession', press: 'High press', motion: 'Pass and move', shot: 'Finishing', glass: 'Counterattack', wall: 'Fitness', tempo: 'All-out', closer: 'Late winners' }, unit: 'attack', start: 'Kickoff', cols: ['G', 'A', 'Sh', 'Tkl', 'Ch', 'Lost'],
    words: { scoring: 'Shooting', playmaking: 'Passing', defense: 'Defending', rebounding: 'Speed', athleticism: 'Every number', iq: 'IQ' },
    nick: { scoring: 'The Finisher', playmaking: 'The Maestro', defense: 'The Wall', rebounding: 'The Burner', athleticism: 'The Rocket', iq: 'The Professor' },
    names: { pts: 'goals', ast: 'assists', reb: 'shots', stl: 'tackles', blk: 'chances made', to: 'balls lost', shift: 'for every goal', win: 'Win by a goal or more' },
    extra: [[/\bshot better\b/g, 'took your chances']],
    how: 'Each side attacks about twelve times. An attack gets through on Passing and Speed against their Defending and Speed. If it does, the shot is Shooting against their Defending. About one attack in six is a goal. Level at the end, it goes to a shootout, five kicks each.',
    kick: { goal: 'Goal', shot: 'Shot', stop: 'Won the ball', shootout: 'Shootout' },
    small: (p) => (p.ev === 'goal' ? (p.other ? `from ${p.other}` : '') : p.ev === 'shot' ? 'no goal' : p.ev === 'stop' ? `from ${p.other}` : p.ev === 'shootout' ? `${p.so[0]}–${p.so[1]} on kicks` : ''),
    forDefense: ['stop'],
    why: (who, won, A, B) => { const e = [['reb', 3, `${who} made more chances: ${A.reb} shots to ${B.reb}.`], ['stl', 3, `${who} won the ball: ${A.stl} tackles to ${B.stl}.`]].map(([k, per, line]) => [(A[k] - B[k]) / per, line]).sort((x, y) => y[0] - x[0])[0];
      return e[0] >= 0.6 ? e[1] : won ? 'You took your chances. The rest was even.' : 'They took their chances. The rest was even.'; } }),
  diamond: mkLens({ id: 'diamond', abbr: { scoring: 'PWR', playmaking: 'CON', defense: 'FLD', rebounding: 'THR', iq: 'IQ', athleticism: 'ALL' }, systems: { careful: 'Patient bats', press: 'Gold glove', motion: 'Small ball', shot: 'Long ball', glass: 'Bullpen', wall: 'Fundamentals', tempo: 'Hustle', closer: 'Clutch' }, unit: 'half inning', start: 'Play ball', cols: ['H', 'HR', 'R', 'RBI', 'K', 'E'],
    words: { scoring: 'Power', playmaking: 'Contact', defense: 'Fielding', rebounding: 'Throwing', athleticism: 'Every number', iq: 'IQ' },
    nick: { scoring: 'The Slugger', playmaking: 'The Hit Machine', defense: 'The Glove', rebounding: 'The Arm', athleticism: 'The Rocket', iq: 'The Professor' },
    names: { pts: 'hits', ast: 'home runs', reb: 'runs', stl: 'runs batted in', blk: 'strikeouts', to: 'errors', shift: 'for every 2 runs', win: 'Win by 2 or more' },
    extra: [[/\bshot better\b/g, 'hit when it counted'], [/\bwho starts\b/g, 'who bats']],
    how: 'Seven innings, three outs a side, batter by batter. The best arm on each nine throws. A batter strikes out on their Contact against the thrower\u2019s Throwing, walks on their IQ, and gets a hit on Contact against the nine\u2019s Fielding. Power turns a hit into extra bases or a home run. Level after seven, they play on.',
    kick: { hr: 'Home run', double: 'Double', single: 'Single', bb: 'Walk', k: 'Strikeout', error: 'Error', out: 'Out' },
    small: (p) => (p.ev === 'k' ? `gets ${p.other}` : p.ev === 'error' ? `${p.other} is safe` : p.ev === 'out' ? `${p.other} is out` : p.pts ? `${p.pts} run${p.pts > 1 ? 's' : ''} in` : ''),
    forDefense: ['k', 'out'], moments: () => true,   // every batter (Miles 2027-01-01: five plays and the game was over)
    why: (who, won, A, B) => { const e = [['ast', 1, `${who} hit it out: ${A.ast} home runs to ${B.ast}.`], ['pts', 3, `${who} out-hit ${won ? 'them' : 'you'}: ${A.pts} hits to ${B.pts}.`], ['blk', 3, `${who} threw better: ${A.blk} strikeouts to ${B.blk}.`]].map(([k, per, line]) => [(A[k] - B[k]) / per, line]).sort((x, y) => y[0] - x[0])[0];
      return e[0] >= 0.6 ? e[1] : won ? 'You got the hit when it counted. The rest was even.' : 'They got the hit when it counted. The rest was even.'; } }),
  volleyball: mkLens({ id: 'volleyball', abbr: { scoring: 'HIT', playmaking: 'PAS', defense: 'BLK', rebounding: 'DIG', iq: 'IQ', athleticism: 'ALL' }, systems: { careful: 'Placement', press: 'Big block', motion: 'Quick sets', shot: 'Heavy arms', glass: 'Scramble', wall: 'Conditioning', tempo: 'Fast pace', closer: 'Set point' }, unit: 'run of points', start: 'First serve', ground: 'court', cols: ['K', 'A', 'Dig', 'Ace', 'Blk', 'Err'],
    words: { scoring: 'Hitting', playmaking: 'Passing', defense: 'Blocking', rebounding: 'Digging', athleticism: 'Every number', iq: 'IQ' },
    nick: { scoring: 'The Cannon', playmaking: 'The Setter', defense: 'The Roof', rebounding: 'The Floor General', athleticism: 'The Rocket', iq: 'The Professor' },
    names: { pts: 'kills', ast: 'assists', reb: 'digs', stl: 'aces', blk: 'blocks', to: 'errors', shift: 'for every set you win by', win: 'Win a match' },
    extra: [[/\bshot better\b/g, 'hit better']],
    how: 'Best of three sets to 15, win by two. Every rally is a point. A hit lands on Hitting and Passing against their Blocking and Digging. A ball that does not land can be blocked back or dug up, and then they hit. An ace is the server\u2019s Hitting against their Passing. IQ keeps hits in.',
    kick: { kill: 'Kill', ace: 'Ace', block: 'Block', out: 'Hit out', fault: 'Serve out' },
    small: (p) => `${p.ev === 'kill' && p.other ? `set ${p.other} · ` : p.ev === 'block' ? `on ${p.other} · ` : ''}set ${p.set}${p.setEnd ? ' is over' : ''}`,
    forDefense: ['out', 'fault'], moments: () => true,   // every rally, so the score never jumps (Miles 2027-01-01: the scoring was confusing)
    why: (who, won, A, B) => { const e = [['pts', 6, `${who} hit through: ${A.pts} kills to ${B.pts}.`], ['blk', 2.5, `${who} owned the net: ${A.blk} blocks to ${B.blk}.`], ['stl', 2, `${who} served them off the court: ${A.stl} aces to ${B.stl}.`]].map(([k, per, line]) => [(A[k] - B[k]) / per, line]).sort((x, y) => y[0] - x[0])[0];
      return e[0] >= 0.6 ? e[1] : won ? 'You won the long rallies. The rest was even.' : 'They won the long rallies. The rest was even.'; } }),
};

/** Hoops words left in a sentence, swapped as a page is written. Only the words between tags are touched, never a tag. */
export function textThrough(x, html) { if (!x || !html) return html;
  return html.split(/(<[^>]*>)/).map((seg) => { if (!seg || seg[0] === '<') return seg; const bare = seg.trim(); if (x.exact[bare] != null) return seg.replace(bare, x.exact[bare]); let t = seg; for (const [re, to] of x.text) t = t.replace(re, to); return t; }).join(''); }
/** The same, for a page already on screen: every piece of text under an element. */
export function textIn(x, root) { if (!x || !root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const was = n.nodeValue, bare = was.trim(); let t = was; if (x.exact[bare] != null) t = was.replace(bare, x.exact[bare]); else for (const [re, to] of x.text) t = t.replace(re, to); if (t !== was) n.nodeValue = t; } }
