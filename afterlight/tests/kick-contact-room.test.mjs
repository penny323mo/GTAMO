import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()

function trial({height=baseHeight,gap=1.75,rise=0,wall,appears=0,change}={}){
 const physics=new Physics(),p={x:0,y:0,z:0,yaw:0}
 const n={x:0,y:rise,z:gap,visible:true,id:41,variant:1,yaw:Math.PI}
 const {rig,root,controls}=actor(height),overlay=createEncounterPose(rig)
 const game=createEncounters({physics,kickScale:()=>root.scale.y})
 const damage=[],contact=[],heights=[],crossed=[]
 let last,peak=0
 try{
  for(let tick=0;tick<48;tick++){
   if(wall&&tick===appears)physics.replace([wall])
   change?.(n,tick)
   game.step(1/60,p,[n],{kick:tick===0})
   const pose=game.playerPose
   root.rotation.y=game.turns.hero??0
   rig.pose({time:tick/60,speed:0,action:'idle'})
   overlay.apply(1/60,pose)
   root.updateMatrixWorld(true)
   const a=controls.L.outsole(),b=controls.R.outsole()
   if(wall&&tick>=appears){
     const vertices=[...a,...b]
     if(vertices.some(q=>Math.abs(q.x-wall.x)<wall.width/2&&Math.abs(q.z-wall.z)<wall.depth/2&&
       q.y>wall.base&&q.y<wall.base+wall.height))crossed.push(tick)
   }
   const current=[controls.R.sole(),controls.L.sole()]
   if(last)peak=Math.max(peak,...current.map((point,i)=>point.distanceTo(last[i])))
   last=current
   if(pose?.contact)contact.push(tick)
   if(game.impactFrame&&game.hud.impact?.kind==='kick'){
     damage.push([tick,game.hud.impact.damage])
     heights.push(Math.max(...b.map(q=>q.y))-n.y)
   }
  }
  return {damage,contact,heights,crossed,peak}
 }finally{physics.dispose();rig.dispose()}
}

test('A thin barrier at the contact height or across the advancing shoe blocks the attack even when the old 87 cm ray is clear',()=>{
 const band={x:0,z:1.28,base:.901,width:.86,depth:.17,height:.29,yaw:0}
 const step={x:.12,z:.48,base:.15,width:.42,depth:.14,height:.43,yaw:0}
 for(const wall of [band,step])for(const appears of [0,5,16]){
   const row=trial({wall,appears,height:1.55})
   const why=JSON.stringify({wall,appears,...row})
   assert.equal(row.damage.length,0,why)
   assert.equal(row.crossed.length,0,why)
   assert.ok(row.contact.every(t=>t<appears),why)
 }
})

test('A step or small incline can be reached, but a waist above the full leg extension cannot cause remote damage',()=>{
 for(const height of [1.55,baseHeight,1.98])for(const rise of [-.105,.105]){
   const row=trial({height,rise})
   assert.deepEqual(row.damage,[[17,22]],JSON.stringify({rise,height,...row}))
   assert.ok(row.heights[0]>=.884&&row.heights[0]<1.19)
 }
 for(const height of [1.55,baseHeight]){
   const row=trial({height,rise:.752})
   assert.deepEqual(row.damage,[],JSON.stringify(row))
 }
 const beyond=trial({gap:1.791})
 assert.deepEqual(beyond.damage,[])
})

test('A resident leaving before contact does not drag the planted shoe or snap the body back into place',()=>{
 for(const height of [1.55,baseHeight,1.98]){
   const row=trial({height,change:(n,t)=>{if(t===15)n.z=2.1}})
   assert.equal(row.damage.length,0)
   assert.ok(row.contact.every(t=>t<15))
   assert.ok(row.peak<.31,JSON.stringify({height,...row}))
 }
})
