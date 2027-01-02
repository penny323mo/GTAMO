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
test('wear on an arcade pillar stays within a hand of it and is drawn only from near by',async()=>{
 const {emitArcadeRow}=await import('../src/city/arcade-row.ts'),{Batch}=await import('../src/city/architecture.ts'),{Matrix4,Vector3}=await import('three')
 const run=(detail,seed,yaw=.7)=>{const b=new Batch(),f={x:5,z:-3,yaw,width:13,seed,top:14},cols=[];emitArcadeRow(f,b,detail,0xffffff,0xffffff,cols);return {parts:b.pack(),cols}}
 let bills=0
 for(let seed=1;seed<20;seed++){
  assert.ok(!run(1,seed).parts.some(p=>p.surface==='bill'))
  const {parts,cols}=run(0,seed),sheets=parts.find(p=>p.surface==='bill');if(!sheets)continue
  for(let i=0;i<sheets.matrices.length;i+=16){bills++
   const at=new Vector3().setFromMatrixPosition(new Matrix4().fromArray(sheets.matrices,i)),near=Math.min(...cols.map(c=>Math.hypot(c.x-at.x,c.z-at.z)))
   assert.ok(near>.2&&near<.37,'bill '+near);assert.ok(at.y>1.1&&at.y<2.5)}
 }
 assert.ok(bills>40)
})
