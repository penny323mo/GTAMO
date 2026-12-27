import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
const v={x:0,y:.103,z:0,yaw:Math.PI,width:1.80,length:4.72,speed:0,kind:'car'}
const bus={x:0,y:0,z:5.393,yaw:Math.PI/2,speed:7.8,kind:'bus'}
const clear=[]
const look={yaw:v.yaw,pitch:.18}
function setup(){
 const camera=new PerspectiveCamera(69,385/609,.055,6200)
 const focus=new Vector3(),boom=new MotorCamera()
 const tick=(cars,blocks=clear,dt=1/60,eye=look)=>{
   boom.update(camera,focus,v,eye,blocks,clear,dt,cars)
   assert.ok(boom.safe)
   return camera.position.clone()
 }
 return {camera,focus,boom,tick}
}

test('a low canopy limits the lift without a zoom, a cut or a repeated jump',()=>{
 const {tick,focus}=setup()
 const ceiling=[{x:0,z:6,width:15,depth:6,base:5.65,height:.4,yaw:0}]
 const neutral=tick(clear,ceiling)
 const arm=neutral.distanceTo(focus)
 let prev=neutral,peak=0
 for(let i=0;i<300;i++){
   const p=tick([{...bus,x:-15+7.8*i/60}],ceiling)
   peak=Math.max(peak,p.distanceTo(prev));prev=p
   assert.ok(Math.abs(p.distanceTo(focus)-arm)<1e-6)
   assert.ok(p.y<5.65)
 }
 assert.ok(peak<.20,'largest camera step '+peak)
 assert.ok(prev.distanceTo(neutral)<.01)
})

test('a second road level, parallel lane and vehicles ahead leave the requested orbit alone',()=>{
 const {tick}=setup(),base=tick(clear)
 for(let i=0;i<240;i++){
   const d=i/60*7.8-15
   const eye=tick([{...bus,x:d,z:-6},{...bus,x:d,y:4.7},{...bus,z:d,x:3.43,yaw:0},{...bus,x:d+62}])
   assert.ok(eye.distanceTo(base)<1e-6)
 }
})

test('assisted arc stays clear at different frame cadences, keeps the orbit and releases after the pass',()=>{
 for(const fps of [15,24,30,60,120]){
  const {camera,tick,focus,boom}=setup(),dt=1/fps
  const initial=tick(clear),arm=initial.distanceTo(focus)
  let prev=initial,count=0
  for(let i=0;i<=5*fps;i++){
   const x=i*dt*7.8-15
   const p=tick([{...bus,x}],clear,dt)
   assert.ok(Math.abs(p.distanceTo(focus)-arm)<.0001)
   assert.ok(p.distanceTo(prev)<arm*1.28*dt)
   assert.ok(Math.abs(p.x-v.x)<.0001&&p.z>v.z)
   if(Math.abs(x)<4.65){
    const near=5.393-1.202
    const over=.51+v.y+(p.y-(.51+v.y))*(near-v.length/2)/(p.z-v.length/2)
    assert.ok(over>3.09,'tail obscured at '+fps+' Hz')
    count++
   }
   prev=p
  }
  assert.ok(count>=Math.floor(fps*1.1))
  assert.ok(prev.distanceTo(initial)<.001)
  boom.reset()
  tick([bus],clear,dt)
  for(let i=0;i<4*fps;i++){
   const yaw=Math.PI+i*dt*Math.PI/2
   tick([bus],clear,dt,{yaw,pitch:.18})
   const angle=Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)-yaw
   assert.ok(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.001)
  }
  boom.reset()
  assert.ok(tick(clear).distanceTo(initial)<.001)
 }
})

test('a bus lift must not jump when manual pitch changes near an overhead beam',()=>{
 const {tick}=setup(),beam=[{x:0,z:6,width:15,depth:6,base:5.65,height:.4,yaw:0}]
 let prev=tick(clear,beam),max=0
 for(let i=0;i<135;i++){
   const pitch=.18+Math.max(0,Math.min(1,(i-42)/60))*.09
   const p=tick([bus],beam,1/60,{...look,pitch})
   max=Math.max(max,p.distanceTo(prev))
   prev=p
 }
 assert.ok(max<.27,'manual movement jump '+max)
})

test('a convoy moving at one speed does not get a false closing-distance lift',()=>{
 const {camera,focus,boom}=setup()
 const moving={...v,speed:7.8}
 const trailing={...bus,yaw:v.yaw,z:14.2}
 const step=cars=>boom.update(camera,focus,moving,look,clear,clear,1/60,cars)
 step(clear)
 const base=camera.position.clone()
 for(let i=0;i<60;i++){
  moving.z-=.13;trailing.z-=.13
  step([trailing])
  assert.ok(Math.abs(camera.position.y-base.y)<1e-6,'unchanged convoy gap raised the camera')
 }
})
