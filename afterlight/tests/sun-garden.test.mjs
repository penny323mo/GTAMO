import {test,after} from 'node:test'
import {createSunGarden} from '../src/roma/sun-garden.ts'
import {freeGroup} from '../src/render/geometry.ts'
import {Physics} from '../src/sim/physics.ts'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {arrivalFixtures} from '../src/life/arrival.ts'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {selectView,napePreload} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {projectToSegment} from '../src/world/types.ts'
import {streetPlanting} from '../src/roma/public-green.ts'
import {Avenue} from '../src/render/avenue.ts'
import {Texture,Vector3,Raycaster} from 'three'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const {scenery}=napePreload(index,alt)
const grass=city.parks.find(p=>p.id===1300555545)
const v=selectView(index,alt,{id:1,x:-445.5,z:255})
const tex=new Texture();tex.userData.sharedSurface=true
const mat={color:tex,arm:tex,normal:tex},kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const avenue=new Avenue(v,kernel,{road:mat,slab:mat,walk:mat})
avenue.updateMatrixWorld(true)
const plant=streetPlanting(scenery)
const onGrass=({x,z})=>contains(x,z,grass.points)
const close=({x,z})=>onGrass({x,z})||grass.points.some((p,i)=>i&&projectToSegment(x,z,grass.points[i-1],p).distance<2.5)

after(()=>{avenue.dispose();tex.dispose()})
const axis=[[-492.45,255.893],[-502.11,258.558],[-511.68,261.42],[-521.95,265.047],
 [-531.5,268.436],[-542.72,272.497],[-552.93,276.424]]
const ray=(root,x,z,y=13)=>new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0),0,y+.12).intersectObject(root,true)[0]
const relevant=r=>r.points.some(([x,z])=>x< -470&&x> -650&&z>200&&z<350)
const segments=[...city.roads,...city.paths].filter(relevant).flatMap(r=>r.points.slice(1).map((p,i)=>[r.points[i],p,r.width/2,r.id]))
const gap=(x,z)=>Math.min(...segments.map(([a,b,w])=>projectToSegment(x,z,a,b).distance-w))
// A caller may already have attached the extension. Exclude exactly its
// own solids from the second build, never other street furniture.
const otherSolids=()=>{
  if(!avenue.getObjectByName('Sun Yat-Sen · western planting'))return avenue.obstacles
  const reference=createSunGarden(v.district,v.altitude)
  assert.ok(reference)
  const own=new Set(reference.obstacles.map(p=>JSON.stringify(p)))
  freeGroup(reference.root)
  return avenue.obstacles.filter(o=>!own.has(JSON.stringify(o)))
}
const existing=otherSolids()
function build(t){
  const garden=createSunGarden(v.district,v.altitude,existing)
  assert.ok(garden)
  garden.root.updateMatrixWorld(true)
  t.after(()=>freeGroup(garden.root))
  return garden
}

test('the unplanted part of 1300555545 carries an interrupted high canopy over a low hedge',t=>{
  const {root}=build(t)
  assert.equal(plant.trees.filter(close).length,0)
  assert.equal([...plant.palms,...plant.leafy].filter(([x,z])=>close({x,z})).length,0)
  assert.equal(avenue.lamps.filter(close).length,0)
  const terrain=avenue.children.find(m=>m.name==='NAPE · planted ground')
  const tops=[]
  for(const [x,z] of axis){
    assert.ok(contains(x,z,grass.points))
    assert.ok(Math.abs(ray(terrain,x,z).point.y+.019)<.0001)
    const top=ray(root,x,z)?.point.y??0
    assert.ok(top>5.6&&top<10,'no canopy at '+x+' m, top '+top)
    tops.push(top)
    const trunk=new Raycaster(new Vector3(x,1.4,z-1),new Vector3(0,0,1),0,2).intersectObject(root,true)
    assert.ok(trunk.length>=2,'trunk must have depth')
  }
  assert.ok(Math.max(...tops)-Math.min(...tops)>.4,'repeated tree silhouette')
  const low=[]
  for(let i=1;i<axis.length;i++){
    const [x,z]=axis[i-1],[a,b]=axis[i]
    for(let n=1;n<=16;n++){
      const q=n/17
      low.push(ray(root,x+(a-x)*q,z+(b-z)*q,.8)?.point.y??0)
    }
  }
  assert.ok(low.filter(h=>h>.25&&h<.74).length>=88,'low hedge has gaps or floats')
  t.diagnostic(JSON.stringify({tops,hedge:low.filter(h=>h>.25&&h<.74).length,total:low.length}))
})

