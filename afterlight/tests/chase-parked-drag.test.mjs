import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {dimensions} from '../src/roma/curb-access.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {Physics} from '../src/sim/physics.ts'
import {wrap} from '../src/sim/walk.ts'

await Physics.init()
const rad=180/Math.PI,dt=1/60
// The car left on frame 7950 was still there on foot, six districts later.
// A fresh view of the map alone would miss the obstruction entirely.
const [width,depth,height]=dimensions.car
const car={x:86.34076898425,z:-229.56806557657,yaw:-1.57116937113,width,depth,height}
const facade={x:100.729677857,z:-226.220000865,width:44.7656443,depth:.14,yaw:3.13622358,height:4.25}
const startX=84.396475861,startZ=-230.920996476
const walk=[
 [84.8555364,-231.37900965],[84.79182415,-231.31544276],[84.72811191,-231.25187588],
 [84.66439966,-231.18830899],[84.60231039,-231.12636138],[84.55054348,-231.07471258],
 [84.51525181,-231.03950144],[84.48755917,-231.01187198],[84.4630498,-230.98741852],
 [84.44114899,-230.96556768],[84.42233199,-230.94679362],[84.40857403,-230.93306704],
 [84.40013957,-230.92465182],[startX,startZ],
]
// Actual touch-move arrival ticks from stamina25, each 460/28 CSS px.
const moves=[49,54,58,62,66,70,74,78,82,86,90,93,97,101,105,109,113,117,121,125,129,133,137,141,144,148,152,156]
const view=(camera,focus)=>Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)

test('a held 460 px drag crosses the parked corner before release, keeping the lens, body and feet clear',t=>{
 const items=[car,facade],physics=new Physics()
 t.after(()=>physics.dispose())
 physics.replace(items)
 const {scale,height}=proportions(baseLook),rig=new ChaseCamera()
 const camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3(),v=new Vector3()
 const p={x:startX,y:0,z:startZ,ground:0,speed:0,yaw:5.496644824}
 const look={yaw:-3.37126466057,pitch:.18}
 for(let tick=22;tick<=49;tick++){
   const [x,z]=walk[tick-22]??[startX,startZ]
   p.speed=tick===22?5.4:Math.hypot(x-p.x,z-p.z)/dt
   p.x=x;p.z=z
   rig.update(camera,focus,p,look,scale,items,dt)
 }
 const start=view(camera,focus)
 assert.ok(Math.abs(start*rad-117.97)<.15)
 const target=start+460*.006
 const old=camera.position.clone(),stats={turn:0,half:0,maxStep:0,maxYaw:0,maxPitch:0,highest:0,release:0}
 let previous=start,release
 for(let tick=50;tick<=208;tick++){
   const count=moves.filter(i=>i<tick).length
   const yaw=start+460*.006*count/28
   const player=Object.freeze({...p})
   rig.update(camera,focus,player,{yaw,pitch:look.pitch},scale,items,dt,tick<=189)
   assert.ok(rig.safe,'unsafe at '+tick)
   const eye=camera.position,bearing=view(camera,focus)
   stats.maxStep=Math.max(stats.maxStep,old.distanceTo(eye))
   stats.maxYaw=Math.max(stats.maxYaw,Math.abs(wrap(bearing-previous))*rad)
   stats.maxPitch=Math.max(stats.maxPitch,Math.asin((eye.y-focus.y)/eye.distanceTo(focus))*rad)
   stats.highest=Math.max(stats.highest,eye.y)
   const clear=point=>assert.ok(physics.sight(eye,point)>=eye.distanceTo(point)-.001,'obstructed at '+tick)
   clear(old);clear(focus)
   for(const side of [-.2,.2])clear(v.set(p.x+Math.cos(p.yaw)*side,.065,p.z-Math.sin(p.yaw)*side))
   for(const ratio of [.01,.51,.83,1.03]){
     v.set(p.x,height*ratio,p.z)
     clear(v);v.project(camera)
     assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.936&&Math.abs(v.z)<=1,'body framing '+tick)
   }
   for(const x of [-1,1])for(const y of [-1,1])clear(v.set(x,y,-1).unproject(camera))
   if(tick===105)stats.half=wrap(bearing-start)*rad
   if(tick===160){stats.turn=wrap(bearing-start)*rad;release=bearing}
   if(release!==undefined)stats.release=Math.max(stats.release,Math.abs(wrap(bearing-release))*rad)
   old.copy(eye);previous=bearing
 }
 t.diagnostic(JSON.stringify(stats))
 assert.ok(stats.half>60,'frozen during touch')
 assert.ok(Math.abs(stats.turn-(target-start)*rad)<1.3,'the requested bearing must arrive before release')
 assert.ok(stats.release<1.3,'queued pan after release')
 assert.ok(stats.maxPitch<64&&stats.highest<3.35,'do not crane up to a vertical shot')
 assert.ok(stats.maxStep<.24&&stats.maxYaw<6.25,'do not jump over the car')
})

