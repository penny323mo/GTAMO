// Run from afterlight: node tools/hero/start-candidates.mjs [candidate names...]
// Historical near-field comparisons only. These are NOT valid game starts.
// Keep the original 65 m lens and geometry gates. Use start-sightlines.mjs
// separately to validate the selected AB and MJ journey views.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Texture,Raycaster,Vector2,Vector3} from 'three'
import {CityIndex,contains} from '../../src/world/index.ts'
import {gradedRoads,surface,makeKernel} from '../../src/world/street.ts'
import {napePreload,selectView} from '../../src/world/district.ts'
import {isMarineRoad,refineAmaralApproach,refineMarineRoads} from '../../src/world/marine-roads.ts'
import {findWalk,journeyStart,walkFloor,walkAt} from '../../src/world/walks.ts'
import {projectToSegment} from '../../src/world/types.ts'
import {StreetNetwork,testCircuit} from '../../src/world/network.ts'
import {StreetLife} from '../../src/life/street-life.ts'
import {arrivalFixtures,resolveArrival} from '../../src/life/arrival.ts'
import {VehicleSupport} from '../../src/sim/vehicle-support.ts'
import {Physics} from '../../src/sim/physics.ts'
import {Walker} from '../../src/sim/walk.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {ChaseCamera} from '../../src/render/chase.ts'
const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
data.roads=refineAmaralApproach(refineMarineRoads(data.roads))
const index=new CityIndex(data),heights=gradedRoads(data.roads),[c,s]=data.meta.rotation
const fixed=n=>Number(n.toFixed(4))
const facing=(point,look)=>Number(Math.atan2(look[0]-point[0],look[1]-point[1]).toFixed(12))
const plan=(id,name,point,look,pitch)=>({id,name,point,look,pitch,yaw:facing(point,look)})
// The first two art candidates follow the mapped transverse walk segments.
// At the hotel, test the paved strip between Avenida Dr. Sun Yat-Sen and the
// south return, then the east side. No surveyed right of way is implied.
const reference=(...args)=>({...plan(...args),reference:true})
const candidates=[
  reference('art','art-north',[151.5,99.671],[166.2,99.706],-.15),
  plan('art','art-door',[153.6,153.103],[166.3,153.118],-.15),
  plan('art','art-corner',[161.69,73.64],[178.3,92],-.15),
  reference('mgm','mgm-apron',[-482,240],[-494,228],-.164),
  plan('mgm','mgm-corner',[-479.3,238.5],[-498,232.5],-.164),
  plan('mgm','mgm-front',[-484,242],[-496.5,232.6],-.164),
  plan('mgm','mgm-east',[-475.9,218],[-479.5,197],-.164)
]
const args=process.argv.slice(2),picks=candidates.filter(w=>!args.length||args.includes(w.name))
if(!picks.length||args.some(a=>!picks.some(p=>p.name===a)))throw Error('Unknown candidate')
// Never let a change of product coordinates rename a near shot or count it
// as the selected start. The two reference shots must still pass individually.
for(const candidate of candidates){
  const [x,z]=journeyStart(findWalk(candidate.id)).point
  if(Math.hypot(x-candidate.point[0],z-candidate.point[1])<.01)
    throw Error(candidate.name+' is a comparison only, not a permitted journey start')
}
function distance(x,z,way){
  let d=Infinity
  for(let j=1;j<way.points.length;j++)d=Math.min(d,projectToSegment(x,z,way.points[j-1],way.points[j]).distance)
  return d
}
function source(view,w){
  let margin=Infinity,hazard,pathOffset=0,way
  const [x,z]=w.point,dx=Math.sin(w.yaw),dz=Math.cos(w.yaw)
  const paths=view.district.paths.filter(p=>p.kind==='footway'&&!p.layer&&!p.bridge&&!p.tunnel)
  const nearest=paths.map(p=>[p,distance(x,z,p)]).sort((a,b)=>a[1]-b[1])[0]?.[0]
  for(let n=0;n<=120;n++){
    const u=x+dx*n/20,v=z+dz*n/20
    if(nearest)pathOffset=Math.max(pathOffset,distance(u,v,nearest))
    for(const road of view.district.roads){
      if(road.bridge||road.tunnel||road.layer)continue
      const gap=distance(u,v,road)-road.width/2
      if(gap<margin){margin=gap;way=road.id}
    }
    if(!hazard){
      const h=surface(view.district,view.altitude,u,v,walkFloor(u,v)??0)
      if(h.kind!=='land')hazard={metres:n/20,kind:h.kind,way:h.road?.id}
    }
  }
  return {hazard,margin:fixed(margin),road:way,footway:nearest?.id,footwayOffsetMax:fixed(pathOffset)}
}
function subject(object){
  for(let o=object;o;o=o.parent)if(o.name==='east:mam'||o.name==='west:mgm')return o.name
  return object.name||object.parent?.name||object.material?.name||'other'
}
function facade(zone,camera,id){
  zone.update(camera.position,0,0)
  zone.updateMatrixWorld(true)
  camera.updateMatrixWorld(true)
  const meshes=[]
  zone.traverseVisible(o=>{if(o.isMesh&&o.material.visible!==false&&o.material.opacity!==0)meshes.push(o)})
  const rays=new Raycaster(),wanted=id==='art'?'east:mam':'west:mgm',samples=[]
  // Test first hits in the actual chase view, including neighbouring buildings,
  // parked scenery and street furniture. Points are above the avatar's torso.
  for(const [x,y] of [[0,.12],[-.21,.12],[.21,.12],[0,.33],[-.21,.33],[.21,.33]]){
    rays.setFromCamera(new Vector2(x,y),camera)
    rays.near=camera.near;rays.far=65
    const hit=rays.intersectObjects(meshes,false)[0]
    samples.push(hit?[subject(hit.object),fixed(hit.distance)]:null)
  }
  return {hits:samples.filter(h=>h?.[0]===wanted).length,samples}
}
await Physics.init()
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
const tex=new Texture();tex.userData.sharedSurface=true
const mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
const city=new Waterfront(scenery,kernel,mats)
const physics=new Physics()
physics.sizePerson(1.98,.393)
const circuit=new StreetNetwork(data).routeThrough(testCircuit)
const results=[]
console.log(JSON.stringify({comparisonOnly:true,rayLimit:65,source:data.meta.sha256,asOf:data.meta.asOf,physicalDevice:false,streetReleaseCredit:0}))
let seq=0
try{
  for(const w of picks){
    const [x,z]=w.point,dx=Math.sin(w.yaw),dz=Math.cos(w.yaw)
    const live=journeyStart(findWalk(w.id))
    const view=selectView(index,heights,{x,z,id:++seq})
    const result={...w,azimuth:fixed((Math.atan2(c*dx+s*dz,s*dx-c*dz)*180/Math.PI+360)%360),
      activePoint:live.point,previous:findWalk(w.id).point,label:walkAt(x,z)?.id??null,route:source(view,w)}
    const zone=new Zone(view,kernel,mats,true,resident,city)
    const life=new StreetLife(zone,circuit)
    life.support=new VehicleSupport()
    try{
      const fail=[]
      physics.replace(zone.obstacles)
      const fixtures=[...zone.street.obstacles,...(zone.roma?.colliders??city.roma.parked.colliders),
        ...city.yards.colliders,...city.gates.colliders].filter(o=>Math.abs(o.x-x)<235&&Math.abs(o.z-z)<235&&o.height!==0)
      life.updateDistrict(view,arrivalFixtures(w,fixtures))
      const parked=[...city.roma.parked.colliders,...city.yards.buses.map(bus=>bus.solid)]
      const at=resolveArrival(w,view,physics,(x,y,z)=>life.doorFree(x,y,z),parked)
      if(!at||at.x!==x||at.z!==z)fail.push('arrival')
      if(result.route.hazard||result.route.margin<.42)fail.push('road')
      const walker=new Walker(physics,x,z),ground=surface(view.district,view.altitude,x,z,0)
      walker.place(x,z,walkFloor(x,z)??ground.y)
      walker.yaw=w.yaw
      const cameras=[[951,585],[382,580]].map(([width,height])=>({
        camera:new PerspectiveCamera(56,width/height,.05,6200),focus:new Vector3(),chase:new ChaseCamera()}))
      let forward=0,lateral=0,minArm=Infinity,frames=0,minimumSpeed=Infinity
      const samples=[]
      for(let i=0;i<=100;i++){
        const previous={x:walker.x,z:walker.z}
        if(i)walker.step({yaw:w.yaw,forward:1,run:true},1/60)
        const a=walker.x,b=walker.z,h=surface(view.district,view.altitude,a,b,walker.ground)
        walker.followGround(walkFloor(a,b)??h.y)
        if(i)life.step(1/60,walker,undefined,previous)
        for(const [sx,sz] of [[0,0],[.42,0],[-.42,0],[0,.42],[0,-.42]]){
          if(surface(view.district,view.altitude,a+sx,b+sz,walker.ground).kind!=='land')fail.push('surface')
        }
        // The HUD belongs to the live arrival. Repeat the same movement in
        // its local frame, without restoring labels at discarded viewpoints.
        if(w.reference){
          const turn=live.yaw-w.yaw,cos=Math.cos(turn),sin=Math.sin(turn)
          const u=live.point[0]+(a-x)*cos+(b-z)*sin,v=live.point[1]+(b-z)*cos-(a-x)*sin
          if(walkAt(u,v)?.id!==w.id)fail.push('label')
        }
        if(!physics.isClear(a,walker.y,b,.42))fail.push('clearance')
        if(view.district.buildings.some(o=>o.base<2.1&&o.kind!=='roof'&&contains(a,b,o.points)))fail.push('footprint')
        forward=(a-x)*dx+(b-z)*dz
        lateral=Math.max(lateral,Math.abs((a-x)*dz-(b-z)*dx))
        if(forward>=4)minimumSpeed=Math.min(minimumSpeed,walker.speed)
        for(const {camera,focus,chase} of cameras){
          chase.update(camera,focus,walker,w,1.08,zone.obstacles,i?1/60:0)
          if(!chase.safe||camera.position.y<=walker.y+.75)fail.push('camera')
          minArm=Math.min(minArm,camera.position.distanceTo(focus))
        }
        frames++
        if(i===0||forward>=6){
          for(const {camera} of cameras){
            life.draw(camera,i/60,0)
            const d=facade(zone,camera,w.id)
            samples.push(d)
            if(d.hits<4)fail.push('facade')
          }
        }
        if(forward>=6)break
      }
      if(forward<6||lateral>=.15||minimumSpeed<=4)fail.push('run')
      if(minArm<=3.1)fail.push('arm')
      // Check the actual road, paved-land and footway meshes at ground height as
      // well as surface(). The generic pavement does not prove a public footway.
      const floors=zone.street.children.filter(o=>o.isMesh&&[zone.street.asphalt,zone.street.sidewalk,zone.street.walk].includes(o.material))
      const pavement={}
      for(let k=0;k<=12;k++){
        const ray=new Raycaster(new Vector3(x+dx*k/2,.35,z+dz*k/2),new Vector3(0,-1,0),0,.6)
        const top=ray.intersectObjects(floors,false)[0]
        const material=top?.object.material
        const kind=material===zone.street.walk?'path':material===zone.street.sidewalk?'paving':material===zone.street.asphalt?'road':'none'
        pavement[kind]=(pavement[kind]??0)+1
        if(kind==='road'||kind==='none')fail.push('paving')
      }
      if(life.stats.contacts||!life.traffic.people.length||!life.traffic.cars.length)fail.push('traffic')
      const traffic={people:life.traffic.people.length,cars:life.traffic.cars.length,contacts:life.stats.contacts}
      Object.assign(result,{frames,pavement,at,traffic,forward:fixed(forward),lateral:fixed(lateral),minArm:fixed(minArm),
        minSpeedAfter4:fixed(minimumSpeed),samples,fail:[...new Set(fail)]})
      results.push(result)
      console.log(JSON.stringify(result))
    }finally{life.dispose();zone.dispose()}
  }
}finally{city.dispose();physics.dispose();tex.dispose()}
if(results.some(r=>r.reference&&r.fail.length))process.exitCode=1
for(const id of new Set(picks.map(w=>w.id)))if(!results.some(r=>r.id===id&&!r.fail.length))process.exitCode=1
