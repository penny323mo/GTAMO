import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Triangle,Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {baseLook} from '../src/actors/appearance.ts'
import {tailor} from '../src/actors/body.ts'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Walker} from '../src/sim/walk.ts'

// Use the entire fist box, including the gap between the hand and grip.
// If no shirt or skin triangle touches it, the actual fist cannot clip either.
function checkClear(hand,root){
 const at=(mesh,i)=>mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld)
 const ids=hand.geometry.attributes.skinIndex,box=new Box3(),face=new Triangle()
 for(let i=0;i<ids.count;i++)if(/^(hand|grip)\.R$/.test(hand.skeleton.bones[ids.getX(i)].name))
  box.expandByPoint(at(hand,i))
 assert.ok(!box.isEmpty())
 for(const name of ['Polo','BodySkin']){
  const mesh=root.getObjectByName(name),g=mesh.geometry,idx=g.index.array
  const vertices=Array.from({length:g.attributes.position.count},(_,i)=>at(mesh,i))
  for(let i=0;i<idx.length;i+=3){
   face.set(vertices[idx[i]],vertices[idx[i+1]],vertices[idx[i+2]])
   if(box.intersectsTriangle(face))assert.fail(`returning fist hit ${name} triangle ${i/3}`)
  }
 }
}

const wide={...baseLook,height:198,build:84,shoulders:43,muscle:38}
const tall={...baseLook,height:198,build:-100,shoulders:-100,muscle:0}
for(const [look,move,start,tick,variant] of [
 [baseLook,{right:1},240,268,5],
 [wide,{forward:1,run:true},238,252,1],
 [tall,{forward:1,run:true},238,252,5]
])test(`a dodge after ${move.run?'sprinting':'sidestepping'} clears the counter through braking and recovery (resident ${variant})`,()=>{
 const {rig:a,root}=actor(look.height/100),b=createPerson({variant,lod:'high'})
 root.traverse(o=>{if(o.isSkinnedMesh)o.geometry=o.geometry.clone()})
 tailor(root).fit(look)
 const hero=createEncounterPose(a),npc=createNpcEncounterPose(b)
 const p=new Walker({move:(_,delta)=>delta},0,.88)
 p.yaw=0
 const n={x:0,y:0,z:2.32,yaw:Math.PI,id:1181122989,variant,visible:true}
 b.root.position.z=n.z
 const g=createEncounters({physics:{sight:()=>100},kickScale:()=>root.scale.y})
 const dt=1/60
 let previous,checked=false,recovery=0
 try{
  for(let i=92;i<=277;i++){
   // Input takes the aim before the walker takes its final braking steps.
   const yaw=Math.atan2(n.x-p.x,n.z-p.z)
   p.step(i>=start&&i<=245&&!g.hud.locked?move:{},dt)
   g.step(dt,p,[n],{yaw,kick:i>=103&&i<105,guard:i>=149&&i<184,dodge:i>=245&&i<247})
   const cmd=g.playerPose,reply=g.npcPose(n.id),time=(i+61)*dt
   root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   a.pose({time,speed:p.speed,action:p.action})
   root.rotation.y=g.turns.hero??cmd?.yaw??p.yaw
   b.root.rotation.y=g.turns.other(n)??n.yaw
   b.pose({time:time+n.id%223*.042,speed:0,action:'idle'})
   const feet=['foot.L','foot.R']
   const ankles=feet.map(k=>a.joints[k].getWorldPosition(new Vector3()))
   hero.apply(dt,cmd);npc.apply(dt,reply)
   if(cmd?.action!=='dodge'||reply?.action!=='strike')continue
   root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   if(p.speed>.25)for(const [j,k] of feet.entries()){
    const offset=a.joints[k].getWorldPosition(new Vector3()).distanceTo(ankles[j])
    assert.ok(offset<.001,`${k} slid ${offset} m while braking`)
   }
   const elbow=a.joints['elbow.L'].getWorldPosition(new Vector3())
   if(cmd.stage==='recovery'&&previous){
    assert.ok(previous.distanceTo(elbow)<.095,'elbow snapped out of the source bend plane')
    recovery++
   }
   previous=elbow
   if(i!==tick)continue
   if(move.run)assert.ok(p.speed>.4&&p.speed<.5&&reply.stage==='windup')
   else assert.ok(Math.abs(p.x+.22)<1e-6&&reply.stage==='recovery')
   checkClear(b.joints.pelvis.parent,root);checked=true
  }
  assert.ok(checked&&recovery>=10)
  assert.equal(g.hud.hp,100)
 }finally{a.dispose();b.dispose()}
})
