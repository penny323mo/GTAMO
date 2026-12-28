import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {actor,baseHeight} from './height-fixture.mjs'
import {setup} from './hail-world.mjs'

// Rua de Roma, real traffic, collision fixtures, pickup, aim and projectile.
// The pedestrian must actually be struck. No injected hit, pose or direction.
for(const [throwAt,hz,hitAt] of [[548,30,618],[465,60,523]]){
 test('an impact from behind keeps the walking resident’s knees and ankles on their own side at '+hz+' Hz',t=>{
  const q=setup(),{life,player:p,zone,waterfront,view,scene,physics}=q
  const {rig}=actor(baseHeight),play=new StreetPlay(physics,p,life,rig,scene,()=>false,()=>{})
  t.after(()=>{play.dispose();rig.dispose();q.close()})
  const bins=zone.roma.furnish.colliders.filter(b=>play.props.items.some(o=>o.kind==='bin'&&Math.hypot(b.x-o.position.x,b.z-o.position.z)<.001))
  const sync=()=>physics.replace(zone.obstacles.filter(b=>!bins.includes(b)))
  const fixtures=[...zone.street.obstacles,...zone.roma.colliders,...waterfront.yards.colliders,...waterfront.gates.colliders]
  sync()
  life.updateDistrict(view,fixtures.filter(b=>Math.abs(b.x-view.x)<235&&Math.abs(b.z-view.z)<235&&b.height!==0&&!bins.includes(b)))
  play.fleet=new StreetFleet(physics,p,rig.root,scene,[],zone.roma.parked,sync)
  const n=life.traffic.people.find(o=>o.id===1181122989),cam=new PerspectiveCamera(60,1.2,.05,140)
  assert.ok(n);assert.equal(play.props.nearest(p)?.id,'N-can-24.48')
  scene.add(rig.root)
  cam.position.set(p.x-3,p.y+1.55,p.z-.44)
  cam.lookAt(p.x+2,1,p.z);cam.updateMatrixWorld(true)
  let i,hit=-1,last=0,samples=0,knee=1,ankle=1,span=1
  const keys={yaw:p.yaw,pitch:.085,down:()=>false,reset(){},take:k=>k==='KeyE'&&(i===0||i===throwAt)}
  for(i=0;i<=hitAt+17;i++){
   if(i===throwAt){
    keys.yaw=Math.atan2(n.x-p.x,n.z-p.z)
    cam.position.set(p.x-3*Math.sin(keys.yaw),p.y+1.55,p.z-3*Math.cos(keys.yaw))
    cam.lookAt(n.x,n.y+.95,n.z);cam.updateMatrixWorld(true)
   }
   play.input(keys)
   if(i===throwAt)assert.equal(play.aim?.id,n.id)
   q.walk(keys.yaw)
   play.advance(1/60)
   const g=play.encounters
   if(g.impactFrame){
    assert.equal(hit,-1);hit=i
    assert.deepEqual([g.hud.impact.kind,g.hud.impact.id,g.hud.impact.damage,n.action],['throw',n.id,8,'walk'])
    assert.ok(Math.hypot(n.x-p.x,n.z-p.z)>8)
   }
   if((i+1)%(60/hz))continue
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
   rig.pose({time:(i+1)/60,action:p.action,speed:p.speed})
   play.pose((i+1-last)/60,rig.root);last=i+1
   life.draw(cam,last/60,0);play.props.presentImpact()
   if(g.npcPose(n.id)?.action!=='hit')continue
   const npc=life.residentModel(n.id),point=k=>npc.joints[k].getWorldPosition(new Vector3())
   npc.root.updateMatrixWorld(true)
   const hip=point('pelvis'),axis=point('thigh.L').sub(point('thigh.R'))
   axis.y=0;axis.normalize()
   const side=k=>point(k).sub(hip).dot(axis)
   knee=Math.min(knee,side('knee.L'),-side('knee.R'))
   ankle=Math.min(ankle,side('foot.L'),-side('foot.R'))
   span=Math.min(span,side('foot.L')-side('foot.R'))
   samples++
  }
  t.diagnostic(JSON.stringify({throwAt,hz,hit,samples,span,knee,ankle}))
  assert.deepEqual([play.state().thrown,hit,samples],[1,hitAt,hz===30?8:17])
  assert.ok(knee>0&&ankle>0&&span>.08)
 })
}
