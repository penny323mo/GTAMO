import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {MarineMotion} from '../src/sim/marine-motion.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {Walker} from '../src/sim/walk.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {isMarineRoad,refineMarineRoads,marinePart} from '../src/world/marine-roads.ts'
import {frames} from '../src/roma/straits-frames.ts'
import {makeKernel,ribbonData,gradedRoads,surface} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=refineMarineRoads(city.roads),alt=gradedRoads(roads)
const nearby=roads.filter(isMarineRoad),index=new CityIndex({...city,roads})
const kernel=await makeKernel(readFileSync(new URL('../public/ribbon.wasm',import.meta.url)))
const viewAt=(x,z)=>selectView(index,alt,{x,z,id:1})
const at=id=>roads.find(r=>r.id===id)
const dt=1/60
await Physics.init()

// Independent height oracle. Intersect the emitted C++ ribbon triangles,
// including the fixed render offset used in Avenue, not the support sampler.
function triangles(r){
  const data=ribbonData(kernel,r,alt,-r.width/2,r.width/2)
  const dy=-.008+Math.max(-.001,Math.min(.001,r.layer*.0007))
  const tri=(i,j,k,x,z)=>{
    const a=data[j]-data[i],b=data[k]-data[i],c=data[j+2]-data[i+2],d=data[k+2]-data[i+2]
    const den=a*d-b*c
    if(Math.abs(den)<1e-9)return
    const u=((x-data[i])*d-(z-data[i+2])*b)/den,v=((z-data[i+2])*a-(x-data[i])*c)/den
    if(u<-.00001||v<-.00001||u+v>1.00001)return
    return data[i+1]+(data[j+1]-data[i+1])*u+(data[k+1]-data[i+1])*v+dy
  }
  return (x,z,segment)=>{
    for(let k=Math.max(0,segment-3)*7;k+7<data.length&&k<=(segment+3)*7;k+=7){
      const h=tri(k,k+3,k+7,x,z)??tri(k+7,k+3,k+10,x,z)
      if(h!==undefined)return h
    }
  }
}

for(const [id,start,end,kind] of [
  [22988070,180,1260,'car'],[241886409,125,1820,'car'],[46510094,558,1560,'bike'],
  [404512917,240,1640,'car'],[635696593,760,2510,'bus'],
]){
  test('actual '+marinePart(at(id)).bridge+' '+marinePart(at(id)).role+' tyres stay on the same deck across streamed windows',t=>{
    const road=at(id),sample=triangles(road),model=createVehicle(kind),support=new VehicleSupport()
    t.after(()=>model.dispose())
    const wheels=[]
    model.root.traverse(o=>{if(o.name.startsWith('wheel.'))wheels.push([o,o.parent.position.y])})
    const ground=new Vector3()
    const v={x:0,y:0,z:0,kind,yaw:0,speed:15,steer:0}
    let view,steps=0,swaps=0,contacts=0,worst=0,jump=0,roll=0,high=0,low=0,crown=0,level=0
    let failure
    for(let i=1;i<road.points.length;i++){
      const [x,z]=road.points[i-1],[u,w]=road.points[i]
      const total=Math.ceil(Math.hypot(u-x,w-z)/(.25))
      for(let j=0;j<total;j++){
        v.z=z+(w-z)*j/total
        if(v.z<start||v.z>end)continue
        v.x=x+(u-x)*j/total;v.yaw=Math.atan2(u-x,w-z)
        if(!view||Math.hypot(v.x-view.x,v.z-view.z)>82){view=viewAt(v.x,v.z);swaps++}
        const expected=alt.get(road.nodes[i-1])+(alt.get(road.nodes[i])-alt.get(road.nodes[i-1]))*j/total
        const h=surface(view.district,view.altitude,v.x,v.z,steps?v.y:expected)
        assert.equal(h.kind,'road')
        v.y=h.y
        const prior=model.root.rotation.x
        const pose=support.update(v,view,dt,model.root)
        support.apply(v,model.root)
        assert.ok(pose.grounded)
        if(steps)jump=Math.max(jump,Math.abs(prior-pose.pitch))
        high=Math.max(high,pose.pitch);low=Math.min(low,pose.pitch);roll=Math.max(roll,Math.abs(pose.roll))
        level=Math.max(level,Math.abs(expected-pose.y))
        if(Math.abs(pose.pitch)<.004)crown++
        model.root.updateMatrixWorld(true)
        for(const [o,radius] of wheels){
          ground.set(0,-radius,0).applyMatrix4(o.parent.matrixWorld)
          const y=sample(ground.x,ground.z,i-1)
          if(y===undefined)continue
          const delta=Math.abs(ground.y-y)
          if(delta>worst){
            worst=delta
            failure={x:v.x,z:v.z,y:v.y,expected,bodyY:pose.y,delta,wheel:o.name,pitch:pose.pitch}
          }
          contacts++
        }
        steps++
      }
    }
    const stats={id,steps,swaps,contacts,worst,jump,roll,low,high,crown,level,failure}
    t.diagnostic(JSON.stringify(stats))
    assert.ok(steps>3000&&swaps>=12&&contacts>=steps*wheels.length*.99)
    assert.ok(high>.02&&low<-.02&&crown>5,JSON.stringify(stats))
    assert.ok(worst<.023&&jump<.011&&level<.06,JSON.stringify(stats))
  })
}

