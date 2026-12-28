import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {pose} from '../src/life/encounters-pose.ts'

const point=o=>o.getWorldPosition(new Vector3())
function reaction(variant,lod,bodyHook){
 const a=createPerson({lod,variant}),overlay=createNpcEncounterPose(a),frames=[]
 try{
  for(let i=0;i<=17;i++){
   const hit=pose('hit',0,i,0,6,11)
   a.pose({time:i/60,speed:0,action:'idle'})
   overlay.apply(1/60,{...hit,recoil:1,bodyHook})
   a.root.updateMatrixWorld(true)
   const [head,left,right,foot,other]=['head','hand.L','hand.R','foot.L','foot.R'].map(k=>point(a.joints[k]))
   frames.push({head,left,right,foot,other})
  }
  return frames
 }finally{a.dispose()}
}
for(const lod of ['high','low'])test('resident protects the ribs and plants both feet after a body hook, LOD '+lod,()=>{
 for(const variant of [0,1,2,3,4,5,6,7]){
  const straight=reaction(variant,lod,false),low=reaction(variant,lod,true)
  const b=low[6],s=straight[6]
  assert.ok(b.head.z-s.head.z>.18)
  assert.ok(b.left.y+b.right.y<s.left.y+s.right.y-.15)
  for(let k=1;k<low.length;k++){
   assert.ok(low[k].foot.distanceTo(straight[k].foot)<.005)
   assert.ok(low[k].other.distanceTo(straight[k].other)<.005)
   assert.ok(low[k].head.distanceTo(low[k-1].head)<.128)
  }
  assert.ok(low.at(-1).head.distanceTo(straight.at(-1).head)<.001)
 }
})
test('only the intended live recipient folds and the fifth hit is still a knockdown',()=>{
 const g=createEncounters({physics:{sight:()=>Infinity}})
 const p={x:0,y:0,z:0,yaw:0},n={id:3,x:0,y:0,z:1.1,yaw:Math.PI,visible:true}
 const changes=[]
 for(let k=0;k<145;k++){
  g.step(1/60,p,[n],{punch:k===0||k%30===19})
  if(g.hud.impact?.chain>changes.length){
   const q=g.npcPose(n.id)
   changes.push([q.action,!!q.bodyHook])
  }
 }
 assert.deepEqual(changes,[['hit',false],['hit',false],['hit',true],['hit',false],['down',false]])
})