// The opposite swipe reaches the parked cars near the end of the gesture.
// A solver which only works after the player lets go misses the last turn.
test('Roma frame 61950, the last leftward sweep over a parking bay arrives before pointerup',t=>{
 const items=[
   {x:41.009872552,z:-6.006234842,width:1.768,depth:4.81,height:1.91,yaw:.331969339},
   {x:43.875633023,z:-5.962994478,width:1.794,depth:4.72,height:1.47,yaw:.324818635},
 ]
 const p=Object.freeze({x:44.757261869,y:0,z:-3.032925387,yaw:17.183968345,ground:0,speed:0})
 const rig=new ChaseCamera(),{scale}=proportions(baseLook)
 const camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const initial=3.7787257903593
 const physics=new Physics()
 t.after(()=>physics.dispose())
 physics.replace(items)
 for(let n=0;n<30;n++)rig.update(camera,focus,p,{yaw:initial,pitch:.18},scale,items,dt)
 const start=view(camera,focus)
 assert.ok(Math.abs(wrap(start-initial))<.001)
 let prior=camera.position.clone(),elevation=0,peak=0
 for(let tick=1;tick<=115;tick++){
   const count=tick<3?0:tick<8?1:Math.min(28,2+Math.floor((tick-8)/4))
   rig.update(camera,focus,p,{yaw:start-460*.006*count/28,pitch:.18},scale,items,dt,tick>=3)
   const eye=camera.position
   assert.ok(rig.safe)
   assert.ok(physics.sight(prior,eye)>=prior.distanceTo(eye)-.001)
   assert.ok(physics.sight(eye,focus)>=eye.distanceTo(focus)-.001)
   const pitch=Math.asin((eye.y-focus.y)/eye.distanceTo(focus))*rad
   if(tick>1)peak=Math.max(peak,Math.abs(pitch-elevation))
   elevation=pitch;prior.copy(eye)
 }
 const turn=wrap(view(camera,focus)-start)*rad
 t.diagnostic(JSON.stringify({turn,peak}))
 assert.ok(Math.abs(turn+460*.006*rad)<1.3)
 assert.ok(peak<4,'a recentered shoulder must not snap the pitch down')
})

