import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {actor,baseHeight} from './height-fixture.mjs'
import {setup} from './hail-world.mjs'

// Drive the regular game loop from the first pickup. The optional observer
// reads the same drawn resident used for the stance checks and review film.
export function replayThrow({throwAt,hz,hitAt,lead=2,tail=17},observe){
 assert.ok(hz===30||hz===60,'this observer samples one draw per one or two simulation ticks')
 const q=setup(),{life,player:p,zone,waterfront,view,scene,physics}=q
 const {rig}=actor(baseHeight),play=new StreetPlay(physics,p,life,rig,scene,()=>false,()=>{})
 try{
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
  let i,hit=-1,last=0,distance=NaN
  const keys={yaw:p.yaw,pitch:.085,down:()=>false,reset(){},take:k=>k==='KeyE'&&(i===0||i===throwAt)}
  for(i=0;i<=hitAt+tail;i++){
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
    distance=Math.hypot(n.x-p.x,n.z-p.z)
   }
   if((i+1)%(60/hz))continue
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
   rig.pose({time:(i+1)/60,action:p.action,speed:p.speed})
   play.pose((i+1-last)/60,rig.root);last=i+1
   life.draw(cam,last/60,0);play.props.presentImpact()
   // Inspect every drawn pose, including the walk long before the throw.
   // Only skinned vertex sampling is restricted to the requested window.
   const response=g.npcPose(n.id)
   if(i<hitAt)assert.notEqual(response?.action,'hit','early reaction on tick '+i)
   if(i>=hitAt-lead)observe(life.residentModel(n.id),n,i,response)
  }
  return {thrown:play.state().thrown,hit,distance}
 }finally{play.dispose();rig.dispose();q.close()}
}
