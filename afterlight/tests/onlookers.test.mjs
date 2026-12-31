import test from 'node:test'
import assert from 'node:assert/strict'
import {witness} from '../src/life/onlookers.ts'
const crowd=()=>Array.from({length:60},(_,i)=>({id:i+1,x:(i+1)*.7,y:0,z:0,did:'',alarm(){this.did='run'},watch(){this.did='look'}}))
const tally=(grave,victim)=>{const c=crowd();witness(c,{x:0,y:0,z:0},grave,victim);return c}
test('people beside a blow run, others stop to look, and far away life goes on',()=>{
 const c=tally(true);assert.ok(c.filter(n=>n.x<7).every(n=>n.did==='run'));assert.ok(c.filter(n=>n.x>14&&n.x<34&&n.did==='look').length>18)
 assert.ok(c.filter(n=>n.x>34.1).every(n=>!n.did));assert.ok(c.some(n=>n.x>14&&n.x<34&&!n.did),'not everybody turns')
})
test('a slap moves fewer people than a body on the ground, and the victim always leaves',()=>{
 const run=c=>c.filter(n=>n.did==='run').length;assert.ok(run(tally(true))>run(tally(false))*1.6);assert.equal(tally(false,40)[39].did,'run')
})