test('bark and hedge touch the grass, keep clear of the kerbs and fit the mobile draw budget',t=>{
  const {root,obstacles}=build(t)
  let draws=0,triangles=0,bytes=0,clearance=Infinity,leaves=0
  const roots=axis.map(()=>0),point=new Vector3()
  function check(x,z){
    assert.ok(contains(x,z,grass.points),'outside grass '+[x,z])
    clearance=Math.min(clearance,gap(x,z))
  }
  root.traverse(m=>{
    if(!m.isMesh)return
    draws++
    assert.ok(m.castShadow&&m.receiveShadow&&m.material.isMeshStandardMaterial)
    const g=m.geometry,{position,normal,color}=g.attributes
    triangles+=g.index.count/3
    bytes+=g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(point.fromBufferAttribute(normal,i).length()-1)<.005,'bad normals')
      const {x,y,z}=point.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld)
      assert.ok(y>=-.09&&y<10)
      if(y<4.5)check(x,z)
      if(y<=-.019)axis.forEach(([a,b],j)=>{if(Math.hypot(x-a,z-b)<.45)roots[j]++})
      if(y>4.5&&color.getY(i)>color.getX(i)&&color.getY(i)>color.getZ(i))leaves++
    }
  })
  assert.ok(roots.every(n=>n>6),'unsupported root flare')
  assert.ok(draws<=3&&triangles<20000&&bytes<1250000&&leaves>1700)
  assert.ok(obstacles.length<=25)
  for(const o of obstacles){
    const s=Math.sin(o.yaw),c=Math.cos(o.yaw)
    for(const u of [-.5,.5])for(const w of [-.5,.5])
      check(o.x+u*o.width*c+w*o.depth*s,o.z-u*o.width*s+w*o.depth*c)
  }
  assert.ok(clearance>.23,'road clearance '+clearance)
  t.diagnostic(JSON.stringify({draws,triangles,bytes,clearance,leaves,roots,solids:obstacles.length}))
})

test('changed grass, a new crossing, a pole or an incomplete road set suppress the planting',()=>{
  const d=v.district
  const changed=structuredClone(grass)
  changed.points[4][0]+=.1
  for(const patch of [
    {parks:[]},{parks:[changed]},{land:[]},
    {roads:d.roads.filter(r=>r.id!==753794122)},
    {roads:d.roads.map(r=>r.id===138279929?{...r,width:r.width+1}:r)},
    {roads:d.roads.map(r=>r.id===562893034?{...r,points:r.points.map(([x,z])=>[x,z+7])}:r)},
    {crossings:[...d.crossings,{id:1,p:axis[1]}]},
    {paths:[...d.paths,{...d.paths[0],points:[[-520,259],[-520,270]]}]}
  ])assert.ok(createSunGarden({...d,...patch},v.altitude)===undefined,'accepted changed '+Object.keys(patch))
  const [x,z]=axis[0]
  assert.equal(createSunGarden(d,v.altitude,[{x,z,width:.35,depth:.35,height:5,yaw:0}]),undefined)
})

