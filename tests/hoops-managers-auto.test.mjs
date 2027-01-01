import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { foundLeague, autoPick, onClock, setManager, planSees, workSlots, looksLeft, dealOff, MANAGER_START } from '../public/hoops/engine/league.mjs';

const MANAGERS = JSON.parse(readFileSync(new URL('../public/hoops/managers.json', import.meta.url)));

test('every manager character adds up the same, none is better at everything, and a strength does more on day one', () => {
  const all = MANAGERS.map((c) => { const t = {}; setManager(t, c); return { id: c.id, m: t.manager, t }; });
  assert.equal(all.length, 10); assert.ok(all.every((x) => MANAGER_START[x.id]));
  for (const x of all) assert.equal(Object.values(x.m).reduce((a, b) => a + b, 0), 14, x.id);
  for (const a of all) for (const b of all) if (a !== b) assert.ok(Object.keys(a.m).some((k) => a.m[k] > b.m[k]), `${b.id} is at least ${a.id} everywhere`);
  assert.equal(new Set(all.map((x) => JSON.stringify(x.m))).size, 10);
  const lg = { looks: {} }, of = (id) => all.find((x) => x.id === id).t;
  assert.equal(planSees(of('origin-fox')), 2); assert.equal(planSees(of('origin-otter')), 1); assert.equal(planSees(of('origin-toaster')), 0);
  assert.equal(workSlots(of('origin-robot')), 2); assert.equal(workSlots(of('origin-owl')), 1);
  assert.equal(looksLeft(lg, of('origin-owl')), 6); assert.equal(looksLeft(lg, of('origin-robot')), 4);
  assert.equal(dealOff(of('origin-cactus')), 2); assert.equal(dealOff(of('seasonal-elf')), 1);
});
test('auto-draft can be told how: build young takes younger athletes than win now', () => {
  const age = (plan) => { const lg = foundLeague(11, { you: 0 }); if (plan) lg.teams[0].autoPlan = plan; while (lg.phase === 'draft') autoPick(lg, onClock(lg).id);
    const a = lg.teams[0].athletes; assert.equal(a.length, 8); return a.reduce((s, x) => s + x.age, 0) / 8; };
  assert.ok(age('young') < age('now') - 1, `${age('young')} ${age('now')}`);
});
