import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,ShaderLib,Vector3,Vector4} from 'three'
import {StreetLife} from '../src/life/street-life.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {createVehicle} from '../src/actors/vehicle.ts'
const empty=[]
const car=()=>({x:0,y:0,z:0,yaw:0,speed:2.56,width:1.794,length:4.72,kind:'car'})
const bike=()=>({kind:'bike',id:12,x:1.3,y:0,z:-10,yaw:-.09,speed:8.9,steer:.44,distance:0})
const setup=()=>({v:car(),b:bike(),camera:new PerspectiveCamera(59,951/585,.055,6200),rig:new MotorCamera(),aim:new Vector3(),ray:new Vector3()})

test('a fast scooter converging behind the player never lifts a straight saloon boom',t=>{
 for(const hz of [30,60,120])for(const sign of [-1,1]){
  const {v,b,camera,rig,aim,ray}=setup()
  b.x*=sign;b.yaw*=sign
  let low=Infinity,hi=-Infinity,frames=0
  for(let j=0;j<1.5*hz;j++){
   v.z+=v.speed/hz;b.x+=Math.sin(b.yaw)*b.speed/hz;b.z+=Math.cos(b.yaw)*b.speed/hz
   // Stop at the physical tyre/equipment clearance, before interpenetration.
   if(v.z-b.z<3.5)break
   rig.follow(camera,aim,v,empty,empty,1/hz,[b]);camera.getWorldDirection(ray)
   assert.ok(rig.safe&&Math.abs(ray.x)<1e-6&&ray.z>0)
   const a=-Math.asin(ray.y)
   low=Math.min(low,a);hi=Math.max(hi,a);frames++
  }
  t.diagnostic(JSON.stringify({hz,sign,low,hi,frames}))
  assert.ok(frames>hz*.95&&hi-low<.012&&hi<.25,'a passing rider pitched the whole view')
 }
})

function shader(m){
 const {vertexShader,fragmentShader}=m.isMeshBasicMaterial?ShaderLib.basic:ShaderLib.standard
 const source={vertexShader,fragmentShader,uniforms:{}}
 m.onBeforeCompile(source,{})
 return source
}

