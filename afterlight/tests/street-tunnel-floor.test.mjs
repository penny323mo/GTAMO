import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Scene,Texture,Vector3} from 'three'
import {StreetLife} from '../src/life/street-life.ts'
import {pedestrianFloor} from '../src/life/pedestrian-floor.ts'
import {Avenue} from '../src/render/avenue.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const focus={id:1,x:-1870,z:228}
const live=selectView(new CityIndex(city),gradedRoads(city.roads),focus)
const tunnel=live.district.paths.find(r=>r.id===578626213)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const probe={x:-1867.593,z:227.831,y:0,plan:{}}

function fixture(t,override){
  assert.ok(tunnel?.tunnel&&tunnel.layer===-1&&tunnel.kind==='footway')
  assert.deepEqual(tunnel.nodes,[4281460182,6665414670])
  const paths=live.district.paths.map(r=>r===tunnel&&override?{...r,...override}:r)
  const view={...live,district:{...live.district,paths}}
  const tex=new Texture()
  tex.userData.sharedSurface=true
  const m={color:tex,arm:tex,normal:tex}
  const street=new Avenue(view,kernel,{road:m,slab:m,walk:m})
  t.after(()=>{street.dispose();tex.dispose()})
  street.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.5)
  const rendered=(x,z)=>{
    ray.ray.origin.set(x,.25,z)
    const hit=ray.intersectObject(street,true)[0]
    assert.ok(hit,'no surface under '+[x,z])
    return hit.point.y
  }
  return {view,street,rendered,sample:pedestrianFloor(view)}
}

// Compare the same XZ trace at ground level, below it and above it. An
// omitted path-only altitude must not promote a different layer to y=0.
for(const [label,override,expected] of [
  ['mapped tunnel',undefined,-.024],
  ['at-grade footway',{layer:0,tunnel:false},-.014],
  ['elevated bridge',{layer:1,tunnel:false,bridge:true},-.024],
  ['lower layer without a tunnel tag',{layer:-1,tunnel:false},-.024],
]){
  test('Sai Van surface height over 578626213 · '+label,t=>{
    const {rendered,sample}=fixture(t,override)
    const visible=rendered(probe.x,probe.z)
    assert.ok(Math.abs(visible-expected)<.0001,'incorrect control surface '+visible)
    const floor=sample(probe)
    assert.ok(floor)
    assert.ok(Math.abs(floor(probe.x,probe.z)-visible)<.001,'NPC height '+floor(probe.x,probe.z)+' vs mesh '+visible)
    for(const y of [-4.5,5.2])assert.equal(sample({...probe,y}),undefined)
    assert.equal(sample({...probe,plan:{roma:true}}),undefined)
  })
}

test('resident 910520546 keeps ground contact while crossing above the Sai Van tunnel',t=>{
  const {view,street,rendered}=fixture(t)
  const life=new StreetLife(new Scene(),new StreetNetwork(city).routeThrough(testCircuit))
  t.after(()=>life.dispose())
  life.updateDistrict(view,street.obstacles)
  const player={x:focus.x,z:focus.z,y:0,ground:0,yaw:0,speed:0}
  const camera=new PerspectiveCamera(59,594/368,.055,6200)
  camera.position.set(-1865,2,233)
  camera.lookAt(-1868,1,228)
  camera.updateMatrixWorld(true)
  const p=life.traffic.people.find(person=>person.id===910520546)
  assert.ok(p&&p.plan.kind==='walk')
  let inside=0,outside=0,worst=0,jump=0,previous
  for(let frame=0;frame<=420;frame++){
    if(frame)life.step(1/60,player)
    if(frame%2)continue
    life.draw(camera,frame/60,0)
    const model=life.residentModel(p.id)
    if(!model?.root.parent||Math.hypot(p.x-probe.x,p.z-probe.z)>1.65){previous=undefined;continue}
    const meshY=rendered(p.x,p.z),modelY=model.root.position.y
    assert.ok(Math.abs(meshY+.024)<.0001,'fixture must stay on a single level pavement')
    if(Math.hypot(p.x-probe.x,p.z-probe.z)<.35)inside++
    else if(p.x> -1867)outside++
    worst=Math.max(worst,Math.abs(modelY-meshY))
    if(previous!==undefined)jump=Math.max(jump,Math.abs(modelY-previous))
    previous=modelY
  }
  t.diagnostic(JSON.stringify({inside,outside,worst,jump}))
  assert.ok(inside&&outside,'resident must cross the projected tunnel boundary')
  assert.ok(jump<.001&&worst<.001,'vertical pop on flat pavement '+JSON.stringify({jump,worst}))
})
