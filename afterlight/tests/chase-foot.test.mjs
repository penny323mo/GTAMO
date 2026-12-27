import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {setup} from './hail-world.mjs'
import {walkFloor} from '../src/world/walks.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {wrap} from '../src/sim/walk.ts'

const dt=1/60,look=Object.freeze({yaw:Math.PI/2,pitch:.087})
const {height,scale}=proportions(baseLook)
// Key edges from the uninterrupted Rua de Roma run. The actual walker and
// physics, not recorded eye positions or a synthetic car, generate every pose.
function trace(t,viewport,offset=0){
 const {close,player,physics,zone}=setup()
 t.after(close)
 const [w,h]=viewport,cam=new PerspectiveCamera(w/h<.78?69:w/h>1.85?56:59,w/h,.055,6200)
 const rig=new ChaseCamera(),focus=new Vector3(),old=new Vector3(),v=new Vector3()
 const stats={minArm:Infinity,maxPitch:0,step:0,rate:0,low:Infinity,high:0,arc:0}
 let arm=0,parked
 const approach=[]
 assert.ok(Math.abs(player.x-24)<.001&&Math.abs(player.z+10.56)<.001)
 for(let i=0;i<807;i++){
   const forward=i>=32&&i<353+offset?1:i>=466&&i<742?-1:0
   const right=i>=405&&i<487?1:0
   const run=i>=179&&i<353+offset||i>=569&&i<685
   player.step({forward,right,run,yaw:look.yaw},dt)
   player.followGround(walkFloor(player.x,player.z)??0)
   const yaw=rig.yaw
   old.copy(cam.position)
   rig.update(cam,focus,player,look,scale,zone.obstacles,dt)
   assert.ok(rig.safe,'no safe pose at '+i)
   const hand=cam.position.distanceTo(focus),rise=cam.position.y-player.y
   const pitch=Math.asin((cam.position.y-focus.y)/hand)
   if(i){
     stats.step=Math.max(stats.step,old.distanceTo(cam.position))
     stats.rate=Math.max(stats.rate,Math.abs(wrap(rig.yaw-yaw))/dt)
     stats.arc=Math.max(stats.arc,Math.abs(hand-arm))
     assert.ok(physics.sight(old,cam.position)>=old.distanceTo(cam.position)-.0001,'swept through a solid at '+i)
   }
   stats.maxPitch=Math.max(stats.maxPitch,pitch)
   stats.minArm=Math.min(stats.minArm,hand)
   stats.low=Math.min(stats.low,rise);stats.high=Math.max(stats.high,rise)
   arm=hand
   for(const k of [.01,.51,.83,1.03]){
     v.set(player.x,player.y+height*k,player.z)
     assert.ok(physics.sight(cam.position,v)>=cam.position.distanceTo(v)-.02,'body occluded at '+i)
     v.project(cam)
     assert.ok(Math.abs(v.x)<.936&&Math.abs(v.y)<.936,'body outside the screen at '+i)
   }
   if(i>=405&&i<500)approach.push({x:player.x,y:player.y,z:player.z,ground:player.ground,yaw:player.yaw,speed:player.speed})
   if(!offset&&i===400)assert.ok(Math.abs(player.x-45.321)<.01,'missing first stop')
   // At the two shoe positions a post or bonnet can cover a foot even
   // when the original body-centre ray still has daylight.
   if(i>404&&i<753)for(const side of [-.20,.20]){
     v.set(player.x+Math.cos(player.yaw)*side,player.y+.065,player.z-Math.sin(player.yaw)*side)
     assert.ok(physics.sight(cam.position,v)>=cam.position.distanceTo(v)-.002,'shoe occluded at '+i)
   }
   if(i===500)parked={x:player.x,y:player.y,z:player.z,ground:player.ground,yaw:player.yaw,speed:0}
   if(!offset&&i===500)assert.ok(Math.abs(player.x-44.515)<.01&&Math.abs(player.z+7.888)<.01,'missing parked-car turn')
 }
 console.log('curb replay',viewport,offset,stats)
 assert.ok(stats.minArm>3.2,'shoulder collapsed beside the car')
 assert.ok(stats.high<2.56&&stats.low>1.54,'eye struck the canopy or dived to the bonnet')
 assert.ok(stats.maxPitch<.34,'automatic tilt should not replace an orbit')
 assert.ok(stats.step<.23&&stats.arc<.094,'camera step while passing street furniture')
 assert.ok(stats.rate<3.1,'unrequested whip-pan')
 // Pulling up beside the same bonnet must not start a delayed overhead dive
 // when the footstep look-ahead timer expires.
 const halt=new ChaseCamera(),a=new Vector3()
 let shortest=10,peak=0
 for(let i=0;i<251;i++){
   const p=approach[i]??parked
   halt.update(cam,focus,p,look,scale,zone.obstacles,dt)
   assert.ok(halt.safe)
   shortest=Math.min(shortest,cam.position.distanceTo(focus))
   peak=Math.max(peak,cam.position.y-p.y)
   if(i===214)a.copy(cam.position)
 }
 assert.ok(shortest>3.2&&peak<2.56,'stopped at the kerb '+JSON.stringify({shortest,peak}))
 assert.ok(cam.position.distanceTo(a)<.001,'idle camera drifts')
}
test('the 807-frame portrait walk approaches the real bonnet and reverses without a plunge',t=>trace(t,[669,867]))

test('a landscape reversal still leaves both shoes in sight and maintains the arm',t=>trace(t,[926,428]))
test('a held walking camera responds to a fresh orbit and an aspect change without steering the player',()=>{
 const player={x:0,y:0,z:0,ground:0,speed:2.2,yaw:Math.PI/2}
 const focus=new Vector3(),rig=new ChaseCamera(),cam=new PerspectiveCamera(56,926/428,.055,6200),walls=[]
 for(let i=0;i<95;i++){
   player.x+=i<24?player.speed*dt:0
   rig.update(cam,focus,player,look,1,walls,dt)
 }
 assert.ok(Math.abs(cam.position.distanceTo(focus)-3.88)<.001)
 cam.aspect=669/867;cam.fov=69;cam.updateProjectionMatrix()
 for(let i=0;i<70;i++)rig.update(cam,focus,player,look,1,walls,dt)
 assert.ok(Math.abs(cam.position.distanceTo(focus)-4.3)<.001)
 const target=Object.freeze({...player})
 for(let i=1;i<=75;i++){
   const request={yaw:look.yaw-.023*i,pitch:.087+.001*i}
   rig.update(cam,focus,target,request,1,walls,dt)
   assert.ok(Math.abs(wrap(rig.yaw-request.yaw))<1e-7)
   assert.equal(target.yaw,look.yaw)
 }
})
