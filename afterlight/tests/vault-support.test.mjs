import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {vaultPlan,vaultAt} from '../src/sim/vault-arc.ts'
import {Physics} from '../src/sim/physics.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {setup} from './hail-world.mjs'

const {physics,zone,close}=setup(),{scale,radius}=proportions(baseLook)
const median=zone.obstacles.find(o=>o.vault&&Math.abs(o.x+5.053)<.01&&Math.abs(o.z+8.75)<.01)
assert.ok(median&&median.width===2.61)
test.after(close)
for(const hz of [30,60,120])for(const side of [-1,1])test('Rua de Roma crossing island is cleared before descending '+side+' at '+hz+' Hz',t=>{
 const dt=1/hz,cam=new PerspectiveCamera(59,951/585,.055,6200),chase=new ChaseCamera(),focus=new Vector3()
 const west=side<0,end=west?-6.73:-3.38,yaw=side*Math.PI/2
 const x=west?-2.684:-6.689,z=west?-10.56:-10.53
 const p=new Walker(physics,x,z)
 const look={yaw:west?2.698796326795:1.366796326795,pitch:.087}
 p.yaw=yaw
 // Process the near-side launch from the recorded location. The
 // physical simulation owns all movement once the test starts.
 let top=0,rate=0,jump=0,unsafe=0,overlap=0,inset=0,drop=0,landed=false
 const eye=new Vector3()
 chase.update(cam,focus,p,look,scale,zone.obstacles,dt)
 for(let i=0;i<hz*2;i++){
   const prev=p.x,h=p.y
   eye.copy(cam.position)
   p.step({yaw,forward:1,jump:i===0,run:west,groundResponse:'capture'},dt)
   if(i===0)assert.equal(p.action,'vault')
   chase.update(cam,focus,p,look,scale,zone.obstacles,dt)
   top=Math.max(top,p.y);rate=Math.max(rate,Math.abs(p.x-prev)*hz)
   jump=Math.max(jump,eye.distanceTo(cam.position)*hz)
   drop=Math.max(drop,(h-p.y)*hz)
   if(!chase.safe)unsafe++
   if(!physics.isClear(p.x,p.y,p.z,radius-.001))overlap++
   if(Math.abs(p.x-median.x)<1.31&&p.y<.76)inset++
   if(p.action!=='vault'){landed=true;break}
 }
 const row={top,rate,jump,unsafe,overlap,inset,drop,x:p.x}
 t.diagnostic(JSON.stringify(row))
 assert.equal(inset,0,'body passed through the crown')
 assert.equal(overlap,0,'capsule entered a solid during crossing')
 assert.equal(unsafe,0,'the chase view lost the body')
 assert.ok(landed&&p.y===0&&side*(p.x-end)>0)
 assert.ok(rate<=6.2&&drop<7&&top>=.82&&top<1.4)
 assert.ok(jump<15,'camera discontinuity '+jump+' m/s')
})

test('a diagonal crossing uses the far edge along travel and refuses a blocked landing',t=>{
 const world=new Physics();t.after(()=>world.dispose())
 const rail={x:0,yaw:0,z:1.58,width:6.2,depth:1.9,height:.76,vault:true}
 const theta=.59
 const exit=(rail.z+rail.depth/2)/Math.cos(theta)
 world.replace([rail])
 const r=world.railAhead({x:0,y:0,z:0},theta)
 assert.ok(r&&r.dist>=exit+.76)
 const wall={x:0,z:Math.cos(theta)*(exit+.82),yaw:0,width:8,depth:.20,height:1.65}
 world.replace([rail,wall])
 assert.equal(world.railAhead({x:0,y:0,z:0},theta),undefined)
})

test('clear ground beyond the hedge is not enough when a beam crosses the arc',t=>{
 const world=new Physics();t.after(()=>world.dispose())
 const bed={x:0,yaw:0,z:1.82,width:4,depth:1.8,height:.76,vault:true}
 const beam={x:0,yaw:0,z:1.82,width:1.5,depth:.09,base:2.35,height:.22}
 world.replace([bed,beam])
 assert.ok(world.isClear(0,0,3.54))
 assert.equal(world.railAhead({x:0,y:0,z:0},0),undefined)
 world.replace([bed,{...beam,base:3.1}])
 assert.ok(world.railAhead({x:0,y:0,z:0},0))
})

