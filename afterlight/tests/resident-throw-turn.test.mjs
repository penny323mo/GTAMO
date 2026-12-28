import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {replayThrow} from './resident-impact-run.mjs'
import {residentTread} from './resident-tread.mjs'

// Rua de Roma, real traffic, collision fixtures, pickup, aim and projectile.
// The pedestrian must actually be struck. No injected hit, pose or direction.
for(const [throwAt,hz,hitAt] of [[548,30,618],[465,60,523],[461,60,519]]){
 test('an impact from behind keeps the walking resident’s knees and ankles on their own side at '+hz+' Hz, throw '+throwAt,t=>{
  let samples=0,knee=1,ankle=1,span=1,tread,locks=0,slip=0,air=0,floating=0
  const {thrown,hit,distance}=replayThrow({throwAt,hz,hitAt},(npc,n,i,response)=>{
   const point=k=>npc.joints[k].getWorldPosition(new Vector3())
   tread??=residentTread(npc)
   const soles=tread(n.y)
   if(response?.action!=='hit')return
   if(soles.every(f=>f.air))floating++
   for(const f of soles){
    if(f.locked){locks++;slip=Math.max(slip,f.slip)}
    if(f.air)air++
   }
   const hip=point('pelvis'),axis=point('thigh.L').sub(point('thigh.R'))
   axis.y=0;axis.normalize()
   const side=k=>point(k).sub(hip).dot(axis)
   knee=Math.min(knee,side('knee.L'),-side('knee.R'))
   ankle=Math.min(ankle,side('foot.L'),-side('foot.R'))
   span=Math.min(span,side('foot.L')-side('foot.R'))
   samples++
  })
  t.diagnostic(JSON.stringify({throwAt,hz,hit,samples,span,knee,ankle,locks,slip,air,floating}))
  assert.deepEqual([thrown,hit,samples],[1,hitAt,hz===30?8:17])
  assert.ok(distance>8)
  assert.ok(knee>0&&ankle>0&&span>.08)
  assert.ok(locks>0&&air>0&&slip*hz<.90)
  assert.equal(floating,0)
 })
}
