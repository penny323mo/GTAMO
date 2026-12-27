// From afterlight: node tools/hero/start-sightlines.mjs
// AB and MJ are the only accepted views here. Never substitute the discarded
// close-ups from start-candidates.mjs. Headless geometry and motion only.
// This does not measure rasterised pixels, certify a public path or test a phone.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Texture,Vector2,Vector3} from 'three'
import {createPerson} from '../../src/actors/index.ts'
import {baseLook,proportions} from '../../src/actors/appearance.ts'
import {arrivalFixtures,resolveArrival} from '../../src/life/arrival.ts'
import {StreetLife} from '../../src/life/street-life.ts'
import {StreetPlay} from '../../src/life/street-play.ts'
import {cityProps} from '../../src/life/throwable-city.ts'
import {ChaseCamera} from '../../src/render/chase.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {Physics} from '../../src/sim/physics.ts'
import {VehicleSupport} from '../../src/sim/vehicle-support.ts'
import {Walker} from '../../src/sim/walk.ts'
import {freshProgress,resumeAt} from '../../src/ui/journey.ts'
import {napePreload,selectView} from '../../src/world/district.ts'
import {CityIndex,contains} from '../../src/world/index.ts'
import {isMarineRoad,refineAmaralApproach,refineMarineRoads} from '../../src/world/marine-roads.ts'
import {StreetNetwork,testCircuit} from '../../src/world/network.ts'
import {gradedRoads,makeKernel,surface} from '../../src/world/street.ts'
import {projectToSegment} from '../../src/world/types.ts'
import {approaches,entryPoint,findWalk,journeyStart,landmarks,walkAt,walkFloor,walks} from '../../src/world/walks.ts'