test('short, standard and tall walks stay framed on both sides of the roof at 30/60/120 Hz',t=>{
 const items=[car,facade],physics=new Physics()
 t.after(()=>physics.dispose())
 physics.replace(items)
 const p=Object.freeze({x:startX,y:0,z:startZ,ground:0,speed:0,yaw:5.496644824})
 for(const cm of [155,179,198])for(const hz of [30,60,120])
 for(const aspect of [951/585,393/852])for(const side of [1,-1]){
   const {height,scale}=proportions({...baseLook,height:cm}),step=1/hz
   const camera=new PerspectiveCamera(59,aspect,.055,6200),focus=new Vector3(),v=new Vector3()
   const rig=new ChaseCamera(),initial=side*66/rad
   for(let i=0;i<hz;i++)rig.update(camera,focus,p,{yaw:initial,pitch:.18},scale,items,step)
   const start=view(camera,focus),previous=camera.position.clone()
   let last=start
   for(let i=1;i<=hz*3;i++){
     const time=i*step,count=Math.min(28,Math.ceil(time*15-1e-6))
     const yaw=start+side*460*.006*count/28
     rig.update(camera,focus,p,{yaw,pitch:.18},scale,items,step,time<=2.4)
     const eye=camera.position,angle=view(camera,focus)
     assert.ok(rig.safe)
     assert.ok(Math.abs(wrap(angle-last))*hz<9.25,'unbounded turn')
     assert.ok(wrap(angle-last)*side*rad>-.65,'reversed while crossing the roof')
     if(time>=1.89)assert.ok(Math.abs(wrap(angle-yaw))*rad<1.3,'released before reaching requested bearing')
     const clear=pt=>assert.ok(physics.sight(eye,pt)>=eye.distanceTo(pt)-.001)
     clear(previous);clear(focus)
     for(const sign of [-1,1])clear(v.set(p.x+.2*sign*Math.cos(p.yaw),.065,p.z-.2*sign*Math.sin(p.yaw)))
     for(const y of [.01,.51,.83,1.03]){
       v.set(p.x,y*height,p.z)
       clear(v);v.project(camera)
       assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.936&&Math.abs(v.z)<=1)
     }
     previous.copy(eye);last=angle
   }
 }
})

test('an occupied wall at the same corner never becomes a climbable car',t=>{
 const wall={...car,height:12},items=[wall,facade],physics=new Physics()
 t.after(()=>physics.dispose())
 physics.replace(items)
 const p=Object.freeze({x:startX,y:0,z:startZ,ground:0,speed:0,yaw:5.496644824})
 const {scale,height}=proportions(baseLook),rig=new ChaseCamera()
 const camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const low=new Vector3(p.x,.01*height,p.z),high=new Vector3(p.x,1.03*height,p.z)
 rig.update(camera,focus,p,{yaw:Math.PI/2,pitch:.18},scale,items,dt)
 const last=camera.position.clone()
 for(let i=1;i<=120;i++){
   rig.update(camera,focus,p,{yaw:Math.PI/2+1.4*i/120,pitch:.18},scale,items,dt,true)
   const eye=camera.position
   assert.ok(rig.safe)
   assert.ok(Math.asin((eye.y-focus.y)/eye.distanceTo(focus))*rad<43)
   for(const pt of [last,low,high,focus])assert.ok(physics.sight(eye,pt)>=eye.distanceTo(pt)-.001)
   last.copy(eye)
 }
 rig.reset()
 rig.update(camera,focus,p,{yaw:1,pitch:.18},scale,[],dt)
 assert.ok(Math.abs(view(camera,focus)-1)<.001)
})

test('a high-sensitivity flick blocked by a roof keeps its direction after manual speed expires',t=>{
 const items=[car,facade],physics=new Physics()
 t.after(()=>physics.dispose())
 physics.replace(items)
 const rig=new ChaseCamera(),camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const p={x:startX,y:0,z:startZ,ground:0,speed:0,yaw:5.496644824}
 const {scale}=proportions(baseLook)
 rig.update(camera,focus,p,{yaw:117.97/rad,pitch:.18},scale,items,dt)
 const wanted=650*1.35*.006,initial=view(camera,focus),old=camera.position.clone()
 let last=initial,turn=0
 for(let tick=1;tick<=120;tick++){
   const look={yaw:initial+wanted,pitch:.18,dragOrigin:1,visibleYaw:last}
   rig.update(camera,focus,p,look,scale,items,dt,tick<=33)
   assert.ok(rig.safe)
   assert.ok(physics.sight(old,camera.position)+.001>=old.distanceTo(camera.position))
   const bearing=view(camera,focus),step=wrap(bearing-last)
   turn+=step;last=bearing;old.copy(camera.position)
   if(tick===33)assert.ok(wanted-turn>Math.PI,'exercise the half-turn backlog')
   assert.ok(step>-.001&&step<=9.201*dt,'reversed or snapped at '+tick)
 }
 assert.ok(Math.abs(wanted-turn)<.001)
})
