import test from 'node:test';
import assert from 'node:assert/strict';
import { complete } from '../src/ai.mjs';
import { generateImage, imageEnabled } from '../src/image.mjs';

// Fake fetch: records the call and returns a canned JSON body. No network, no paid calls.
function stubFetch(body) {
 const calls = [];
 globalThis.fetch = async (url, init) => {
  calls.push({ url, init });
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
 };
 return calls;
}
const realFetch = globalThis.fetch;
const room = () => ({ aiCalls: 0 });

test('Claude adapter calls the Messages API with x-api-key and reads the text block', async () => {
 const calls = stubFetch({ content: [{ type: 'text', text: '{"narration":"The ferry leaves at dawn."}' }] });
 try {
  const env = { AI_PROVIDER: 'anthropic', AI_API_KEY: 'test-key', AI_MODEL: 'claude-sonnet-5-5', AI_MAX_CALLS: '5' };
  const out = await complete(room(), 'system text', { x: 1 }, env);
  assert.deepEqual(out, { narration: 'The ferry leaves at dawn.' });
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0].init.headers['x-api-key'], 'test-key');
  assert.equal(calls[0].init.headers['anthropic-version'], '2023-06-01');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.system, 'system text');
  assert.equal(body.model, 'claude-sonnet-5-5');
 } finally { globalThis.fetch = realFetch; }
});

test('Chat Completions adapter (OpenAI-compatible) is unchanged', async () => {
 const calls = stubFetch({ choices: [{ message: { content: '{"category":"other"}' } }] });
 try {
  const env = { AI_BASE_URL: 'https://example.test/v1', AI_API_KEY: 'k', AI_MODEL: 'm', AI_MAX_CALLS: '5' };
  const out = await complete(room(), 'sys', { a: 1 }, env);
  assert.deepEqual(out, { category: 'other' });
  assert.equal(calls[0].url, 'https://example.test/v1/chat/completions');
  assert.equal(calls[0].init.headers.authorization, 'Bearer k');
 } finally { globalThis.fetch = realFetch; }
});

test('no AI key means no call is made', async () => {
 const calls = stubFetch({});
 try {
  const out = await complete(room(), 'sys', {}, { AI_PROVIDER: 'anthropic', AI_MODEL: 'm' });
  assert.equal(out, null);
  assert.equal(calls.length, 0);
 } finally { globalThis.fetch = realFetch; }
});

test('image adapter is off by default and never calls the network', async () => {
 const calls = stubFetch({});
 try {
  assert.equal(imageEnabled({ OPENAI_API_KEY: 'k', AI_IMAGE_MODEL: 'm' }), false);
  assert.equal(await generateImage('a card', { OPENAI_API_KEY: 'k', AI_IMAGE_MODEL: 'm' }), null);
  assert.equal(calls.length, 0);
 } finally { globalThis.fetch = realFetch; }
});

test('image adapter returns base64 when explicitly enabled', async () => {
 const calls = stubFetch({ data: [{ b64_json: 'aGVsbG8=' }] });
 try {
  const env = { IMAGE_ENABLED: '1', OPENAI_API_KEY: 'k', AI_IMAGE_MODEL: 'test-image-model' };
  const b64 = await generateImage('a card', env, { size: '1024x1024' });
  assert.equal(b64, 'aGVsbG8=');
  assert.equal(calls[0].url, 'https://api.openai.com/v1/images/generations');
  assert.equal(JSON.parse(calls[0].init.body).model, 'test-image-model');
 } finally { globalThis.fetch = realFetch; }
});
