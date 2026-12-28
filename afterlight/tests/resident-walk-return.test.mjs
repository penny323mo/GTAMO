import test from 'node:test'
import assert from 'node:assert/strict'
import {replayThrow} from './resident-impact-run.mjs'
import {residentTread} from './resident-tread.mjs'

for(const [throwAt,hz,hitAt] of [[461,60,519],[548,30,618],[465,60,523]]){
 test('a resident walks through the turn back to the route at '+hz+' Hz, throw '+throwAt,t=>{
  let tread,previous,samples=0,unsupported=0,locks=0,drift=0
  let frames=0,floating=0,near=0,supported=0
  const result=replayThrow({throwAt,hz,hitAt,lead:35,tail:54},(npc,n,i,response)=>{
   tread??=residentTread(npc)
   const shoes=tread(n.y)
   if(i>=hitAt+17){
    frames++
    if(shoes.every(f=>f.air))floating++
    for(const f of shoes)near=Math.max(near,f.slip)
   }
   if(i>=hitAt+33&&i<=hitAt+45){
    samples++
    assert.equal(n.action,'walk')
    assert.equal(response,undefined)
    assert.ok(Math.abs(n.y-.105)<1e-6&&Math.abs(n.speed-1.56)<1e-6)
    assert.ok(Math.abs(Math.hypot(n.x-previous.x,n.z-previous.z)*hz-n.speed)<1e-6)
    if(shoes.every(f=>f.air))unsupported++
    if(shoes.some(f=>f.locked))supported++
    for(const f of shoes)if(f.locked){locks++;drift=Math.max(drift,f.slip)}
   }
   previous={x:n.x,z:n.z}
  })
  t.diagnostic(JSON.stringify({samples,unsupported,locks,drift,frames,floating,near,supported}))
  assert.deepEqual([result.thrown,result.hit],[1,hitAt])
  assert.ok(result.distance>8)
  assert.equal(samples,hz===30?7:13)
  assert.equal(unsupported,0)
  assert.equal(supported,samples)
  assert.ok(locks>0&&drift<.001)
  assert.equal(frames,hz===30?19:38)
  assert.equal(floating,0)
  assert.ok(near*hz<.90)
 })
}
