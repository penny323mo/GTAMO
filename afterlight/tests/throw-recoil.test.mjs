import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {markRebound} from '../src/actors/throw-response.ts'
import {pose} from '../src/life/encounters-pose.ts'

const limbs=['hand.L','hand.R','elbow.L','elbow.R']
function frame(body,effect,i,hit){
 body.pose({time:i/60,action:'idle',speed:0})
 effect.apply(1/60,hit)
 body.root.updateMatrixWorld(true)
}
function point(body,name){return body.joints[name].getWorldPosition(new Vector3())}

for(const [kind,recovery] of [['crate',11],['bin',18]])test(kind+' flinch bends the elbows continuously through a full turn',t=>{
 let worst=0
 for(let variant=0;variant<8;variant++){
  const body=createPerson({variant}),effect=createNpcEncounterPose(body)
  try{
   for(let step=0;step<16;step++){
    let yaw=step*Math.PI/8
    effect.reset()
    const previous=new Map()
    for(let i=-1;i<=6+recovery;i++){
     if(i>=0)yaw+=Math.max(-.181,Math.min(.181,Math.PI-yaw))
     body.root.rotation.y=yaw
     const hit=i>=0&&i<6+recovery?pose('hit',Math.PI,i,0,6,recovery):undefined
     if(i===0)markRebound(body.joints.pelvis.parent,kind)
     frame(body,effect,i,hit)
     for(const key of limbs){
      const p=point(body,key)
      if(i>=0)worst=Math.max(worst,p.distanceTo(previous.get(key)))
      previous.set(key,p)
     }
    }
   }
  }finally{body.dispose()}
 }
 t.diagnostic(JSON.stringify({kind,turns:128,worst}))
 assert.ok(worst<.155,'limb travelled '+worst+' m in one tick')
})

test('an interrupted throw cue cannot affect a new punch, a fall, or a different resident',()=>{
 const a=createPerson({variant:4}),b=createPerson({variant:4})
 const x=createNpcEncounterPose(a),y=createNpcEncounterPose(b)
 try{
  for(const action of ['punch','down','reset','can']){
   markRebound(a.joints.pelvis.parent,action==='can'?'can':'bin')
   if(action==='reset')x.reset()
   for(let i=0;i<=15;i++){
    const p=action==='down'?pose('down',0,i,0,110,60):pose('hit',0,i,0,6,11)
    if(action==='punch')p.recoil=1
    frame(a,x,i,p);frame(b,y,i,p)
    for(const key of [...limbs,'pelvis','chest','head'])assert.deepEqual(point(a,key).toArray(),point(b,key).toArray())
   }
   x.reset();y.reset()
  }
 }finally{a.dispose();b.dispose()}
})