test('an approaching coach clears both lanes and a pedestrian cannot pass through a trunk',async t=>{
  const garden=build(t)
  await Physics.init()
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.replace(garden.obstacles)
  for(const [x,z] of axis)assert.ok(!physics.isClear(x,0,z),'missing tree collider')
  let count=0
  for(const road of city.roads.filter(r=>[138279929,562893034,753794122].includes(r.id))){
    for(let i=1;i<road.points.length;i++){
      const [x,z]=road.points[i-1],[a,b]=road.points[i]
      if(Math.max(x,a)<-558||Math.min(x,a)>-489)continue
      const travel=new Vector3(a-x,0,b-z),len=travel.length(),yaw=Math.atan2(a-x,b-z)
      for(const offset of [1.63,-1.63]){
        const start=new Vector3(x+Math.cos(yaw)*offset,0,z-Math.sin(yaw)*offset)
        const result=physics.move(start,travel,undefined,{width:2.42,length:9.25,roof:3.09,yaw})
        assert.ok(Math.abs(Math.hypot(result.x,result.z)-len)<.001&&result.normalLoss===0,
          'blocked coach on '+road.id+' segment '+i)
        count++
      }
    }
  }
  assert.ok(count>=16)
  t.diagnostic('clear coach sweeps '+count)
})

function separation(car,o){
  const {side,half}=vehicleFootprint(car),dx=car.x-o.x,dz=car.z-o.z
  return Math.max(...[o.yaw,o.yaw+Math.PI/2,car.yaw,car.yaw+Math.PI/2].map(a=>
    Math.abs(dx*Math.sin(a)+dz*Math.cos(a))-side*Math.abs(Math.sin(a-car.yaw))-half*Math.abs(Math.cos(a-car.yaw))
    -o.width*.5*Math.abs(Math.sin(a-o.yaw))-o.depth*.5*Math.abs(Math.cos(a-o.yaw))))
}

test('real westbound cars and motorcycles pass the complete bed without touching a solid',t=>{
  const garden=build(t),route=new StreetNetwork(city).routeThrough(testCircuit)
  const fixtures=arrivalFixtures({point:[v.x,v.z]},[...existing,...garden.obstacles])
  const sim=new Traffic(v.district,route,v.altitude,fixtures,v)
  const player={x:v.x,z:v.z,y:0,yaw:-2.047956626809,speed:0,driving:false}
  const entered=new Set(),passed=new Set()
  let margin=Infinity,frames=0
  for(let i=0;i<70*60;i++){
    sim.step(1/60,player)
    for(const c of sim.cars){
      if(c.x>=-489||c.x<=-557.4||![562893034,753794122,138279929].includes(c.roadId))continue
      if(c.roadId===562893034&&c.x> -490)entered.add(c.id)
      if(c.roadId===753794122&&c.x< -556&&entered.has(c.id))passed.add(c.kind)
      for(const o of garden.obstacles)margin=Math.min(margin,separation(c,o))
      frames++
    }
  }
  assert.ok(passed.has('bike')&&passed.has('car'))
  assert.ok(margin>0)
  t.diagnostic(JSON.stringify({frames,margin}))
})

test('a westward view reproduces the same planting and independently disposes its meshes',t=>{
  const first=build(t),next=selectView(index,alt,{id:2,x:-624,z:300})
  const another=createSunGarden(next.district,next.altitude)
  assert.ok(another)
  assert.deepEqual(first.obstacles,another.obstacles)
  const released=new Set()
  for(const [i,m] of another.root.children.entries()){
    assert.notEqual(m.geometry,first.root.children[i].geometry)
    assert.notEqual(m.material,first.root.children[i].material)
    assert.deepEqual(m.geometry.attributes.position.array,first.root.children[i].geometry.attributes.position.array)
    for(const resource of [m.geometry,m.material])resource.addEventListener('dispose',()=>released.add(resource))
  }
  freeGroup(another.root)
  assert.equal(released.size,first.root.children.length*2)
  const cropped=selectView(index,alt,{id:3,x:-240.5,z:251})
  assert.equal(createSunGarden(cropped.district,cropped.altitude),undefined)
})
