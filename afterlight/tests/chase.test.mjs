import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'
import {baseLook,limits,proportions} from '../src/actors/appearance.ts'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {createSchool} from '../src/roma/school.ts'
import {createFurnishings,romaCurb} from '../src/roma/furnish.ts'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'

const dt=1/60,focus=new Vector3(),point=new Vector3(),ndc=new Vector3()
const layouts=[[1280,720],[390,844],[844,390]]
const cameraFor=([w,h])=>new PerspectiveCamera(w/h<.78?69:w/h>1.85?56:59,w/h,.055,650)
const extent=i=>({...baseLook,...Object.fromEntries(Object.entries(limits).map(([k,range])=>[k,range[i]]))})
const people=[baseLook,extent(0),extent(1)].map(proportions)

test('free orbit follows the shortest arc at 30, 60 and 120 Hz without steering the walker',()=>{
 const target=Object.freeze({x:4,y:.105,z:-2,ground:.105,yaw:.12}),solids=[]
 for(const hz of [30,60,120]){
  const c=cameraFor(layouts[0]),rig=new ChaseCamera()
  const tick=yaw=>rig.update(c,focus,target,Object.freeze({yaw,pitch:.087}),1,solids,1/hz)
  tick(Math.PI/2)
  assert.ok(Math.abs(c.position.distanceTo(focus)-3.88)<1e-6)
  assert.ok(focus.distanceTo(new Vector3(4,1.365,-1.61))<1e-6)
  let total=0
  for(let i=0;i<hz;i++){
   const prev=rig.yaw
   tick(-Math.PI/2)
   const angle=Math.abs(wrap(rig.yaw-prev))
   assert.ok(angle<=2*Math.PI/hz+.00001)
   total+=angle
  }
  assert.ok(Math.abs(total-Math.PI)<.0001)
  assert.ok(Math.abs(wrap(rig.yaw+Math.PI/2))<.0001)
  rig.reset()
  tick(Math.PI-.02);tick(-Math.PI+.02)
  assert.ok(Math.abs(wrap(rig.yaw-Math.PI-.02))<.0001)
 }
})

// Independent reference checks use actual Rapier casts and Three.js projection.
function visible(p,physics,c,height){
 for(const ratio of [.01,.51,.83,1.03]){
  point.set(p.x,p.y+ratio*height,p.z)
  ndc.copy(point).project(c)
  assert.ok(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<.936&&Math.abs(ndc.z)<=1,'body out of frame')
  assert.ok(physics.sight(c.position,point)>=c.position.distanceTo(point)-.02,'body occluded')
 }
 for(const x of [-1,1])for(const y of [-1,1]){
  point.set(x,y,-1).unproject(c)
  assert.ok(physics.sight(c.position,point)>=c.position.distanceTo(point)-.0001,'near plane in obstacle')
 }
}

test('two Roma gates, three heights and three viewports retain full-body framing through a 180° reversal',async()=>{
 const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
 const groups=[createHangKei(buildings),createSchool(buildings),createFurnishings(buildings),createParked(romaParking(romaCurb))]
 await Physics.init()
 const physics=new Physics(),p=new Walker(physics,0,0)
 const solids=groups.flatMap(g=>g.colliders)
 try{
  physics.replace(solids)
  let frames=0
  for(const x of [61.54,79.087])for(const {height,scale,radius} of people)for(const size of layouts){
   const camera=cameraFor(size),rig=new ChaseCamera(),fresh=new ChaseCamera(),cold=cameraFor(size)
   physics.sizePerson(height,radius)
   p.place(x,-1.5,0);p.yaw=Math.PI
   const tick=yaw=>{
    const input=Object.freeze({yaw,pitch:.087,run:true,forward:1})
    p.step(input,dt)
    p.ground=p.z<romaCurb(p.x,'north')||p.z>romaCurb(p.x,'south')?.105:0
    const heading=p.yaw
    const from=camera.position.clone(),prev=rig.yaw
    rig.update(camera,focus,p,input,scale,solids,dt)
    assert.equal(p.yaw,heading)
    assert.ok(rig.safe)
    visible(p,physics,camera,height)
    assert.ok(camera.position.distanceTo(focus)>1.6)
    if(yaw===0){
     assert.ok(Math.abs(wrap(rig.yaw-prev))<=2*Math.PI*dt+.00001,'instant camera swivel')
     assert.ok(physics.sight(from,camera.position)>=from.distanceTo(camera.position)-.0001,'tunnelled through wall')
     fresh.reset()
     fresh.update(cold,focus,p,input,scale,solids,dt)
     assert.ok(fresh.safe)
     visible(p,physics,cold,height)
     frames++
    }
   }
   for(let i=0;i<165;i++)tick(Math.PI)
   assert.ok(p.z< -13)
   for(let i=0;i<195&&p.z< -1.5;i++)tick(0)
   assert.ok(p.z>=-1.5)
   assert.ok(Math.abs(wrap(rig.yaw))<.01,'did not recover requested bearing')
  }
  assert.equal(frames,2886)
 }finally{physics.dispose();for(const g of groups)g.dispose()}
})

