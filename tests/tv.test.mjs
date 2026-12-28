import test from 'node:test';
import assert from 'node:assert/strict';
import {tvPairs} from '../src/tv.mjs';
test('a waiting TV gets four letters, and a phone points it at a game',()=>{
 let t=0;const tv=tvPairs(()=>t),code=tv.create();assert.match(code,/^[A-Z]{4}$/);assert.deepEqual(tv.get(code),{room:null});
 assert.equal(tv.set(code,'not a game'),false);assert.equal(tv.set('ZZZZ','3B974B'),false);assert.equal(tv.set(code.toLowerCase(),'3b974b'),true);assert.deepEqual(tv.get(code),{room:'3B974B'});
 t=21*60*1000;assert.equal(tv.get(code),null); /* letters nobody used run out */
});
