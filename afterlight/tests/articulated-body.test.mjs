import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {createVehicle} from '../src/actors/vehicle.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {contacts} from '../src/life/contacts.ts'

const mode='articulated'
const dt=1/60,deg=180/Math.PI,wallZ=235
const view={district:{roads:[{id:-90,nodes:[1,2],points:[[600,0],[600,1000]],width:340,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}
await Physics.init()

// Measure the final model after the same model.sync -> support.apply order as
// draw(). A physics-only pitch or moving knuckles with a fixed body cannot pass.
function rig(t,variant,kind='car',wall=false,grade=0){
  const level=z=>2+(z-230)*grade
  const road=grade?{district:view.district,altitude:new Map([[1,level(0)],[2,level(1000)]])}:view
  const physics=new Physics(),support=new VehicleSupport(),drive=new StreetDrive(support,variant)
  physics.replace(wall?[{x:600,z:wallZ+.25,width:60,depth:.5,height:6,yaw:0}]:[])
  const fleet=kind==='stock'?undefined:createParked([{x:600,y:2,z:230,yaw:0,kind,seed:76,style:0}])
  const model=fleet?fleet.take(76):createVehicle('car'),root=model.root
  const m=new Motor(physics,'car',600,230,0,model.target)
  m.y=2;m.seated=true
  const hubs=[],traffic={cars:[],people:[]}
  root.traverse(o=>{
    if(o.name.startsWith('steer.')||o.name.endsWith('-knuckle'))hubs.push({o,rest:o.position.clone()})
  })
  assert.equal(hubs.length,4)
  t.after(()=>{if(fleet)fleet.dispose();else model.dispose();physics.dispose()})
  const p=new Vector3(),before=new Vector3()
  function apply(){
    if(fleet)model.sync(m);else model.pose(m)
    support.apply(m,root)
    root.updateMatrixWorld(true)
  }
  function step(cmd={}){
    before.set(m.x,m.y,m.z)
    m.step(cmd,dt,road,undefined,drive)
    contacts(traffic,[],{},m,before)
    m.y=level(m.z)
    support.update(m,road,dt,root)
    apply()
    const sn=Math.sin(m.yaw),cs=Math.cos(m.yaw)
    const patches=hubs.map(({o,rest})=>{
      p.set(0,-rest.y,0).applyMatrix4(o.matrixWorld)
      const gap=Math.hypot(p.x-m.x-rest.x*cs-rest.z*sn,p.y-level(p.z),p.z-m.z-rest.z*cs+rest.x*sn)
      const squash=o.position.y-rest.y,shear=rest.z-o.position.z
      return {gap,squash,shear,
        radial:Math.hypot(Math.max(0,squash),shear)}
    })
    const shell=(root.position.x-m.x)*sn+(root.position.z-m.z)*cs
    const end=z=>p.set(0,.49,z*m.length*.47).applyMatrix4(root.matrixWorld).y-.49-m.y
    return {pitch:root.rotation.x*deg,roll:root.rotation.z*deg,y:root.position.y-m.y,
      nose:end(1),tail:end(-1),shell,patches,
      yaw:m.yaw,
      planar:[m.x,m.z,m.yaw,m.speed,m.distance,m.damage,drive.body.r,drive.body.v,...drive.body.travel],
      surge:patches.reduce((sum,w)=>sum+w.shear,0)/4,
      loads:[...drive.body.sprung?.suspension?.loads??[]]}
  }
  return {m,root,hubs,step,support,apply,drive,traffic}
}
function frontGap(root,wall){
  const tip=new Vector3(),skin=[]
  for(const mesh of root.children)if(mesh.isMesh&&!mesh.isInstancedMesh){
    const positions=mesh.geometry.attributes.position
    for(let i=0;i<positions.count;i++)if(positions.getZ(i)>2.20)skin.push([mesh,i])
  }
  assert.ok(skin.length>50)
  return ()=>{
    let gap=Infinity
    for(const [mesh,index] of skin){
      mesh.getVertexPosition(index,tip).applyMatrix4(mesh.matrixWorld)
      gap=Math.min(gap,wall-tip.z)
    }
    return gap
  }
}
const peak=(a,f)=>Math.max(...a.map(f))
const least=(a,f)=>Math.min(...a.map(f))
const maxAbs=(a,f)=>peak(a,(r,i)=>Math.abs(f(r,i)))
const front=r=>r.loads[0]+r.loads[1],rear=r=>r.loads[2]+r.loads[3]
function summary(rows,reference){
  const patches=rows.flatMap(r=>r.patches),highest=peak(rows,r=>r.pitch)
  return {peak:highest,peakMs:rows.findIndex(r=>r.pitch===highest)*1000/60,
    return:least(rows.slice(reference),r=>r.pitch),dive:-least(rows,r=>r.nose),tail:peak(rows,r=>r.tail),
    centre:peak(rows,r=>r.y),forward:peak(rows,r=>r.shell),back:least(rows,r=>r.shell),shear:peak(rows,r=>r.surge),
    gap:peak(patches,w=>w.gap),compression:peak(patches,w=>w.squash),droop:-least(patches,w=>w.squash),
    radial:peak(patches,w=>w.radial),pitchStep:maxAbs(rows.slice(1),(r,i)=>r.pitch-rows[i].pitch),
    returnMs:(rows.findLastIndex(r=>Math.abs(r.pitch)>.15)+1)*1000/60}
}
function inside(s){
  assert.ok(s.gap<1e-6,'all four tyre patches remain at the accepted road coordinates')
  assert.ok(s.compression<.045&&s.droop<.128&&s.radial<.046,'hub stays inside the available arch')
  assert.ok(s.pitchStep<1.35,'one fixed tick cannot snap the shell')
}
for(const kmh of [10,30,50])test(kmh+' km/h braking moves the body ahead of the axles then rocks back at rest',t=>{
  const sample=variant=>{
    const {step,m}=rig(t,variant)
    m.speed=kmh/3.6
    const rows=[]
    while(m.speed&&rows.length<300)rows.push(step({brake:true}))
    assert.equal(m.speed,0)
    const stop=rows.length
    for(let i=0;i<100;i++)rows.push(step({brake:true}))
    return {stop,rows,metrics:summary(rows,stop),distance:m.distance}
  }
  const base=sample('compliant'),candidate=sample(mode),{stop,rows,metrics:s}=candidate
  t.diagnostic(JSON.stringify({kmh,stop,distance:candidate.distance,compliant:base.metrics,candidate:s}))
  assert.deepEqual(rows.map(r=>r.planar),base.rows.map(r=>r.planar))
  assert.ok(s.forward>.003&&s.back<-.001,'visible longitudinal compliance has a loading and a return stroke')
  assert.ok(s.return<-.42&&s.peak>2&&s.peak<4.1,'sustained brake dive releases into a damped return')
  assert.ok(s.returnMs>stop*1000/60+320&&s.returnMs<stop*1000/60+1300)
  assert.ok(rows.slice(0,stop).some(r=>front(r)>rear(r)+3000&&r.nose<-.04&&r.tail>.05))
  assert.ok(rows.slice(stop).some(r=>rear(r)>front(r)+750&&r.pitch<0))
  assert.ok(maxAbs(rows.slice(-10),r=>r.pitch)<.05)
  inside(s)
})
for(const kmh of [10,30,50])test(kmh+' km/h frontal impact moves actual panels, stops short of the wall and settles',t=>{
  const sample=variant=>{
    const {step,m,root}=rig(t,variant,'car',true)
    m.z=wallZ-m.length/2-.2
    m.speed=kmh/3.6
    const rows=[]
    let gap=Infinity,approach=0
    while(!m.damage&&approach++<100)rows[0]=step()
    assert.ok(m.damage>0)
    const measure=frontGap(root,wallZ)
    for(let i=1;i<=100;i++){
      gap=Math.min(gap,measure())
      rows.push(step({brake:true}))
    }
    return {rows,metrics:summary(rows,14),gap}
  }
  const base=sample('compliant'),candidate=sample(mode),{rows,metrics:s}=candidate
  t.diagnostic(JSON.stringify({kmh,compliant:base.metrics,candidate:s,oldGap:base.gap,newGap:candidate.gap}))
  assert.deepEqual(rows.map(r=>r.planar),base.rows.map(r=>r.planar))
  assert.ok(candidate.gap>=0,'even the projecting registration plate clears the wall')
  assert.ok(least(rows,r=>r.nose)<-.02&&s.tail>.035&&s.peakMs>=66&&s.peakMs<=240)
  assert.ok(kmh===10||s.return<-.60,'the impact must visibly unload the front struts')
  assert.ok(maxAbs(rows.slice(-10),r=>r.pitch)<.055)
  assert.ok(rows.every(r=>r.loads.length===4&&r.loads.every(x=>x>=0&&Number.isFinite(x))))
  inside(s)
})
for(const grade of [-.103,.103])test('braking and turning on a '+(grade>0?'rising':'falling')+' bridge preserves four contacts and the accepted path',t=>{
  for(const kind of ['stock','car','van']){
    const sample=variant=>{
      const {m,step}=rig(t,variant,kind,false,grade)
      m.speed=30/3.6
      const rows=Array.from({length:180},(_,i)=>step(i<42?{forward:.35,right:.35}:{brake:true}))
      return {rows,metrics:summary(rows,50)}
    }
    const base=sample('compliant'),candidate=sample(mode)
    const {rows,metrics:s}=candidate
    t.diagnostic(JSON.stringify({kind,grade,metrics:s}))
    assert.deepEqual(rows.map(r=>r.planar),base.rows.map(r=>r.planar))
    assert.ok(Math.abs(rows[0].pitch+deg*Math.atan(grade))<.001)
    assert.ok(rows[65].pitch+deg*Math.atan(grade*Math.cos(rows[65].yaw))>1.1)
    assert.ok(s.gap<1e-6&&s.compression<.045&&s.droop<.128&&s.radial<.046)
  }
})

test('a stationary front impact and subsequent reverse keep accepted tyre arcs, alignment and draw independence',t=>{
  const sample=variant=>{
    const {m,step,drive,root,apply,traffic,support,hubs}=rig(t,variant)
    m.speed=50/3.6
    traffic.cars.push({kind:'bus',x:600,y:2,z:239.13,yaw:0,speed:0})
    const rows=[]
    while(!m.damage&&rows.length<60)rows.push(step())
    assert.ok(m.damage>0)
    const stop=m.z,hit=rows.length-1,measure=frontGap(root,239.13-4.65)
    let gap=measure()
    for(let i=0;i<180;i++){
      rows.push(step(i<85?{brake:true}:{forward:-1}))
      if(i<85)gap=Math.min(gap,measure())
      if(i===6){
        const before=[root,...hubs.map(h=>h.o)].map(o=>o.matrixWorld.clone())
        for(let j=0;j<9;j++)apply()
        assert.deepEqual([root,...hubs.map(h=>h.o)].map(o=>o.matrixWorld),before)
        assert.ok(Math.abs(drive.body.travel[0]-m.distance)<1e-7)
      }
    }
    support.reset(m)
    assert.ok(hubs.every(({o,rest})=>o.position.distanceTo(rest)<1e-9))
    return {rows,gap,retreat:stop-m.z,metrics:summary(rows.slice(hit,hit+85),19)}
  }
  const base=sample('compliant'),candidate=sample(mode)
  const {rows,retreat,metrics:s}=candidate
  t.diagnostic(JSON.stringify({retreat,metrics:s,oldGap:base.gap,newGap:candidate.gap}))
  assert.ok(candidate.gap>=0,'the front plate stays behind the end of the bus')
  assert.deepEqual(rows.map(r=>r.planar),base.rows.map(r=>r.planar))
  assert.ok(retreat>2&&s.peak>2.35&&s.peak<4.1&&s.return<-.65&&s.returnMs<1050)
  inside(s)
})

test('opposed turns load opposite pairs and a reverse impact compresses the rear',t=>{
  for(const sign of [-1,1]){
    const {m,step}=rig(t,mode)
    m.speed=50/3.6
    const rows=Array.from({length:65},()=>step({right:-sign*.82,forward:.16}))
    const outside=r=>r.loads[0]+r.loads[2]-r.loads[1]-r.loads[3]
    assert.ok(peak(rows,r=>r.roll*sign)>2.1&&peak(rows,r=>sign*outside(r))>2000)
    inside(summary(rows,45))
  }
  const {m,step}=rig(t,mode,'car',true)
  m.yaw=Math.PI;m.z=wallZ-m.length/2-.2;m.speed=-5
  let n=0
  while(!m.damage&&n++<30)step()
  assert.ok(m.damage>0)
  const rows=Array.from({length:85},()=>step({brake:true}))
  assert.ok(rows.slice(0,16).some(r=>r.pitch<-.9&&r.nose>.035&&r.tail<-.03&&rear(r)>front(r)))
  inside(summary(rows,25))
})
