import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {FootClearance} from '../src/actors/foot-clearance.ts'

await Physics.init()
const heights=[1.55,baseHeight,1.98]
const flat=()=>0
const sides=['L','R']
const front={x:0,z:2,width:8,depth:.4,height:9,base:0,yaw:0}

function setup(height,items){
 const scene=new Physics(),w=new Walker(scene,0,0),room=new FootClearance(scene)
 const {rig,root,controls}=actor(height)
 scene.replace(items)
 const pose=(time,clearance=room.at(w),ground=flat)=>{
   root.position.set(w.x,w.y,w.z)
   root.rotation.y=w.yaw
   rig.pose({time,speed:w.speed,action:w.action,ground,clearance})
   root.updateMatrixWorld(true)
 }
 assert.equal(controls.L.n+controls.R.n,376)
 return {scene,w,room,rig,root,controls,pose,dispose(){rig.dispose();scene.dispose()}}
}

test('Blocked sprint keeps every skinned outsole vertex in front of the wall and settles both feet',()=>{
 const rows=[]
 for(const height of heights){
  const a=setup(height,[front]),{w,controls,rig}=a
  try{
   let worst=-Infinity,blocked=0,contact=0,last=0
   for(let tick=1;tick<=90;tick++){
    w.step({forward:1,run:true},1/60)
    a.pose(tick/60)
    let depth=-Infinity
    for(const s of sides){
     let floor=Infinity
     for(const p of controls[s].outsole()){
      depth=Math.max(depth,p.z-1.8)
      floor=Math.min(floor,p.y)
     }
     if(tick>60&&Math.abs(floor)<.003&&rig.motion[s].planted)contact++
    }
    if(depth>worst){worst=depth;last=tick}
    if(depth>0)blocked++
   }
   assert.ok(w.z>1.47&&w.z<1.473&&w.action==='idle')
   rows.push({height,root:w.z,worst,blocked,contact,last})
  }finally{a.dispose()}
 }
 console.log('sprint against wall',JSON.stringify(rows))
 assert.ok(rows.every(r=>r.worst<=.001&&r.blocked===0&&r.contact===60),JSON.stringify(rows))
})