test('Rapier motor reaches the Carvalho shoulder, keeps the kerb and does not dive into sea',t=>{
  const s=frames('carvalho',[at(22988070)],alt).at(520)
  const [x,y,z]=s.p(2.45,0),view=viewAt(x,z),motion=new MarineMotion(nearby,alt),physics=new Physics()
  const support=new VehicleSupport(),model=createVehicle('car')
  t.after(()=>{physics.dispose();model.dispose()})
  physics.replace(motion.near(x,z))
  const v=new Motor(physics,'car',x,z,Math.atan2(s.dx,s.dz)+.17)
  v.y=y;v.seated=true
  const player=new Walker(physics,x,z)
  let maxRoll=0,peak=0,water=0
  for(let i=0;i<360;i++){
    const oldX=v.x,oldZ=v.z
    v.step(i<270?{forward:.72}:{brake:true},dt)
    const ground=surface(view.district,view.altitude,v.x,v.z,v.y)
    const h=motion.settle(v,oldX,oldZ,ground)
    if(h.kind==='sea'){water++;v.x=oldX;v.z=oldZ;v.speed=0}
    else v.y=h.y
    const p=support.update(v,view,dt,model.root)
    support.apply(v,model.root)
    peak=Math.max(peak,Math.abs(p.pitch))
    maxRoll=Math.max(maxRoll,Math.abs(p.roll))
    assert.ok(Math.abs(p.y-v.y)<.19&&p.y>10&&p.grounded)
  }
  assert.equal(water,0)
  assert.ok(maxRoll>.026&&maxRoll<.125&&peak>.03)
  assert.ok(v.exit(player))
  const parked=model.root.quaternion.clone()
  const level=model.root.position.y
  for(let j=0;j<60;j++)support.apply(v,model.root)
  assert.ok(model.root.quaternion.equals(parked))
  assert.equal(model.root.position.y,level)
  t.diagnostic(JSON.stringify({y:v.y,maxRoll,peak,water,exitY:player.y}))
})

test('at a constant bridge grade the visual tyres follow the rendered top, including the Avenue offset',t=>{
  const road=at(22988070),sample=triangles(road),model=createVehicle('car'),support=new VehicleSupport()
  t.after(()=>model.dispose())
  const ground=new Vector3()
  let count=0,worst=0
  for(let i=1;i<road.points.length;i++){
    const [x,z]=road.points[i-1],[u,w]=road.points[i]
    if(Math.hypot(u-x,w-z)<12||z<300||z>1110)continue
    const v={kind:'car',x:(x+u)/2,z:(z+w)/2,y:(alt.get(road.nodes[i-1])+alt.get(road.nodes[i]))/2,yaw:Math.atan2(u-x,w-z)}
    support.update(v,viewAt(v.x,v.z),0,model.root)
    support.apply(v,model.root)
    model.root.updateMatrixWorld(true)
    model.root.traverse(o=>{
      if(!o.name.startsWith('wheel.'))return
      ground.set(0,-o.parent.position.y,0).applyMatrix4(o.parent.matrixWorld)
      const y=sample(ground.x,ground.z,i-1)
      worst=Math.max(worst,Math.abs(y-ground.y))
      count++
    })
  }
  assert.ok(count>=120)
  assert.ok(worst<.002,JSON.stringify({count,worst}))
})

test('a settled bridge shoulder outside OSM lane widths retains its grade without a new physical floor',t=>{
  const motion=new MarineMotion(nearby,alt),support=new VehicleSupport()
  let worst=0,count=0
  for(const [key,z] of [['amizade',575],['saiVan',595],['macau',882]]){
    const run=frames(key,nearby.filter(r=>marinePart(r).bridge===key),alt)
    const s=run.at(z),view=viewAt(s.x,s.z)
    for(let u=-Math.floor(s.w-1);u<s.w-1;u+=.5){
      const [x,y,z0]=s.p(u,0)
      const v={kind:'car',x,y,z:z0,yaw:Math.atan2(s.dx,s.dz),speed:9,distance:12,steer:0}
      const raw=surface(view.district,alt,x,z0,y)
      const h=motion.settle(v,x,z0,raw)
      if(h.kind!=='land'||Math.abs(h.y-y)>.3)continue
      v.y=h.y
      const expected=-Math.atan((run.at(z+1).p(u,0)[1]-run.at(z-1).p(u,0)[1])*.5*s.dz)
      const body={...v},pose=support.update(v,view,0)
      assert.deepEqual(v,body)
      worst=Math.max(worst,Math.abs(pose.pitch-expected))
      count++
    }
  }
  assert.ok(count>=28)
  assert.ok(worst<.013,JSON.stringify({count,worst}))
  t.diagnostic(JSON.stringify({count,worst}))
})
