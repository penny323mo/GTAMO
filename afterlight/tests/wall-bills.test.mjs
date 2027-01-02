import test from 'node:test'
import assert from 'node:assert/strict'
import {billSize,billTint,sheets} from '../src/city/wall-bills.ts'
test('every sheet has a tint of its own, which the picture is found by',()=>{
 const seen=new Set();for(let i=0;i<16;i++)seen.add(billTint(i))
 assert.equal(sheets.length,16);assert.equal(seen.size,16);assert.equal(billTint(-1),billTint(15));assert.equal(billTint(35),billTint(3))
 // The thresholds in the shader are for linear light.
 const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},step=v=>[.12,.35,.75].filter(k=>v>=k).length
 for(let i=0;i<16;i++){const c=billTint(i);assert.equal(step(linear(c>>16&255)),i%4);assert.equal(step(linear(c>>8&255)),Math.floor(i/4))}
})
test('a bill is upright paper and carries no number anybody could ring',()=>{
 const [w,h]=billSize(.4);assert.ok(w<h);for(const s of sheets)assert.ok(!/\d{4}/.test(s.head+s.lines.join('')),s.head)
})
