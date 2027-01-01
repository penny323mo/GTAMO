// Static replay of an observed saloon exit at the western end of Avenida Dr. Sun Yat-Sen.
// The player crosses an opposing lane after the median. This is not a marked
// crossing or a claim about safe access through moving traffic.
// Run from afterlight/ with node --test tests/west-alight.test.mjs.
// Pass GOLD_EVIDENCE and GOLD_DIR to verify the original capture as well.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {Group,Matrix4,Quaternion,Texture,Vector3,Raycaster} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {walkFloor} from '../src/world/walks.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {projectToSegment} from '../src/world/types.ts'
import {contacts} from '../src/life/contacts.ts'
import {proportions,readLook} from '../src/actors/appearance.ts'

import {StreetLife} from '../src/life/street-life.ts'

// WebKit 594 x 368 @2, sealed candidate 0b02c91d54ad56ff7553, sun-corridor.mjs.
// The last trace predates braking. The focus shifts below exercise adjacent
// views, not measured view transitions after the end of the report.
const stopped={x:-1570.7868774977803,y:0,z:281.04773533737347,heading:-1.4621467485794186}
const alight={x:-1570.952784487785,y:0,z:279.52675707629686}
const frame={id:14,x:-1487.6342763700347,z:275.63224833592716}
const {GOLD_EVIDENCE,GOLD_DIR}=process.env
const sha=b=>createHash('sha256').update(b).digest('hex')
const loadAsset=name=>readFileSync((GOLD_DIR??'public')+'/'+name)
if(GOLD_EVIDENCE||GOLD_DIR)test('sealed scene, captured exit and pinned screenshot hashes correspond',()=>{
  assert.ok(GOLD_EVIDENCE&&GOLD_DIR)
  const version=loadAsset('version.json'),manifest=JSON.parse(version)
  const evidence=readFileSync(GOLD_EVIDENCE+'/report.json'),report=JSON.parse(evidence)
  assert.equal(sha(evidence),'492518b70815194e4dc0e5b2f3e0ee3e179bc3eda0aed767d5e4c26dbb885927')
  assert.equal(report.build,'0b02c91d54ad56ff7553')
  assert.equal(report.build,manifest.build)
  assert.equal(report.manifest,sha(version))
  for(const name of ['index.html','macao.json.gz','ribbon.wasm','assets/long.glb','assets/cuts.glb'])assert.equal(sha(loadAsset(name)),manifest.files[name])
  assert.equal(report.script,sha(readFileSync('tools/hero/sun-corridor.mjs')))
  assert.equal(report.complete,true)
  assert.deepEqual(report.errors,[])
  for(const [name,point] of Object.entries({stopped,alight})){
    const shot=report.screenshots[name]
    assert.equal(sha(readFileSync(GOLD_EVIDENCE+'/'+name+'.png')),shot.sha256)
    for(const [k,v] of Object.entries(point)){
      assert.equal(shot.before[k],v);assert.equal(shot.after[k],v)
    }
  }
  for(const [k,v] of Object.entries(frame))assert.equal(report.zones.at(-1)[k],v)
  assert.equal(report.screenshots.stopped.after.interaction,'exit')
  assert.equal(report.screenshots.alight.after.interaction,'board')
})
const data=JSON.parse(gunzipSync(loadAsset('macao.json.gz')))
await attachNamVan(data)
await clipNamVanBank(data)
attachCrossingTags(data)
// The capture was taken before this stretch ran down to its underpass. Keep the
// street level here: what is under test is the walk, not the ramp.
data.roads=refineMarineRoads(data.roads).map(r=>r.id===138279928||r.id===138279934?{...r,tunnel:false,layer:0}:r)
const index=new CityIndex(data),heights=gradedRoads(data.roads)
const kernel=await makeKernel(loadAsset('ribbon.wasm'))
const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
function nearest(road,p){
  return road.points.slice(1).map((b,i)=>({...projectToSegment(p.x,p.z,road.points[i],b),a:road.points[i],b,i})).sort((a,b)=>a.distance-b.distance)[0]
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const texture=new Texture()
texture.userData.sharedSurface=true
const mat={color:texture,normal:texture,arm:texture}
const materials={road:mat,slab:mat,walk:mat,grass:texture}
await Physics.init()
const city=new Waterfront(scenery,kernel,materials),physics=new Physics()
let zone
function load(p){
  const v=selectView(index,heights,p)
  const old=zone
  zone=new Zone(v,kernel,materials,true,resident,city)
  physics.replace(zone.obstacles)
  old?.dispose()
  zone.street.updateMatrixWorld(true)
  return v
}
function done(){zone?.dispose();physics.dispose();city.dispose();texture.dispose()}
const groundAt=(p,y=0)=>surface(zone.data.district,zone.data.altitude,p.x,p.z,y)
function ray(p) {
  const street=zone.street
  const ground=street.children.filter(m=>m.isMesh&&!m.isInstancedMesh)
  const hit=new Raycaster(new Vector3(p.x,.51,p.z),new Vector3(0,-1,0),0,.8).intersectObjects(ground,false)[0]
  return {y:hit?.point.y,kind:['asphalt','sidewalk','walk'].find(k=>hit?.object.material===street[k])??hit?.object.name}
}
const car=new Motor(physics,'car',stopped.x,stopped.z,stopped.heading)
const support=new VehicleSupport()
const fromPoint=([x,z])=>({x,z})
const round=x=>Number(x.toFixed(5))
const life=new StreetLife(new Group(),[],[car])
const points=[[-1574.6,279.98],[-1575.6,270.2],[-1586.2,270.70],[-1595.78,271.88],[-1616.08,274.72],
  [-1636.91,277.15],[-1649.73,278.55],[-1657.35,278.21],[-1664.12,275.7]].map(fromPoint)
function leave(v,size){
  physics.sizePerson(size.height,size.radius)
  const p=new Walker(physics,0,0)
  car.seated=true
  assert.ok(car.exit(p,q=>{
    const y=support.exitHeight(car,v,q)
    if(y!==undefined&&life.doorFree(q.x,y,q.z,car))return y
  }))
  assert.ok(dist(p,alight)<1e-8)
  assert.ok(Math.abs(dist(p,car)-1.53)<1e-8)
  assert.equal(p.y,0)
  assert.equal(p.yaw,stopped.heading)
  assert.ok(physics.isClear(p.x,p.y,p.z))
  assert.ok(car.canEnter(p))
  return p
}
function advance(p,yaw,run=false){
  const old={x:p.x,z:p.z}
  p.step({forward:1,yaw,run},1/60)
  car.step({},1/60)
  const h=city.motion.settle(p,old.x,old.z,groundAt(p,p.ground))
  assert.notEqual(h.kind,'sea')
  p.followGround(walkFloor(p.x,p.z)??h.y)
  const hit=contacts({cars:[],people:[]},[car],p,undefined,old)
  return {h,hit,moved:dist(p,old)}
}
function traverse(size){
  let v=load(frame)
  const p=leave(v,size)
  const changes=[],handoffs=[]
  let metres=0,ticks=0,laneEnd,walkTicks=0,roadTicks=0
  for(const [n,target] of points.entries()){
    while(dist(p,target)>.055){
      const {h,hit,moved}=advance(p,Math.atan2(target.x-p.x,target.z-p.z))
      assert.ok(!hit,'contact with the parked car while leaving')
      assert.ok(++ticks<3200&&moved>.001,'blocked near '+[p.x,p.z])
      metres+=moved
      assert.ok(physics.isClear(p.x,p.y,p.z))
      assert.equal(p.ground,0)
      assert.equal(p.y,0)
      assert.equal(p.action,'walk')
      const id=h.road?.id??h.kind
      if(changes.at(-1)!==id){
        changes.push(id)
        if(id==='land')laneEnd=metres
      }
      if(n>1){assert.equal(h.kind,'land');walkTicks++}
      else if(id===138279935)roadTicks++
      if(dist(v,p)>=82){
        const before=ray(p)
        v=load({id:v.id+1,x:p.x,z:p.z})
        assert.deepEqual(ray(p),before)
        assert.ok(physics.isClear(p.x,p.y,p.z))
        assert.equal(groundAt(p).road?.id??groundAt(p).kind,id)
        handoffs.push(before.kind)
      }
    }
    const tile=ray(p)
    assert.equal(tile.kind,n===0?'asphalt':n===points.length-1?'walk':'sidewalk')
    assert.ok(Math.abs(tile.y-p.y)<.025)
  }
  assert.deepEqual(changes,[321628336,'land',138279935,'land'])
  assert.deepEqual(handoffs,['asphalt','sidewalk'])
  const target=zone.data.district.paths.find(r=>r.id===578626214)
  assert.equal(target.kind,'footway')
  assert.ok(nearest(target,p).distance<.15)
  assert.ok(metres>102&&walkTicks>2350&&roadTicks>180)
  return {radius:round(size.radius),metres:round(metres),firstOuterStrip:round(laneEnd),ticks,walkTicks,roadTicks,
    handoffs,finish:[round(p.x),round(p.z)],fromMappedCentre:round(nearest(target,p).distance)}
}
test('an observed western alight can reach real footway surface after one opposing carriageway crossing',async t=>{
  t.after(()=>{life.dispose();done()})
  const defaults=proportions(readLook())
  await t.test('the strip in the capture is a median, not a mapped footway',()=>{
    const view=load({...alight,id:15})
    const p=leave(view,defaults),d=view.district
    const lane=d.roads.find(r=>r.id===321628336)
    assert.equal(groundAt(p).road.id,lane.id)
    const edge=lane.width/2-nearest(lane,p).distance
    assert.ok(edge>.34&&edge<.35)
    assert.equal(ray(p).kind,'asphalt')
    const foot=d.paths.map(path=>({id:path.id,...nearest(path,p)})).sort((a,b)=>a.distance-b.distance)[0]
    assert.equal(foot.id,578626214)
    assert.ok(foot.distance>90.65&&foot.distance<90.66)
    assert.equal(groundAt(foot).road.id,41895909)
    assert.equal(ray(foot).kind,'asphalt')
    assert.ok(d.crossings.some(c=>c.id===1516025622&&dist(fromPoint(c.p),foot)<.001))
  })
  await t.test('walking back into the parked body stops the player',()=>{
    const p=leave(zone.data,defaults)
    let contact=false
    for(let j=0;j<40;j++){
      const {hit}=advance(p,Math.atan2(car.x-p.x,car.z-p.z))
      if(hit)contact=true
    }
    assert.ok(contact)
    assert.ok(dist(p,car)>1.27&&dist(p,car)<1.29)
    assert.ok(car.canEnter(p))
  })
  for(const [name,size] of [['default',defaults],['largest',proportions(readLook({version:1,height:198,build:100,shoulders:100,muscle:100}))]]){
    await t.test(name+' walker clears the parked footprint, the median, and two simulated view exchanges',t=>{
      t.diagnostic(JSON.stringify(traverse(size)))
    })
  }
  await t.test('shoe stance and swing across all three raised kerbs',checkShoes)
})

// Probe real skinned trainers against the installed (float32) kerb boxes.
// The GLB textures play no part in the measurements.
async function checkShoes(t){
  const loader=new GLTFLoader()
  loader.register(()=>({name:'untexturedFit',loadTexture:()=>Promise.resolve(new Texture())}))
  async function model(name){
    const b=loadAsset('assets/'+name+'.glb')
    return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
  }
  const [long,cuts]=await Promise.all([model('long'),model('cuts')])
  const hero=fitLead(long.scene,cuts.scenes)
  t.after(()=>hero.dispose())
  const shoe=hero.root.getObjectByName('Trainers'),pos=shoe.geometry.getAttribute('position')
  const ids=[]
  for(let j=0;j<pos.count;j++)if(pos.getY(j)<.019)ids.push(j)
  const v=load({...alight,id:15}),street=zone.street
  const boxes=street.children.find(m=>m.name==='furniture-box')
  const kerbs=[],m=new Matrix4(),vec=new Vector3(),size=new Vector3(),rot=new Quaternion(),g=new Vector3()
  for(let i=0;i<boxes.count;i++){
    boxes.getMatrixAt(i,m)
    m.decompose(vec,rot,size)
    if(Math.abs(size.y-.105)>.0001||Math.abs(size.z-.14)>.0001||dist(vec,alight)>size.x*.5+17)continue
    kerbs.push({i,y:vec.y+size.y/2,axis:m.clone().invert()})
  }
  function lip(pt){
    for(const k of kerbs){
      g.copy(pt).applyMatrix4(k.axis)
      if(Math.abs(g.x)<.5&&Math.abs(g.z)<.5)return k
    }
  }
  // Cover stance, toe-off, the turning step, two update rates and three heights.
  const examples=[[179,false,1,97.1],[155,false,1,.82],[198,true,1,.29],[179,true,2,.15]]
  let landed=0,total=0,maxHover=0
  const worst=new Map()
  for(const [height,run,every,clock] of examples){
    const look=readLook({version:1,height})
    hero.dress(look)
    hero.reset()
    const p=leave(v,proportions(look))
    let frame=0
    for(const target of points.slice(0,2)){
      while(dist(p,target)>(run?.115:.055)){
        const {hit}=advance(p,Math.atan2(target.x-p.x,target.z-p.z),run)
        assert.ok(!hit&&++frame<400,'missed turn')
        if(frame%every)continue
        hero.root.position.set(p.x,p.y,p.z)
        hero.root.rotation.y=p.yaw
        hero.pose({time:clock+(frame-1)/60,speed:p.speed,action:p.action,ground:street.footGround??walkFloor})
        hero.root.updateMatrixWorld(true)
        const lowest={L:Infinity,R:Infinity}
        for(const j of ids){
          shoe.getVertexPosition(j,vec).applyMatrix4(shoe.matrixWorld)
          const side=pos.getX(j)>0?'L':'R',edge=lip(vec)
          const gap=vec.y-(edge?.y??0)
          lowest[side]=Math.min(lowest[side],Math.abs(gap))
          if(!edge)continue
          total++
          if(hero.motion[side].planted)landed++
          if(gap<(worst.get(edge.i)?.gap??Infinity))worst.set(edge.i,{gap,pt:vec.clone()})
        }
        for(const side of ['L','R'])if(hero.motion[side].planted)maxHover=Math.max(maxHover,lowest[side])
      }
    }
  }
  assert.ok(landed>0&&total>2000,'missing real shoe overlap')
  assert.equal(worst.size,3)
  for(const [i,{gap,pt}] of worst){
    const hit=new Raycaster(new Vector3(pt.x,.5,pt.z),new Vector3(0,-1,0),0,.6).intersectObject(boxes,false)[0]
    assert.equal(hit.instanceId,i)
    assert.ok(Math.abs(hit.point.y-pt.y+gap)<1e-6)
  }
  const lowest=Math.min(...Array.from(worst.values(),w=>w.gap))
  t.diagnostic(JSON.stringify({soleVertices:ids.length,total,landed,lowest,maxHover}))
  assert.ok(lowest>-.014,'outsole under a kerb by '+(-lowest*1000).toFixed(1)+' mm')
  assert.ok(maxHover<.014,'loaded sole above its support by '+(maxHover*1000).toFixed(1)+' mm')
}
