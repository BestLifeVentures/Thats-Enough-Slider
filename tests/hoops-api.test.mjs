import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoops, issue } from '../src/identity.mjs';

const env = { AI_API_KEY: 'k'.repeat(64), BLV_ID_URL: 'https://example.test/functions/v1/jive-id' };
const post = (path, body, id) => new Request('https://game.test' + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(id ? { 'x-blv-id': id } : {}) }, body: JSON.stringify(body) });

test('league routes: only a signed-in phone, and the server says who it is, never the phone', async () => {
  assert.equal(await hoops(post('/api/rooms', {}), env, '/api/rooms'), null);
  assert.equal((await hoops(post('/api/hoops/get', { code: 'ABC234' }), env, '/api/hoops/get')).status, 401);
  assert.equal((await hoops(post('/api/hoops/get', {}, 'forged.note'), env, '/api/hoops/get')).status, 401);
  const seen = [], real = globalThis.fetch;
  globalThis.fetch = async (url, o) => { seen.push({ url, key: o.headers['x-api-key'], body: JSON.parse(o.body) }); return new Response(JSON.stringify({ version: 2 }), { status: 200 }); };
  try {
    const id = issue('11111111-1111-4111-8111-111111111111', 'Miles', env);
    const r = await hoops(post('/api/hoops/save', { code: 'ABC234', state: { teams: [] }, version: 1, profile_id: 'someone-else', who: 'Faker' }, id), env, '/api/hoops/save');
    assert.equal(r.status, 200); assert.deepEqual(r.data, { version: 2 });
    assert.equal(seen[0].url, 'https://example.test/functions/v1/jive-hoops/save'); assert.equal(seen[0].key, env.AI_API_KEY);
    assert.equal(seen[0].body.profile_id, '11111111-1111-4111-8111-111111111111'); assert.equal(seen[0].body.who, 'Miles');
    assert.equal((await hoops(new Request('https://game.test/api/hoops/save', { headers: { 'x-blv-id': id } }), env, '/api/hoops/save')).status, 405);
    const show = await hoops(new Request('https://game.test/api/hoops/show?code=abc234'), env, '/api/hoops/show');
    assert.equal(show.status, 200); assert.equal(seen[1].url, 'https://example.test/functions/v1/jive-hoops/show'); assert.deepEqual(seen[1].body, { code: 'abc234' });
    assert.equal((await hoops(new Request('https://game.test/api/hoops/show?code=no'), env, '/api/hoops/show')).status, 400);
  } finally { globalThis.fetch = real; }
});
