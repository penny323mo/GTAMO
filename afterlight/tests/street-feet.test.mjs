import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {pedestrianFloor} from '../src/life/pedestrian-floor.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {entryPoint,walkFloor} from '../src/world/walks.ts'
import {arrivalFixtures} from '../src/life/arrival.ts'
import {Avenue} from '../src/render/avenue.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Scene,PerspectiveCamera,Vector3,Raycaster,Texture} from 'three'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const start=entryPoint('sun-yat-sen'),[x,z]=start.point
const view=selectView(index,alt,{id:1,x,z})
const tex=new Texture();tex.userData.sharedSurface=true
const mat={color:tex,arm:tex,normal:tex},street=new Avenue(view,await makeKernel(readFileSync('public/ribbon.wasm')),{road:mat,slab:mat,walk:mat})
street.updateMatrixWorld(true)
const items=street.obstacles.filter(o=>o.height!==0)
after(()=>{street.dispose();tex.dispose()})
const y=walkFloor(x,z)??surface(view.district,view.altitude,x,z,0).y
const player={x,z,y,ground:y,speed:0,yaw:start.yaw}

// Recreate the orange-shirted walker on the left of the westbound trial.
// Compare a deformed shoe to real pavement triangles, not the physics plane.
for(const close of [false,true]){
  test('Sun Yat-Sen pedestrian 4062899193 plants on the rendered pavement at '+(close?'close':'entry')+' range',t=>{
    const life=new StreetLife(new Scene(),circuit)
    t.after(()=>life.dispose())
    life.updateDistrict(view,arrivalFixtures(start,items))
    const camera=new PerspectiveCamera(59,594/368,.055,6200)
    new ChaseCamera().update(camera,new Vector3(),player,start,1,items,0)
    for(let frame=0;frame<=852;frame++){
      if(frame)life.step(1/60,player)
      if(frame%2===0)life.draw(camera,frame/60,0)
    }
    const walker=life.traffic.people.find(p=>p.id===4062899193)
    assert.equal(walker?.action,'walk')
    if(close){
      camera.position.lerp(new Vector3(walker.x,walker.y,walker.z),.60)
      camera.lookAt(walker.x,walker.y+.92,walker.z)
      camera.updateMatrixWorld(true)
      life.draw(camera,852/60,0)
    }
    const model=life.residentModel(walker.id)
    assert.ok(model?.root.parent&&model.root.visible)
    assert.ok(model.motion.L.planted||model.motion.R.planted,'need a stance frame')
    model.root.updateMatrixWorld(true)
    const mesh=model.root.children[0],positions=mesh.geometry.attributes.position
    const toe=new Vector3(0,Infinity,0),v=new Vector3()
    for(let i=0;i<positions.count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
      if(v.y<toe.y)toe.copy(v)
    }
    const ray=new Raycaster(new Vector3(toe.x,toe.y+.25,toe.z),new Vector3(0,-1,0),0,.5)
    const floor=ray.intersectObject(street,true)[0]?.point
    assert.ok(floor,'no rendered pavement beneath the supporting shoe')
    const gap=toe.y-floor.y
    t.diagnostic(positions.count+' vertices, sole '+toe.y.toFixed(5)+' m, floor '+floor.y.toFixed(5)+' m')
    // Keep the existing npc-near walk tolerance, now in street space.
    assert.ok(Math.abs(gap)<.014,'planted shoe is '+(gap*1000).toFixed(1)+' mm above pavement')
  })
}

// The same resident leaves the pedestrian ribbon for asphalt at 8676744418.
test('a crossing changes the rendered support without moving the simulated walker',t=>{
  const life=new StreetLife(new Scene(),circuit)
  t.after(()=>life.dispose())
  life.updateDistrict(view,arrivalFixtures(start,items))
  const camera=new PerspectiveCamera(59,594/368,.055,6200)
  const walker=life.traffic.people.find(p=>p.crossingId===8676744418)
  const gaps=[]
  for(let frame=0;frame<=150;frame++){
    if(frame)life.step(1/60,player)
    if(frame!==0&&frame!==150)continue
    const {x,y,z,speed,yaw}=walker
    camera.position.set(x+4,2,z+4)
    camera.lookAt(x,y+.9,z)
    camera.updateMatrixWorld(true)
    life.draw(camera,frame/60,0)
    assert.deepEqual([walker.x,walker.y,walker.z,walker.speed,walker.yaw],[x,y,z,speed,yaw])
    const ray=new Raycaster(new Vector3(x,y+.25,z),new Vector3(0,-1,0),0,.5)
    const floor=ray.intersectObject(street,true)[0].point.y
    assert.ok(Math.abs(floor-(frame?-.008:-.014))<.0001,'fixture must exercise both surface materials')
    gaps.push(life.residentModel(walker.id).root.position.y-floor)
  }
  assert.ok(gaps.every(g=>Math.abs(g)<.001),'rendered footpath/asphalt offsets '+gaps.join(', '))
})