for(const hz of [30,60,120])test('a blocker entering mid-vault cannot push the walker through the crown at '+hz+' Hz',t=>{
 const world=new Physics();t.after(()=>world.dispose())
 const bed={x:0,yaw:0,z:1.82,width:4,depth:1.8,height:.76,vault:true}
 const wall={x:0,yaw:0,z:2.7,width:4,depth:.1,height:3.8}
 world.replace([bed])
 const p=new Walker(world,0,0)
 const dt=1/hz
 let overlap=0,trigger=false,step=0
 for(let i=0;i<2*hz;i++){
  const prev=p.y
  if(p.z>1.3&&!trigger){trigger=true;world.replace([bed,wall])}
  p.step({yaw:0,jump:!i,forward:1,groundResponse:'capture'},dt)
  if(!i)assert.equal(p.action,'vault')
  step=Math.max(step,Math.abs(prev-p.y))
  if(!world.isClear(p.x,p.y,p.z,.308))overlap++
 }
 assert.ok(trigger)
 assert.equal(overlap,0,'forced landing overlapped a solid')
 assert.ok(step*hz<7&&p.z<2.37&&p.y>=.76)
 world.replace([bed])
 for(let i=0;i<2*hz;i++)p.step({yaw:0,forward:1,groundResponse:'capture'},dt)
 assert.ok(p.y<.001&&p.z>3.72)
})

for(const [name,speed,limit] of [['run',5.1,1.05],['standing',0,1.16]]){
 test('a '+name+' broad vault returns steering in time to follow through without clipping',t=>{
  const world=new Physics();t.after(()=>world.dispose())
  const rail={x:0,yaw:0,z:2.31,width:5,depth:2.61,height:.76,vault:true}
  world.replace([rail])
  const sight=world.railAhead({x:0,y:0,z:speed?0:.665},0,speed)
  const a=vaultPlan(sight,speed)
  assert.ok(a&&a.duration<=limit,'held input for '+a?.duration)
  let last=vaultAt(a,0),max=0
  for(let i=1;i<=300;i++){
    const p=vaultAt(a,a.duration*i/300)
    const v=(p.distance-last.distance)/a.duration*300
    assert.ok(v>=-.0001&&v<=6.2)
    max=Math.max(max,v);last=p
  }
  assert.ok(Math.abs(last.distance-sight.dist)<1e-6&&Math.abs(last.lift)<1e-5)
  t.diagnostic(JSON.stringify({name,duration:a.duration,max}))
 })
}

// The last step can be a small fraction of a tick. Do not interpret it
// as physical braking when the next gait reads the resolved velocity.
for(const hz of [30,60,120])test('broad vault exit inherits forward momentum at '+hz+' Hz',t=>{
 const world=new Physics();t.after(()=>world.dispose())
 let lowest=Infinity,highest=0,slowest=Infinity
 for(let j=0;j<12;j++){
  const p=new Walker(world,0,0),dt=1/hz
  world.replace([])
  const input={yaw:0,forward:1,run:true,groundResponse:'capture'}
  for(let i=0;i<hz;i++)p.step(input,dt)
  const bed={x:0,yaw:0,z:p.z+2.14+j*.035,width:5,depth:2.61,height:.76,vault:true}
  world.replace([bed])
  const rail=world.railAhead(p,0,p.speed),plan=vaultPlan(rail,p.speed)
  assert.ok(plan)
  p.step({...input,jump:true},dt)
  for(let i=0;i<hz*2&&p.vaultLanding;i++)p.step(input,dt)
  assert.ok(!p.vaultLanding&&p.y<.001)
  lowest=Math.min(lowest,p.speed);highest=Math.max(highest,p.speed)
  p.step(input,dt);slowest=Math.min(slowest,p.speed)
 }
 t.diagnostic(JSON.stringify({hz,lowest,highest,slowest}))
 assert.ok(lowest>3.45&&highest<4.9&&slowest>3.4,'partial last tick lost the approach velocity')
})