test('the clip plane follows the real bumper, not roadside actors or a stale camera',t=>{
 const {v,b,camera,rig,aim}=setup()
 const life=new StreetLife(new Scene(),empty),original=createVehicle('bike',0xf3ca72)
 t.after(()=>{life.dispose();original.dispose()})
 const paint=original.root.getObjectByName('body').material
 const before=paint.onBeforeCompile
 b.z=-3.67;b.x=.53
 life.traffic={people:[],cars:[b]}
 const render=offset=>{
  rig.follow(camera,aim,v,empty,empty,1/60,[b],offset)
  life.draw(camera,3,.6)
 }
 render()
 const body=life.root.getObjectByName('body'),helmet=life.root.getObjectByName('helmet')
 assert.ok(body&&helmet)
 const m=body.material,slots=[]
 life.root.traverse(o=>{if(o.isMesh)slots.push(o.material)})
 assert.notEqual(m,paint)
 assert.equal(paint.onBeforeCompile,before)
 assert.ok(slots.length>=5)
 const plane=shader(m).uniforms.toBumper.value
 for(const a of slots){
  const source=shader(a)
  assert.ok(source.vertexShader.includes('scooterView=mvPosition.xyz'))
  assert.ok(source.fragmentShader.includes('discard'))
  assert.equal(source.uniforms.toBumper.value,plane)
 }
 const project=(x,y,z)=>new Vector4(x,y,z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(plane)
 const tail=project(0,.82,-v.length/2)
 assert.ok(Math.abs(tail.z)<1e-6&&Math.abs(tail.y-.82)<1e-6&&plane.elements[14]<0)
 const helmetPoint=project(b.x,1.64,b.z)
 assert.ok(helmetPoint.z<0&&helmetPoint.z>plane.elements[14])
 // An oncoming bike or a rider beside the door stays beyond the test.
 assert.ok(project(0,1.4,4).z>0&&project(1.25,1.4,-1).z>0)
 assert.equal(rig.safe,true)
 const version=m.version
 for(let i=0;i<15;i++)render()
 assert.equal(body.material,m);assert.equal(m.version,version)
 // Board and exit animators can take over the same Three camera.
 camera.position.x+=1;camera.updateMatrixWorld(true);life.draw(camera,3.1,.6)
 assert.equal(plane.elements[14],0)
 render();assert.ok(plane.elements[14]<0)
 render({yaw:1.2,pitch:0});assert.equal(plane.elements[14],0)
 v.speed=-1.8;render();assert.equal(plane.elements[14],0)
 v.speed=2.56;render();assert.ok(plane.elements[14]<0)
 rig.reset();assert.equal(plane.elements[14],0)
 let freed=0
 for(const a of slots)a.addEventListener('dispose',()=>freed++)
 b.x=0;b.z=30;life.draw(camera,4,.3)
 assert.equal(freed,slots.length)
 assert.equal(body.material,paint)
 b.z=-3.7;render()
 assert.notEqual(body.material,paint)
 const current=body.material
 const claimed=life.root.getObjectByName('bike')
 assert.ok(claimed)
 let removed=0
 current.addEventListener('dispose',()=>removed++)
 life.traffic.cars=[];life.draw(camera,5,.3)
 assert.equal(removed,1)
 assert.equal(paint.onBeforeCompile,before)
})

test('the rear aperture follows a rotated, translated chassis and does not affect a second camera',async t=>{
 const {TSL}=await import('three/webgpu')
 const {rearScreen}=await import('../src/render/rear-screen.ts')
 const {v,camera,rig,aim}=setup(),other=camera.clone()
 const request=createVehicle('bike'),s=rearScreen(camera,TSL),root=request.root
 const material=root.getObjectByName('body').material
 const handle=s.attach(root)
 t.after(()=>{handle.release();request.dispose()})
 const local=root.getObjectByName('body').material
 assert.ok(local.maskNode?.isNode&&local.maskShadowNode?.isNode)
 assert.notEqual(local.maskNode,local.maskShadowNode)
 assert.equal(material.maskNode,undefined)
 const gl=rearScreen(other).attach(root)
 t.after(()=>gl.release())
 const plane=shader(root.getObjectByName('body').material).uniforms.toBumper.value
 v.x=42;v.y=3.4;v.z=-112;v.yaw=1.3
 rig.follow(other,aim,v,empty,empty,1/60,[bike()])
 const tail=new Vector4(v.x-v.length*.5*Math.sin(v.yaw),v.y+.8,v.z-v.length*.5*Math.cos(v.yaw),1)
 tail.applyMatrix4(other.matrixWorldInverse).applyMatrix4(plane)
 assert.ok(Math.abs(tail.x)+Math.abs(tail.y-.8)+Math.abs(tail.z)<1e-6)
 rig.follow(camera,aim,v,empty,empty,1/60,[bike()])
 assert.equal(plane.elements[14],0)
 gl.release();handle.release()
 assert.equal(root.getObjectByName('body').material,material)
})

test('a scooter cannot displace the wall-safe eye, even while the arm is extending',()=>{
 const {v,b,camera,rig,aim}=setup()
 const control=new MotorCamera(),desired=camera.clone()
 const wall=[{x:1,z:-5.45,width:22,depth:.55,height:8,base:0,yaw:0}]
 b.z=-3.85;b.x=.6
 let last=0
 for(let i=0;i<120;i++){
  v.z+=v.speed/60;b.z+=v.speed/60
  control.follow(desired,aim,v,wall,empty,1/60,empty)
  rig.follow(camera,aim,v,wall,empty,1/60,[b])
  assert.ok(rig.safe&&control.safe&&camera.position.z>-5.175)
  assert.ok(camera.position.distanceTo(desired.position)<1e-6)
  last=camera.position.distanceTo(aim)
 }
 assert.ok(last>8)
})

test('crossing and oncoming riders retain the roof sweep and the whole helmet',t=>{
 const {v,b,camera,rig,aim,ray}=setup()
 const life=new StreetLife(new Scene(),empty)
 t.after(()=>life.dispose())
 Object.assign(b,{x:.5,z:-4,speed:0})
 life.traffic={people:[],cars:[b]}
 function draw(yaw){
  b.yaw=yaw
  for(let i=0;i<40;i++)rig.follow(camera,aim,v,empty,empty,1/60,[b])
  camera.getWorldDirection(ray)
  life.draw(camera,1,.4)
  const helmet=life.root.getObjectByName('helmet')
  assert.ok(helmet?.isMesh)
  const active=shader(helmet.material).uniforms.toBumper
  return {pitch:-Math.asin(ray.y),masked:!!active&&active.value.elements[14]<0,material:helmet.material}
 }
 const direct=draw(0)
 assert.ok(direct.masked&&direct.pitch<.25)
 for(const turn of [Math.PI/2,-Math.PI/2,Math.PI]){
  const across=draw(turn)
  t.diagnostic(JSON.stringify({turn,pitch:across.pitch,masked:across.masked}))
  assert.ok(!across.masked,'a crossing rider lost their silhouette')
  assert.ok(across.pitch>.36,'the shoulder camera did not clear the crossing rider')
  assert.equal(draw(0).material,direct.material,'do not reallocate the mask when heading changes')
 }
})

test('turning out of the following lane restores the complete rider without a pitch cliff',t=>{
 const {v,b,camera,rig,aim,ray}=setup(),life=new StreetLife(new Scene(),empty)
 t.after(()=>life.dispose())
 life.traffic={people:[],cars:[b]}
 b.z=-4
 for(const sign of [-1,1])for(const speed of [8.9,0]){
  b.x=sign*.5;b.speed=speed
  let step=0,prior,minimum=Infinity,masked=0
  for(let i=0;i<=60;i++){
   // Cold starts reveal changes in the actual target hidden by the arm's
   // rate limiter. Sweep both sides of the old .49/.50 rad boundary.
   b.yaw=sign*i/100
   rig.reset();rig.follow(camera,aim,v,empty,empty,1/60,[b])
   const pitch=-Math.asin(camera.getWorldDirection(ray).y)
   assert.ok(rig.safe&&Math.abs(ray.x)<1e-6)
   if(i<=15)assert.ok(pitch<.25)
   if(prior!==undefined)step=Math.max(step,Math.abs(pitch-prior))
   prior=pitch
   life.draw(camera,i/60,.4)
   const helmet=life.root.getObjectByName('helmet')
   assert.ok(helmet?.isMesh)
   if(i>=38){
    minimum=Math.min(minimum,pitch)
    if(shader(helmet.material).uniforms.toBumper)masked++
   }
  }
  t.diagnostic(JSON.stringify({sign,speed,step,minimum,masked}))
  assert.ok(step<.055,'a .01 rad heading change cut to a different camera height')
  assert.equal(masked,0,'a diagonal rider was still cut out at the bumper')
  assert.ok(minimum>.36,'lost the roof sweep for diagonal traffic')
 }
})

test('each scooter has its own smooth fade as its lateral speed changes',t=>{
 const {v,b,camera,rig,aim}=setup(),life=new StreetLife(new Scene(),empty)
 t.after(()=>life.dispose())
 Object.assign(b,{x:.5,z:-4,yaw:.22,speed:3})
 const other={...b,id:13,x:-.5,yaw:-b.yaw}
 life.traffic={people:[],cars:[b,other]}
 const fade=id=>{
  const vehicle=life.root.children.find(o=>o.userData.role==='traffic-vehicle'&&o.userData.id===id)
  const uniform=shader(vehicle.getObjectByName('helmet').material).uniforms
  return uniform.toBumper?(uniform.rearFade?.value??1):0
 }
 let prior,slow
 for(let i=0;i<=68;i++){
  other.speed=3+i*.25
  rig.follow(camera,aim,v,empty,empty,1/60,[b,other])
  life.draw(camera,i/60,.4)
  slow??=fade(b.id)
  assert.equal(fade(b.id),slow)
  const fast=fade(other.id)
  if(prior!==undefined)assert.ok(fast<=prior&&prior-fast<.055,'a speed increment popped the helmet material')
  prior=fast
 }
 assert.ok(slow>.5&&slow<1)
 assert.equal(prior,0,'a fast diagonal scooter was treated as a follower')
})

test('a turning rider honours the rise and release rates without weakening a second hazard',()=>{
 for(const hz of [30,60,120]){
  const {v,b,camera,rig,aim,ray}=setup()
  Object.assign(b,{x:.5,z:-4})
  let prior
  for(let i=0;i<=4*hz;i++){
   b.yaw=.6*Math.max(0,Math.min(1,i/hz,3-i/hz))
   rig.follow(camera,aim,v,empty,empty,1/hz,[b])
   const pitch=-Math.asin(camera.getWorldDirection(ray).y)
   assert.ok(rig.safe&&Math.abs(ray.x)<1e-6)
   if(prior!==undefined){
    const rate=(pitch-prior)*hz
    assert.ok(rate>=-.75&&rate<=1.28,'a turning rider snapped the boom')
   }
   if(i===2*hz)assert.ok(pitch>.6)
   prior=pitch
  }
  assert.ok(prior<.24)
  b.yaw=.24
  const crossing={...b,id:13,yaw:Math.PI/2}
  const pitch=cars=>{
   rig.reset();rig.follow(camera,aim,v,empty,empty,1/hz,cars)
   return -Math.asin(camera.getWorldDirection(ray).y)
  }
  const needed=pitch([crossing])
  assert.ok(needed>.5)
  assert.equal(pitch([b,crossing]),needed)
  assert.equal(pitch([crossing,b]),needed)
 }
})