function heightIn(v){
  const sample=pedestrianFloor(v)
  return p=>sample(p)?.(p.x,p.z)??p.y
}

test('the visual height sampler matches the five flat Avenue batches',()=>{
  const floor=heightIn(view)
  for(const [x,z,level] of [
    [-459.58,257.65,-.024],[-583.64,261.09,-.019],[-444.61,228.3364,-.014],
    [-460.2,247.4,-.009],[-441.9214,224.9168,-.008]
  ]){
    const ray=new Raycaster(new Vector3(x,.25,z),new Vector3(0,-1,0),0,.5)
    const mesh=ray.intersectObject(street,true)[0].point.y
    assert.ok(Math.abs(mesh-level)<.0001,'ground fixture changed at '+[x,z])
    assert.ok(Math.abs(floor({x,z,y:0,plan:{}})-mesh)<.0001,'wrong batch at '+[x,z])
  }
})

test('stepped, raised and custom pavements retain simulation heights across districts',()=>{
  const point={x:-459.58,z:257.65,plan:{},y:0}
  const sample=heightIn(view)
  assert.equal(sample({...point,y:5.2}),5.2)
  assert.equal(sample({...point,y:-4.5}),-4.5)
  assert.equal(sample({...point,plan:{roma:true}}),0)
  const steps={...view.district.paths[0],kind:'steps',points:[[-461,257.65],[-458,257.65]],nodes:[-1,-2]}
  const district={...view.district,paths:[...view.district.paths,steps]}
  const updated=heightIn({...view,district})
  assert.equal(updated(point),0)
  for(const flags of [{kind:'footway',bridge:true},{kind:'footway',tunnel:true}]){
    const other={...view.district,paths:[...view.district.paths,{...steps,...flags}]}
    assert.equal(heightIn({...view,district:other})(point),0)
  }
  assert.equal(sample(point),-.024,'a later streamed view rewrote the previous floor')
})

// On the last step off 8676744418 the two shoes straddle different batches.
// Measure each locked shoe independently so a planted foot cannot hide its mate.
test('both shoes can plant across the asphalt-to-paving transition',t=>{
  const life=new StreetLife(new Scene(),circuit)
  t.after(()=>life.dispose())
  life.updateDistrict(view,arrivalFixtures(start,items))
  const camera=new PerspectiveCamera(59,594/368,.055,6200)
  const p=life.traffic.people.find(n=>n.crossingId===8676744418)
  for(let frame=0;frame<=182;frame++){
    if(frame)life.step(1/60,player)
    if(frame%2)continue
    camera.position.set(p.x+5,2,p.z+2)
    camera.lookAt(p.x,p.y+.9,p.z)
    camera.updateMatrixWorld(true)
    life.draw(camera,frame/60,0)
  }
  const model=life.residentModel(p.id),body=model.root.children[0]
  model.root.updateMatrixWorld(true)
  const ids=body.geometry.attributes.skinIndex
  const terrain=street.children.filter(o=>o.isMesh&&o.material.map===tex)
  const ray=new Raycaster(),down=new Vector3(0,-1,0),v=new Vector3()
  for(const side of ['L','R']){
    assert.ok(model.motion[side].planted,'need a double stance frame')
    let nearest=Infinity
    for(let i=0;i<ids.count;i++){
      if(body.skeleton.bones[ids.getX(i)].name!=='foot.'+side)continue
      body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld)
      if(v.y>.013)continue
      ray.set(new Vector3(v.x,.25,v.z),down)
      const floor=ray.intersectObjects(terrain,false)[0]?.point
      if(floor)nearest=Math.min(nearest,Math.abs(v.y-floor.y))
    }
    assert.ok(nearest<.014,side+' stance has no contact within 14 mm, closest '+nearest+' m')
  }
})