assert.equal(process.argv.length,2,'Run the complete AB and MJ suite without candidate overrides')
const sha=b=>createHash('sha256').update(b).digest('hex')
const fixed=n=>Number(n.toFixed(4))
const snapshots=[...walks,...landmarks,...approaches,...['zone-b','sun-yat-sen'].map(entryPoint)]
const shared=snapshots.map(({id})=>{
  const w=entryPoint(id)
  return [w.id,...w.point,w.yaw,w.pitch,w.zh,w.pt,w.region]
})
// Original public links, including the MGM approach to the Zona B buses.
assert.equal(new Set(shared.map(w=>w[0])).size,25)
const sharedHash=sha(JSON.stringify(shared))
assert.equal(sharedHash,'7142fe35127de3d84430d21f1301da5973596ed9de045b7726b90d5300b7b07e','Shared views changed')
function start(id,code,point,look,pitch){
  const guide=findWalk(id),active=journeyStart(guide)
  const yaw=Number(Math.atan2(look[0]-point[0],look[1]-point[1]).toFixed(12))
  const label=id==='mgm'?{zh:'澳門美高梅遠眺',pt:'Vista do MGM Macau'}:{}
  assert.deepEqual(active,{...guide,...label,point,yaw,pitch},code+' required, no historical close-up or shared fallback')
  const progress=freshProgress(active)
  assert.deepEqual(progress,{cash:300,damage:0,stop:id})
  assert.deepEqual(resumeAt({status:'loaded',revision:1,progress},false),active,code+' Continue')
  return {...active,code}
}
const starts=[start('art','AB',[127.4,67.05],[177,115],-.175),start('mgm','MJ',[-464,419],[-554,221],-.177)]
const bytes=readFileSync('public/macao.json.gz'),map=JSON.parse(gunzipSync(bytes))
map.roads=refineAmaralApproach(refineMarineRoads(map.roads))
const index=new CityIndex(map),levels=gradedRoads(map.roads),circuit=new StreetNetwork(map).routeThrough(testCircuit)
const {resident,scenery}=napePreload(index,levels,map.roads.filter(isMarineRoad))
const tower=map.buildings.find(b=>b.id===605485397)
assert.equal(tower.height,120)
const roofs={
  art:[[164.37,26.21,89.695],[191,26.21,89.695],[164.4,26.21,165.7]],
  mgm:tower.points.map(([x,z])=>[x-.64,tower.height,z+.37])
}
// Separate surfaces at the museum's corner and soffit. Checking only a mesh
// name would let a featureless wall or a shop at the foot of the tower pass.
const front=[[-615,229.85],[-599,227.75],[-580,226.7],[-560,230],[-540,225.9],[-520,227.6],[-503,228.3]]
// The three bands are staggered in west-towers.ts. One original contour
// ray touches a gold mullion. Keep the colour test on every original ray
// and separately measure actual glass visibility in seven bays per tier.
// A closer physical obstruction is reported as a miss, never a visible pane.
const bands=[['red',33,0,0],['blue',68,1.04,-.41],['gold',104,-.64,.37]]
function panes([band,y,ox,oz]){
  return [31,29,26,24,21,18,16].map(i=>{
    const [x,z]=tower.points[i],[u,v]=tower.points[i+1]
    const bays=Math.max(1,Math.round(Math.hypot(u-x,v-z)/3.51))
    // Quarter-bay points avoid both edge posts and central glazing bars.
    const t=(Math.floor(bays/2)+.25)/bays
    return [band+'Glass',x+(u-x)*t+ox,y,z+(v-z)*t+oz]
  })
}
const probes={
  art:[
    ['north',165,24.8,90],['north',167.5,17,90],['north',186,18,90],
    ['west',166,17,100],['west',166,20,120],['west',166,14,111],['west',166,16,135],
    ['soffit',165,25.91,125],['soffit',165,25.91,157]
  ],
  mgm:[...bands.flatMap(([band,y])=>front.map(([x,z])=>[band,x,y,z])),...bands.flatMap(panes)]
}
function checkHit(hit,id,part){
  assert.ok(hit,id+' '+part+' missed')
  const {object,face,point}=hit
  if(id==='art'){
    assert.match(object.name,/^east:mam:/)
    const normal=face.normal.clone().transformDirection(object.matrixWorld)
    const axis=part==='west'?'x':part==='north'?'z':'y'
    assert.ok(normal[axis]<-.95&&point.y>=(part==='soffit'?25:12),part+' face')
  }else{
    assert.match(object.name,/^west:mgm:.*:(glass|stone)$/)
    if(part.endsWith('Glass'))assert.equal(object.material.name,'glass',part+' mullion or obstruction')
    const expected=part.replace(/Glass$/,'')
    assert.equal(object.material.vertexColors,true)
    const color=object.geometry.getAttribute('color'),i=face.a
    const r=color.getX(i),g=color.getY(i),b=color.getZ(i)
    // Linear vertex colours of the actual visible facade, before lighting.
    const band=r>2*g&&g>b?'red':b>g&&g>r?'blue':r>g&&g>2*b?'gold':null
    assert.equal(band,expected,'Wrong facade colour')
    assert.equal(point.y>85.8?'gold':point.y>52.4?'blue':point.y>20.3?'red':'podium',expected)
  }
}
function inspect(zone,life,view,id,time){
  const {camera,size}=view
  life.draw(camera,time,0)
  zone.update(camera.position,0,0)
  zone.updateMatrixWorld(true)
  camera.updateMatrixWorld(true)
  const scene=[]
  zone.traverseVisible(o=>{if(o.isMesh&&o.material.visible!==false&&o.material.opacity!==0)scene.push(o)})
  const project=p=>new Vector3(...p).project(camera)
  const edge=roofs[id].map(project)
  const margin=Math.min(...edge.map(v=>(1-v.y)/2))
  assert.ok(margin>.015&&edge.every(v=>v.z>=-1&&v.z<=1),id+' '+size+' roof outside frame')
  const ray=new Raycaster(),hits={},distances=[],obstructions=[]
  const panesOnly=scene.filter(o=>o.name.startsWith('west:mgm:')&&o.material.name==='glass')
  for(const [part,...p] of probes[id]){
    const q=project(p)
    assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1&&q.z>=-1&&q.z<=1,id+' '+size+' '+part+' outside frame')
    ray.setFromCamera(new Vector2(q.x,q.y),camera)
    ray.near=camera.near;ray.far=340
    const hit=ray.intersectObjects(scene,false)[0]
    assert.ok(hit,id+' '+size+' missing first hit')
    const target=new Vector3(...p)
    if(part.endsWith('Glass')&&!panesOnly.includes(hit.object)){
      // Diagnose actual foreground coverage separately from a missing pane.
      // The underlying geometry and colour must still be correct. Never
      // add this sample to hits. The original contour probes cannot use this.
      const behind=ray.intersectObjects(panesOnly,false)[0]
      checkHit(behind,id,part)
      assert.ok(behind.point.distanceTo(target)<2&&hit.distance<behind.distance-.1)
      obstructions.push({part,object:hit.object.name,at:hit.point.toArray().map(fixed),target:p.map(fixed)})
      continue
    }
    checkHit(hit,id,part)
    assert.ok(hit.point.distanceTo(target)<2,id+' unexpected first surface')
    distances.push(hit.distance)
    hits[part]=(hits[part]??0)+1
  }
  if(id==='art')assert.deepEqual(hits,{north:3,west:4,soffit:2})
  else for(const [color] of bands)assert.equal(hits[color],7,'MGM '+color+' contour obscured')
  return {size,topMargin:fixed(margin),hits,obstructions,metres:[fixed(Math.min(...distances)),fixed(Math.max(...distances))]}
}
function route(w,zone,view){
  const [x,z]=w.point,dx=Math.sin(w.yaw),dz=Math.cos(w.yaw)
  const floors=zone.street.children.filter(o=>o.isMesh&&
    [zone.street.asphalt,zone.street.sidewalk,zone.street.walk].includes(o.material))
  const grass=zone.waterfront.reclaimed.getObjectByName('Zona B · rough grass')
  assert.ok(grass?.isMesh)
  floors.push(grass)
  const paving=w.id==='art'?'paving':'grass'
  let margin=Infinity,nearest,samples=0
  for(let i=0;i<=120;i++){
    const u=x+i*dx/20,v=z+i*dz/20
    const h=surface(view.district,view.altitude,u,v,walkFloor(u,v)??0)
    assert.equal(h.kind,'land',w.id+' road at '+i/20+' m')
    for(const r of view.district.roads){
      if(r.bridge||r.tunnel||r.layer)continue
      for(let j=1;j<r.points.length;j++){
        const gap=projectToSegment(u,v,r.points[j-1],r.points[j]).distance-r.width/2
        if(gap<margin){margin=gap;nearest=r.id}
      }
    }
    if(i%10)continue
    const ray=new Raycaster(new Vector3(u,.35,v),new Vector3(0,-1,0),0,.6)
    const top=ray.intersectObjects(floors,false)[0]?.object
    assert.equal(top===grass?'grass':top?.material===zone.street.sidewalk?'paving':'other',paving,w.id+' ground mesh')
    samples++
  }
  assert.ok(Number.isFinite(margin)&&margin>.42)
  assert.equal(samples,13)
  return {nearest,roadMargin:fixed(margin),paving,samples}
}
const sizes=[[951,585],[382,580],[932,348]],delays=[0,45,105,180],dt=1/60
const scale=proportions(baseLook).scale
function run(w,zone,view,physics,delay){
  const [x,z]=w.point,dx=Math.sin(w.yaw),dz=Math.cos(w.yaw),player=new Walker(physics,x,z)
  const hero=createPerson({variant:0}),life=new StreetLife(zone,circuit)
  life.support=new VehicleSupport()
  const play=new StreetPlay(physics,player,life,hero,zone,
    (u,v,y)=>surface(view.district,view.altitude,u,v,y).kind==='sea',()=>{})
  const city=zone.waterfront,prop=cityProps.find(p=>p.id.startsWith('walk-'+w.id+'-'))
  try{
    const fixedObjects=[...zone.street.obstacles,...(zone.roma?.colliders??city.roma.parked.colliders),
      ...city.yards.colliders,...city.gates.colliders].filter(o=>Math.abs(o.x-x)<235&&Math.abs(o.z-z)<235&&o.height!==0)
    life.updateDistrict(view,arrivalFixtures(w,fixedObjects))
    const parked=[...city.roma.parked.colliders,...city.yards.buses.map(bus=>bus.solid)]
    const at=resolveArrival(w,view,physics,(u,y,v)=>life.doorFree(u,y,v),parked)
    assert.deepEqual([at?.x,at?.z],w.point,w.id+' displaced at arrival')
    player.place(x,z,at.y);player.yaw=w.yaw
    const cameras=sizes.map(([width,height])=>{
      const aspect=width/height,fov=aspect<.78?69:aspect>1.85?56:59
      return {size:width+'x'+height,camera:new PerspectiveCamera(fov,aspect,.055,6200),focus:new Vector3(),chase:new ChaseCamera()}
    })
    let forward=0,lateral=0,arm=Infinity,npc=Infinity,eye=Infinity,minProp=Infinity,minSpeed=Infinity
    const frames=[]
    for(let i=0;i<=delay+100;i++){
      const previous={x:player.x,z:player.z}
      if(i)player.step({yaw:w.yaw,forward:i>delay?1:0,run:i>delay},dt)
      const a=player.x,b=player.z
      const ground=surface(view.district,view.altitude,a,b,player.ground)
      player.followGround(walkFloor(a,b)??ground.y)
      for(const [u,v] of [[a,b],[a+.42,b],[a-.42,b],[a,b+.42],[a,b-.42]])
        assert.equal(surface(view.district,view.altitude,u,v,player.ground).kind,'land',w.id+' capsule over traffic lane')
      const hud=walkAt(a,b)
      assert.deepEqual([hud?.id,hud?.zh,hud?.pt],[w.id,w.zh,w.pt],'Wrong HUD at '+w.code)
      assert.ok(physics.isClear(a,player.y,b,.42))
      assert.ok(!view.district.buildings.some(o=>o.base<2.1&&o.kind!=='roof'&&contains(a,b,o.points)))
      forward=(a-x)*dx+(b-z)*dz
      lateral=Math.max(lateral,Math.abs((a-x)*dz-(b-z)*dx))
      minProp=Math.min(minProp,Math.hypot(a-prop.x,b-prop.z))
      if(forward>=4)minSpeed=Math.min(minSpeed,player.speed)
      if(i){life.step(dt,player,undefined,previous);play.advance(dt)}
      assert.equal(life.stats.contacts,0)
      assert.ok(life.traffic.people.length&&life.traffic.cars.length)
      for(const {camera,focus,chase} of cameras){
        chase.update(camera,focus,player,w,scale,zone.obstacles,i?dt:0)
        assert.ok(chase.safe&&Math.abs(chase.yaw-w.yaw)<.001&&camera.position.y>player.y+.75,w.id+' camera')
        arm=Math.min(arm,camera.position.distanceTo(focus))
        const p=camera.position
        for(const person of life.traffic.people){
          npc=Math.min(npc,projectToSegment(person.x,person.z,[p.x,p.z],[a,b]).distance)
          eye=Math.min(eye,Math.hypot(person.x-p.x,person.z-p.z))
        }
      }
      if(i===delay||forward>=6)frames.push({stage:i===delay?'start':'six-metres',views:cameras.map(c=>inspect(zone,life,c,w.id,i*dt))})
      if(forward>=6)break
    }
    assert.ok(forward>=6&&lateral<.15&&Number.isFinite(minSpeed)&&minSpeed>4&&arm>3.1,w.code+' blocked')
    assert.ok(minProp>(w.id==='art'?.77:.5)&&npc>.8&&eye>1.5,w.code+' prop or pedestrian occlusion')
    assert.equal(frames.length,2)
    return {delay,metres:fixed(forward),lateral:fixed(lateral),minArm:fixed(arm),minSpeedAfter4:fixed(minSpeed),
      npcToCameraLine:fixed(npc),npcToEye:fixed(eye),propGap:fixed(minProp),contacts:life.stats.contacts,frames}
  }finally{play.dispose();life.dispose();hero.dispose()}
}

