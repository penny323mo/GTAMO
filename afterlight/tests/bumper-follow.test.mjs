import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Mesh,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'

const clear=[]
function rig(){
 const camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3(),lens=new MotorCamera()
 const car={x:0,y:0,z:0,yaw:0,speed:0,length:4.72,width:1.794,kind:'car'}
 function tick(dt,traffic=clear){
  lens.follow(camera,focus,car,clear,clear,dt,traffic)
  assert.ok(lens.safe)
  assert.ok(Math.abs(Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)-car.yaw)<1e-6)
  return camera.position.y
 }
 return {car,camera,focus,tick}
}

test('a motorcycle following in stop-and-go traffic clears the tail without pumping the camera',t=>{
 for(const hz of [30,60,120]){
  const {car,camera,tick}=rig(),dt=1/hz
  const bike={kind:'bike',x:.37,z:-5.24,y:0,yaw:0,speed:2.56}
  const traffic=[bike]
  let high=0,low=Infinity,min=Infinity,step=0,last
  for(let i=0;i<4*hz;i++){
   car.speed=2.56+.78*Math.sin(2*Math.PI*i/(.47*hz))
   car.z+=car.speed*dt;bike.z+=bike.speed*dt
   const y=tick(dt,traffic)
   high=Math.max(high,y);low=Math.min(low,y)
   if(last!==undefined)step=Math.max(step,Math.abs(y-last)*hz)
   last=y
   // Clearance above the front of the rider's helmet on a sightline from
   // the tail lamp to the eye. The front tyre is lower and farther ahead.
   const tail=car.z-car.length/2
   const above=z=>.5+(y-.5)*(tail-z)/(tail-camera.position.z)
   min=Math.min(min,above(bike.z+.22)-1.84,above(bike.z+.74)-1.31)
  }
  t.diagnostic(JSON.stringify({hz,high,low,step,min}))
  assert.ok(min>.025)
  assert.ok(high<4.2&&high-low<.24&&step<1.6)
 }
})

test('a slow rebound after a collision never starts a parking manoeuvre',()=>{
 const {car,camera,focus,tick}=rig(),dt=1/60
 tick(dt)
 const aim=focus.y,neutral=camera.position.distanceTo(focus)
 for(const speed of [21.05,14.15,13.06,9.03,6.36,4.74,3.67,3.08,.68,.35,.115]){car.speed=speed;tick(dt)}
 let arm=camera.position.distanceTo(focus)
 for(const speed of [-.077,-.129,-.151,-.159,-.167,-.174,-.179,-.181,-.179,-.162,0,0,0,0,0,0]){
  car.speed=speed
  tick(dt)
  assert.equal(focus.y,aim)
  assert.ok(camera.position.distanceTo(focus)<=arm+1e-6)
  arm=camera.position.distanceTo(focus)
 }
 assert.ok(Math.abs(arm-neutral)<1e-6)
})

test('braking out of reverse keeps the bumper in shot and settles without a vertical cut',t=>{
 for(const hz of [30,60,120]){
  const {car,camera,focus,tick}=rig(),dt=1/hz,p=new Vector3()
  tick(dt)
  const start=camera.position.clone()
  let prior,vertical=0,aimRate=0,priorAim=focus.y,behind=Infinity
  for(let i=1;i<=3*hz;i++){
   const time=i*dt
   car.speed=-Math.max(0,Math.min(3.4*time,2.49,7.5*(1.79-time)))
   car.z+=car.speed*dt
   tick(dt)
   const y=p.set(0,.5,car.z-car.length/2).project(camera).y
   if(prior!==undefined)vertical=Math.max(vertical,Math.abs(y-prior)*hz)
   prior=y
   aimRate=Math.max(aimRate,Math.abs(focus.y-priorAim)*hz)
   priorAim=focus.y
   if(time>=1&&time<=1.4)behind=Math.min(behind,p.set(0,0,car.z-car.length/2-3).project(camera).y)
  }
  t.diagnostic(JSON.stringify({hz,vertical,aimRate,behind}))
  assert.ok(behind>-.80&&vertical<.66&&aimRate<2.3)
  assert.ok(camera.position.distanceTo(start.setZ(start.z+car.z))<.01)
 }
})

test('a glancing Roma crash can reverse under the actual leaves without hiding either tail lamp',async t=>{
 const {setup}=await import('./hail-world.mjs')
 const {zone,waterfront,close}=setup()
 t.after(close)
 const {furnish,cameraBounds,parked}=waterfront.roma
 const car={...parked.take(6601).target,kind:'car',yaw:1.99553,speed:0}
 const lens=new MotorCamera(),camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const at=new Matrix4(),near=new Vector3(80,3.8,3),trees=[],ray=new Raycaster(),tip=new Vector3()
 furnish.update(near,0,0)
 for(const part of furnish.children.filter(m=>m.visible&&m.name.startsWith('roma:foliage:'))){
  for(let i=0;i<part.count;i++){
   part.getMatrixAt(i,at)
   if(tip.setFromMatrixPosition(at).distanceTo(near)>14)continue
   const mesh=new Mesh(part.geometry,part.material)
   mesh.matrixWorld.copy(at)
   trees.push(mesh)
  }
 }
 assert.ok(trees.length>6)
 // Measured at 100 ms intervals from the last still frame through braking.
 const samples=[[89.148,0],[89.148,-.01],[89.148,-.185],[89.148,-.469],
  [89.099,-.789],[89.01,-1.122],[88.89,-1.458],[88.739,-1.796],[88.557,-2.134],
  [88.348,-2.38],[88.126,-2.456],[87.901,-2.478],[87.675,-2.485],[87.449,-2.487],
  [87.222,-2.487],[86.995,-2.487],[86.769,-2.488],[86.542,-2.488],[86.322,-2.189],
  [86.165,-1.423],[86.072,-.727],[86.044,0]]
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw),last=new Vector3()
 let hits=0,peak=0
 for(let i=1;i<samples.length;i++)for(let j=1;j<=6;j++){
  const [x,u]=samples[i-1],[next,v]=samples[i]
  car.x=x+(next-x)*j/6
  car.z=-1.29346+(car.x-89.148)*c/s
  car.speed=u+(v-u)*j/6
  lens.follow(camera,focus,car,zone.obstacles,cameraBounds,1/60)
  assert.ok(lens.safe)
  if(i>1||j>1)peak=Math.max(peak,last.distanceTo(camera.position))
  last.copy(camera.position)
  for(const w of [-.78,0,.78])for(const h of [.5,1.05,1.46]){
   tip.set(car.x+w*c-car.length*.5*s,h,car.z-w*s-car.length*.5*c)
   ray.far=camera.position.distanceTo(tip)-.02;ray.near=camera.near
   ray.set(camera.position,tip.sub(camera.position).normalize())
   if(ray.intersectObjects(trees,false).length)hits++
  }
 }
 t.diagnostic(JSON.stringify({hits,peak}))
 assert.equal(hits,0)
 assert.ok(peak<.145)
})
