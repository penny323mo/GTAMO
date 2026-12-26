import {Bone,Group,Vector3,Quaternion} from 'three'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {bindHumanoid} from '../src/actors/index.ts'
const points=JSON.parse(readFileSync(new URL('./fixtures/long-joints.json',import.meta.url)))
const root=new Group(),bones={}
for(const name in points){
 const bone=new Bone()
 bone.name=name
 bone.position.fromArray(points[name].point)
 const parent=points[name].parent
 if(parent)bone.position.sub(new Vector3().fromArray(points[parent].point))
 bones[name]=bone
}
for(const name in points)(bones[points[name].parent]??root).add(bones[name])
root.updateMatrixWorld(true)
const driver=bindHumanoid(root)
const position=name=>bones[name].getWorldPosition(new Vector3())
const orientation=name=>bones[name].getWorldQuaternion(new Quaternion())

// Reconstructed from the selected dressed model's bind-pose coordinates. No mesh, textures or engine controls are mocked.
test('the resting thumb settles towards the index and closes over a relaxed running hand',()=>{
 driver.reset()
 for(const side of ['Left','Right']){
   const reach=()=>position(side+'HandThumb3').distanceTo(position(side+'HandIndex2'))
   driver.pose({time:0,phase:.5,action:'idle',speed:0})
   assert.ok(reach()<.068,'abducted idle thumb '+reach())
   for(let i=0;i<24;i++){
     driver.pose({time:0,phase:i/24,action:'run',speed:5.4})
     assert.ok(reach()<.05,'thumb misses the index '+reach())
     const span=position(side+'HandIndex3').distanceTo(position(side+'HandPinky3'))
     assert.ok(span<.09 && span>.049,'finger spread '+span)
   }
 }
})
const round=n=>Math.round(n*1e4)/1e4
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n))
for(const hz of [30,60,120])for(const mode of ['startstop','turn','reverse','short'])test('Walker '+mode+' at '+hz+' Hz has continuous action changes and keeps support anchored',()=>{
  const dt=1/hz
  let x=0,z=0,vx=0,vz=0,yaw=0
  let events={},prev={},prevAct='idle',total=0,bad=0,maxPlant=0
  const anchors={}
  const record=(key,n,i,act,side)=>{
    if(!events[key]||events[key].n<n)events[key]={n:round(n),time:round(i*dt),action:act,side,previous:prevAct}
  }
  driver.reset()
  for(let i=0;i<hz*5;i++){
    const t=i*dt,v=t<.55||t>3.24?0:mode==='short'?2.2:5.4
    const angle=t<1.43?0:mode==='turn'?Math.PI/2:mode==='reverse'?Math.PI:0
    const move=n=>Math.max(-26*dt,Math.min(26*dt,n))
    if(v)yaw+=wrap(angle-yaw)*(1-Math.exp(-18*dt))
    vx+=move(Math.sin(angle)*v-vx);vz+=move(Math.cos(angle)*v-vz)
    x+=vx*dt;z+=vz*dt
    const speed=Math.hypot(vx,vz)
    const act=speed>3?'run':speed>.1?'walk':'idle'
    root.position.set(x,0,z)
    root.rotation.y=yaw
    driver.pose({time:t,speed,action:act})
    for(const [s,side] of [['L','Left'],['R','Right']]){
      const f=side+'Foot',a=position(f),h=position(side+'Hand')
      const sole=new Vector3(0,-points[f].point[1],0).applyQuaternion(orientation(f)).add(a)
      if(driver.motion[s].planted){
        anchors[s]??=sole.clone();total++
        const drift=sole.distanceTo(anchors[s])
        if(drift>.012)bad++
        maxPlant=Math.max(maxPlant,drift)
      }else anchors[s]=undefined
      const b=position('Hips')
      if(prev[s]){
        record('feet',a.distanceTo(prev[s].a)/dt,i,act,s)
        record('hips',Math.abs(b.y-prev[s].b.y)/dt,i,act,s)
        record('arms',h.distanceTo(prev[s].h)/dt,i,act,s)
        if(prevAct!==act){
          record('newActionFeet',a.distanceTo(prev[s].a)/dt,i,act,s)
          record('newActionArms',h.distanceTo(prev[s].h)/dt,i,act,s)
        }
      }
      prev[s]={a,h,b}
    }
    prevAct=act
  }

  assert.ok(events.newActionFeet.n<13,'ankle change '+JSON.stringify(events.newActionFeet))
  assert.ok(events.newActionArms.n<13,'wrist change '+JSON.stringify(events.newActionArms))
  assert.ok(events.hips.n<4,'pelvis velocity '+JSON.stringify(events.hips))
  assert.ok(total>hz && !bad && maxPlant<.006,'support frames & error '+[total,bad,maxPlant])
})

test('the runner looks ahead with light chin tuck and the neck shares the trunk tilt over a 5.4 m/s cycle',()=>{
  driver.reset()
  root.position.set(0,0,0)
  root.rotation.set(0,0,0)
  let minPitch=Infinity,maxPitch=-Infinity,minLean=Infinity,maxLean=-Infinity
  for(let i=0;i<80;i++){
    driver.pose({action:'run',speed:5.4,time:0,phase:i/80})
    const head=new Vector3(0,0,1).applyQuaternion(orientation('Head'))
    const hip=position('Hips'),trunk=position('Neck').sub(hip).normalize()
    minPitch=Math.min(minPitch,-head.y);maxPitch=Math.max(maxPitch,-head.y)
    minLean=Math.min(minLean,trunk.z);maxLean=Math.max(maxLean,trunk.z)
  }
  assert.ok(minPitch>.032 && maxPitch<.19,'head pitch '+[minPitch,maxPitch])
  assert.ok(minLean>.075 && maxLean<.275,'trunk inclination '+[minLean,maxLean])
  assert.ok(driver.motion.cadence>1.45 && driver.motion.cadence<1.77,'sustained cadence '+driver.motion.cadence)
})

test('a brisk walk rises over its planted knee and the run compresses without deep squatting',()=>{
  driver.reset()
  root.position.set(0,0,0);root.rotation.set(0,0,0)
  const sample=(action,phase)=>{
    driver.pose({time:0,phase,action,speed:action==='walk'?2.2:5.4})
    const a=position('LeftLeg').sub(position('LeftUpLeg'))
    const b=position('LeftFoot').sub(position('LeftLeg'))
    return {hip:position('Hips').y,knee:a.angleTo(b)*180/Math.PI,bothDown:driver.motion.L.planted && driver.motion.R.planted}
  }
  const exchange=sample('walk',.018),walk=sample('walk',.266)
  const flight=sample('run',.375),run=sample('run',.129)
  assert.ok(exchange.bothDown && !walk.bothDown)
  assert.ok(walk.knee>9 && walk.knee<32,'walking support knee '+walk.knee)
  assert.ok(walk.hip>exchange.hip+.035,'walking hip rise '+(walk.hip-exchange.hip))
  assert.ok(run.knee>33 && run.knee<57,'running support knee '+run.knee)
  assert.ok(flight.hip>run.hip+.028,'running hip rise '+(flight.hip-run.hip))
})
