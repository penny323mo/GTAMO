import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {actor} from './height-fixture.mjs'
import {strikeProbe} from '../src/actors/strike-probe.ts'
import {FootClearance} from '../src/actors/foot-clearance.ts'
import {setup} from './hail-world.mjs'
import {walkFloor} from '../src/world/walks.ts'
import {wrap} from '../src/sim/walk.ts'

// Reproduce the Chromium touch route from Rua de Roma. Only the timing
// and pad vector are replayed. Traffic owns the walk, avoidance and stop.
test('the turning jab meets the walking resident at the first damaging tick',t=>{
 const dt=1/60,id=1181122989
 const q=setup(),{life,player:p,zone,waterfront,view,scene,physics}=q
 const {rig}=actor(1.79),play=new StreetPlay(physics,p,life,rig,scene,()=>false,assert.fail)
 t.after(()=>{play.dispose();rig.dispose();q.close()})
 const bins=zone.roma.furnish.colliders.filter(b=>play.props.items.some(o=>o.kind==='bin'&&Math.hypot(b.x-o.position.x,b.z-o.position.z)<.001))
 const sync=()=>physics.replace(zone.obstacles.filter(b=>!bins.includes(b)))
 const fixtures=[...zone.street.obstacles,...zone.roma.colliders,...waterfront.yards.colliders,...waterfront.gates.colliders]
 sync()
 life.updateDistrict(view,fixtures.filter(b=>Math.abs(b.x-view.x)<235&&Math.abs(b.z-view.z)<235&&b.height!==0&&!bins.includes(b)))
 play.fleet=new StreetFleet(physics,p,rig.root,scene,[],zone.roma.parked,sync)
 const n=life.traffic.people.find(o=>o.id===id),cam=new PerspectiveCamera(60,1.63,.05,140)
 const room=new FootClearance(physics)
 assert.ok(n)
 scene.add(rig.root)
 let i,opening
 const keys={yaw:p.yaw,pitch:.087,forward:0,right:0,down:()=>false,reset(){},take:key=>key==='KeyF'&&i===143}
 for(i=1;i<=153;i++){
   const up=i>=4&&i<=138
   keys.forward=up?Math.cos(.15285241276):i>=141&&i<=145?-1:0
   keys.right=up?Math.sin(.15285241276):0
   play.input(keys)
   const {x,z}=p,locked=play.locked
   p.step({yaw:keys.yaw,forward:locked?0:keys.forward,right:locked?0:keys.right},dt)
   p.followGround(walkFloor(p.x,p.z)??p.ground)
   life.step(dt,p,undefined,{x,z})
   play.advance(dt)
   const g=play.encounters
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
   rig.pose({time:i*dt,action:p.action,speed:p.speed,ground:zone.street.footGround,
     reacting:play.encounters.directedYaw!==undefined,clearance:room.at(p,[],life.traffic.cars)})
   play.pose(dt,rig.root)
   cam.position.set(p.x-3,p.y+1.55,p.z-.44)
   cam.lookAt(p.x+2,1,p.z);cam.updateMatrixWorld(true)
   life.draw(cam,i*dt,0)
   assert.equal(g.impactFrame,i===153)
   if(i===143){
     opening=Math.hypot(n.x-p.x,n.z-p.z)
     assert.ok(Math.abs(opening-1.079)<.002)
     assert.ok(Math.abs(wrap(Math.atan2(n.x-p.x,n.z-p.z)-keys.yaw))>2.93)
   }
   if(i!==153)continue
   const b=life.residentModel(id)
   rig.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   const hit=strikeProbe(rig,b,g.playerPose,g.npcPose(id)),reach=Math.hypot(n.x-p.x,n.z-p.z)
   t.diagnostic(JSON.stringify({opening,reach,yawOffset:rig.motion.yawOffset,gap:hit.surface.gap,knuckle:hit.surface.knuckle}))
   assert.equal(g.hud.impact?.id,id)
   assert.equal(g.hud.targetHp,46)
   assert.ok(Math.abs(reach-1.338)<.002)
   assert.equal(g.playerPose.stagePhase,0)
   assert.ok(Number.isFinite(hit.surface.gap)&&hit.surface.gap<.012,'jab must meet the body before damage')
 }
})
