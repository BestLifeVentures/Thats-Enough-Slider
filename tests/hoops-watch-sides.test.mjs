import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useSport, playGame, pickFive } from '../public/hoops/engine/game.mjs';
import { foundLeague, autoDraft } from '../public/hoops/engine/league.mjs';
import { settingOf } from '../public/hoops/engine/season.mjs';
import { LENS } from '../public/hoops/lens.js';
import '../public/hoops/engine/football.mjs'; import '../public/hoops/engine/diamond.mjs'; import '../public/hoops/engine/soccer.mjs'; import '../public/hoops/engine/volleyball.mjs';

// Watch gives a play's points to one team. That is only right if no play it shows moves both scores, and no scoring play is left out
// (Miles 2027-01-01: in volleyball the +1 flew to the wrong team, because rallies in between were not shown).
test('in every sport, each play Watch shows moves one team\'s score, and no scoring play is hidden', () => {
  for (const sport of [null, 'football', 'diamond', 'soccer', 'volleyball']) {
    const lg = autoDraft(foundLeague(5, sport ? { sport } : {})); useSport(lg.sport);
    for (let i = 0; i < 4; i++) { const h = lg.teams[i], a = lg.teams[11 - i], st = settingOf(h, a), full = playGame(pickFive(h.athletes, st), pickFive(a.athletes, st), st, 100 + i, { log: true });
      const keep = LENS[sport]?.moments || ((p) => p.ev !== 'miss' && p.ev !== 'dreb'); let all = [0, 0], prev = [0, 0];
      for (const p of full.plays) { if (p.total) { assert.ok(keep(p), `${sport}: a rally is hidden`); assert.ok(p.side === 0 || p.side === 1); continue; }
        const moved = (p.score[0] !== all[0]) + (p.score[1] !== all[1]); if (moved) assert.ok(keep(p), `${sport || 'hoops'}: a scoring play is hidden`); all = p.score; }
      for (const p of full.plays.filter(keep)) { if (!p.total) assert.ok(!(p.score[0] !== prev[0] && p.score[1] !== prev[1]), `${sport || 'hoops'}: both scores moved`); prev = p.score; } }
  }
  useSport(null);
});