test('slipping past a parked van, car or scooter keeps the lens out of the player and settles without oscillation',async()=>{
 const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
 const fleet=romaParking(romaCurb)
 const groups=[createHangKei(buildings),createSchool(buildings),createFurnishings(buildings),createParked(fleet)]
 await Physics.init()
 const physics=new Physics(),p=new Walker(physics,0,0)
 const solids=groups.flatMap(g=>g.colliders)
 try{
  physics.replace(solids)
  let trials=0
  for(const seed of [6603,6803,7003,7004])for(const {height,scale,radius} of people)for(const dims of layouts){
   const car=fleet.find(item=>item.seed===seed)
   const north=car.z<0,yaw=north?0:Math.PI,back=north?Math.PI:0
   const start=north?-10.56:6.003+(car.x-11)*.279/115
   const c=cameraFor(dims),rig=new ChaseCamera()
   physics.sizePerson(height,radius)
   p.place(car.x,start,.105);p.yaw=yaw
   let previousArm
   const frame=(yaw,moving)=>{
    if(moving){
     p.step({yaw,run:true,forward:1},dt)
     p.ground=p.z<romaCurb(p.x,'north')||p.z>romaCurb(p.x,'south')?.105:0
    }
    const from=c.position.clone(),prior=rig.yaw
    const snapshot=[p.x,p.y,p.z,p.yaw,p.speed]
    rig.update(c,focus,p,{yaw,pitch:.087},scale,solids,dt)
    assert.deepEqual([p.x,p.y,p.z,p.yaw,p.speed],snapshot)
    assert.ok(rig.safe)
    visible(p,physics,c,height)
    const d=c.position.distanceTo(focus)
    assert.ok(d>1.6)
    if(previousArm!==undefined){
     assert.ok(Math.abs(d-previousArm)<=7*dt+.00001,'lens jump')
     assert.ok(Math.abs(wrap(rig.yaw-prior))<=2*Math.PI*dt+.00001,'instant camera swivel')
     assert.ok(physics.sight(from,c.position)>=from.distanceTo(c.position)-.0001,'wall between frames')
    }
    previousArm=d
   }
   for(let i=0;i<80;i++){frame(yaw,true);if(i>8&&p.speed<.08)break}
   if(seed===6603&&height===1.79){
    // This low canopy is not in Rapier. A high orbit can disappear in its leaves.
    assert.ok(c.position.y<2.55,'eye rose into the canopy')
   }
   for(let i=0;i<90;i++){frame(back,true);if((p.z-start)*(north?-1:1)>=0)break}
   for(let i=0;i<80;i++)frame(back,false)
   const settled=c.position.clone()
   for(let i=0;i<10;i++)frame(back,false)
   assert.ok(c.position.distanceTo(settled)<.001,'camera drifts while held')
   trials++
  }
  assert.equal(trials,36)
 }finally{physics.dispose();for(const g of groups)g.dispose()}
})

test('a replaced district cannot leave the eye trapped in a new wall',()=>{
 const c=cameraFor(layouts[1]),rig=new ChaseCamera()
 const target={x:0,y:0,z:0,ground:0},look={yaw:0,pitch:.087}
 rig.update(c,focus,target,look,1,[],dt)
 const old=c.position.clone()
 const wall=[{x:old.x,z:old.z,width:8,depth:.65,height:4,yaw:0}]
 rig.update(c,focus,target,look,1,wall,dt)
 assert.ok(rig.safe&&c.position.z>old.z+.45)
 for(let i=0;i<90;i++)rig.update(c,focus,target,look,1,[],dt)
 assert.ok(rig.safe&&Math.abs(c.position.distanceTo(focus)-4.3)<1e-6)
})
