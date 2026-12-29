import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {Motor} from '../src/sim/motor.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {roadEdge,groundHeight} from '../src/roma/road-profile.ts'
import {createParked} from '../src/roma/parked.ts'
import {replay,runs} from '../tools/vehicle-lab/roma-route.mjs'

const deg=180/Math.PI,dt=1/60
for(const scenario of runs)test('sprung body follows '+scenario.name+' through the actual 10 second traffic, contact and reverse trace',async t=>{
  const {summary:s,rows}=await replay(scenario,'sprung')
  const before=rows[299],hit=rows[300],first=rows.slice(300,316)
  const peak=Math.max(...first.map(r=>r.body.pitch*deg)),roll=Math.max(...first.map(r=>Math.abs(r.body.roll)*deg))
  const drop=before.body.nose-Math.min(...first.map(r=>r.body.nose))
  const step=Math.max(...rows.slice(1).map((r,i)=>Math.abs(r.body.pitch-rows[i].body.pitch)*deg))
  const patches=rows.flatMap(r=>r.body.patches)
  const gap=Math.max(...patches.map(p=>Math.abs(p.gap)))
  t.diagnostic(JSON.stringify({...s,peak,roll,drop,step,gap}))
  assert.equal(rows.length,601)
  assert.equal(patches.length,2404)
  assert.equal(s.impact,scenario.impactTick)
  assert.ok(hit.damage===1&&hit.impulse>15000)
  assert.ok(peak>2&&peak<4.1&&drop>.10&&drop<.19&&step<1.4)
  assert.ok(scenario.corner?roll>1.6&&roll<4:roll<.01)
  assert.ok(gap<.001&&patches.every(p=>p.extension>=-.05&&p.extension<=.13))
  assert.ok(s.minStaticGap>=0&&s.minTrafficGap>=0)
  assert.ok(s.stop-s.impact<40&&s.maxYawToStop<.16)
  assert.ok(s.reverse<-.015&&s.retreat>3.3&&s.recovered===0&&s.relaunch>.9)
  assert.ok(rows.every(r=>r.samples===4&&r.wheels>=2))
})
await Physics.init()
for(const kind of ['car','van'])for(const coast of [106,135])test('real Roma '+kind+' climbs a kerb diagonally and settles on '+(coast===106?'level paving':'the raised entry'),t=>{
  const x=30,z=roadEdge(x,'north')+3,yaw=Math.PI-.48
  const view={district:{roads:[]},altitude:new Map()}
  const fleet=createParked([{kind,x,y:0,z,yaw,seed:76,style:0}]),model=fleet.take(76),root=model.root
  const physics=new Physics(),support=new VehicleSupport(),driver=new StreetDrive(support,'sprung')
  const m=new Motor(physics,'car',x,z,yaw,model.target)
  m.seated=true;m.speed=3
  const wheels=[]
  root.traverse(h=>{if(h.name.endsWith('-knuckle'))wheels.push({h,r:h.position.y})})
  t.after(()=>{fleet.dispose();physics.dispose()})
  let step=0,rise=0,compression=0,droop=0,gap=0,peak=0,mixed=0,rest=0,previous,heave=0
  const foot=new Vector3()
  for(let i=0;i<300;i++){
    m.step(i<coast?{forward:.20}:{brake:true},dt,view,undefined,driver)
    m.y=groundHeight(m.x,m.z)
    const pose=support.update(m,view,dt,root)
    model.sync(m);support.apply(m,root);root.updateMatrixWorld(true)
    if(previous){
      step=Math.max(step,Math.abs(pose.roll-previous.roll)*deg,Math.abs(pose.pitch-previous.pitch)*deg)
      rise=Math.max(rise,Math.abs(pose.y-previous.y))
    }
    previous={...pose}
    const {heights}=driver.body
    if(Math.max(...heights)-Math.min(...heights)>.08)mixed++
    for(const {h,r} of wheels){
      foot.set(0,-r,0).applyMatrix4(h.matrixWorld)
      gap=Math.max(gap,Math.abs(foot.y-groundHeight(foot.x,foot.z)))
      compression=Math.max(compression,h.position.y-r)
      droop=Math.max(droop,r-h.position.y)
    }
    assert.equal(driver.body.sampleCount,4)
    peak=Math.max(peak,Math.abs(pose.roll)*deg,Math.abs(pose.pitch)*deg)
    if(i>=260){
      // The longer run reaches a second, 114 mm step at the shop entry.
      // Verify the measured deck angle explicitly as well as residual sway.
      const grade=(heights[0]+heights[1]-heights[2]-heights[3])/(2*driver.body.base)
      if(coast===106)assert.equal(grade,0)
      else assert.ok(grade>.03&&grade<.05)
      rest=Math.max(rest,Math.abs(pose.roll),Math.abs(pose.pitch+Math.atan(grade)))
    }
    heave=Math.max(heave,Math.abs(pose.y))
  }
  t.diagnostic(JSON.stringify({kind,step,rise,gap,compression,droop,peak,mixed,rest,heave,y:m.y}))
  assert.ok(mixed>25&&peak>1.5&&heave>.1&&m.speed===0)
  assert.ok(gap<.001&&compression<.051&&droop<.13)
  assert.ok(step<1.7&&rise<.07&&rest<.001)
})