await Physics.init()
const wasm=readFileSync('public/ribbon.wasm'),kernel=await makeKernel(wasm)
const texture=new Texture();texture.userData.sharedSurface=true
const mat={color:texture,normal:texture,arm:texture},materials={road:mat,slab:mat,walk:mat}
const city=new Waterfront(scenery,kernel,materials,new Set(cityProps.map(p=>p.id)))
const physics=new Physics()
physics.sizePerson(1.98,.393)
const rows=[]
try{
  for(const w of starts){
    const view=selectView(index,levels,{id:rows.length+1,x:w.point[0],z:w.point[1]})
    const zone=new Zone(view,kernel,materials,true,resident,city)
    try{
      physics.replace(zone.obstacles)
      zone.updateMatrixWorld(true)
      const path=route(w,zone,view)
      const runs=delays.map(delay=>run(w,zone,view,physics,delay))
      let rays=0,glass=0,blocked=0
      for(const run of runs)for(const frame of run.frames)for(const view of frame.views){
        for(const [name,count] of Object.entries(view.hits)){
          if(name.endsWith('Glass'))glass+=count
          else rays+=count
        }
        // Log the measured post as blocked even when the contour is intact.
        // Any additional occluder or loss of a different pane is a regression.
        for(const miss of view.obstructions){
          assert.deepEqual([w.code,frame.stage,view.size,miss.part,miss.object,miss.target],
            ['MJ','six-metres','382x580','blueGlass','Zona B · mast and paired heads',[-542.3938,68,226.605]],
            'New glass occlusion')
          assert.ok(Math.hypot(miss.at[0]+472.4667,miss.at[1]-7.7326,miss.at[2]-397.7106)<.02)
        }
        assert.ok(view.obstructions.length<=1)
        blocked+=view.obstructions.length
      }
      assert.equal(rays,w.id==='art'?216:504)
      assert.equal(glass+blocked,w.id==='art'?0:504)
      rows.push({code:w.code,id:w.id,point:w.point,yaw:w.yaw,pitch:w.pitch,path,runs,rays,glass,blocked})
    }finally{zone.dispose()}
  }
}finally{city.dispose();physics.dispose();texture.dispose()}
assert.equal(rows.length,2)
const mj=rows.find(row=>row.id==='mgm')
const glassCoverage={visible:mj.glass,required:504,blocked:mj.blocked,unobstructed:mj.blocked===0}
console.log(JSON.stringify({physicalDevice:false,browser:false,streetReleaseCredit:0,
  script:sha(readFileSync(new URL(import.meta.url))),map:sha(bytes),asOf:map.meta.asOf,wasm:sha(wasm),
  sharedHash,sharedViews:shared.length,runs:rows.reduce((n,r)=>n+r.runs.length,0),
  contours:{visible:rows.reduce((n,r)=>n+r.rays,0),required:720},glassCoverage,rows},null,2))
