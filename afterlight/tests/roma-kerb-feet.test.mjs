import {test} from 'node:test'
import assert from 'node:assert/strict'
import {KerbSteps} from '../src/render/kerb-step.ts'
const ground=new KerbSteps().ground
import {actor,baseHeight} from './height-fixture.mjs'
import {walkFloor} from '../src/world/walks.ts'
import {Walker} from '../src/sim/walk.ts'
const flat={move:(w,d)=>d}
function cross(height,dir,run,angle=0,startX=45.411){
 const {root,rig:a,controls}=actor(height)
 const w=new Walker(flat,startX,dir>0?-10.56:-6.41)
 w.yaw=(dir>0?0:Math.PI)+angle
 w.followGround(walkFloor(w.x,w.z))
 let min=10,worstGap=0,contact=0,lowest
 const steps=run?43:92
 for(let i=-20;i<steps;i++){
   w.step({forward:i>=0?1:0,yaw:w.yaw,run},1/60)
   w.followGround(walkFloor(w.x,w.z))
   root.position.set(w.x,w.y,w.z)
   root.rotation.y=w.yaw
   a.pose({time:(i+20)/60,speed:w.speed,action:w.action,ground})
   root.updateMatrixWorld(true)
   for(const s of ['L','R']){
     const pts=controls[s].outsole(),f=a.motion[s],low=Math.min(...pts.map(p=>p.y-walkFloor(p.x,p.z)))
     if(low<min)lowest={tick:i,side:s,x:w.x,z:w.z}
     min=Math.min(min,low)
     if(f.planted){worstGap=Math.max(low,worstGap);contact++}
   }
 }
 a.dispose()
 return {min,worstGap,contact,lowest}
}
for(const height of [1.55,baseHeight,1.98])for(const dir of [-1,1])for(const run of [false,true]){
  test('Rua de Roma parking kerb, '+(dir===1?'down':'up')+' '+(run?'running':'walking')+' '+height+' m',()=>{
    for(const angle of [0,.47,-.47,1,-1]){
      const r=cross(height,dir,run,angle)
      assert.ok(r.min>-.01&&r.worstGap<.012&&r.contact>30,JSON.stringify({angle,...r}))
    }
  })
}
