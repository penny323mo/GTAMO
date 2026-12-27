import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Matrix4,PerspectiveCamera,Raycaster,Texture,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Traffic} from '../src/life/traffic.ts'
import {arrivalFixtures,resolveArrival} from '../src/life/arrival.ts'
import {createLakeYards} from '../src/roma/lake-yards.ts'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {distance,projectToSegment} from '../src/world/types.ts'
import {entryPoint} from '../src/world/walks.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(city);await clipNamVanBank(city);attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const {scenery:data}=napePreload(index,alt,city.roads.filter(isMarineRoad))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const supplement=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
const {ways,nodes}=supplement.lakesideLink,forest=ways[1300555546].points,scrub=ways[1312959441].points
const lots=Object.values(supplement.lakeYards).map(w=>w.points)
const trail=data.ground.paths.find(p=>p.id===1461842507)
const link='Nam Van · green corridor approach',wall='Nam Van · inlet edge',bed='Nam Van · low planting'
const here=({x,z})=>x>=-1370&&x< -1100&&z>=302&&z<370
const cam=new Vector3(-1193.18,1.66,356.33)
function run(t,source=data){
 const g=createPublicWalks(source)
 t.after(()=>g.dispose())
 g.update(cam,0,0)
 g.updateMatrixWorld(true)
 return g
}
const cut=(p,line)=>Math.min(...line.slice(1).map((b,i)=>projectToSegment(...p,line[i],b).distance))
const down=new Vector3(0,-1,0)
const sample=(m,x,z)=>new Raycaster(new Vector3(x,1,z),down,0,1.2).intersectObject(m,false)

test('actual forest, scrub, exposed coast and temporary promenade stay separate',t=>{
 const g=run(t),trees=g.trees.filter(here)
 assert.deepEqual(data.ground.parks.find(p=>p.id===1300555546).points,forest)
 assert.deepEqual(trail.points,ways[1461842507].points)
 const planted=trees.filter(o=>contains(o.x,o.z,forest))
 assert.ok(planted.length>=22&&planted.length<=65,'canopy count on the 4067 m² forest = '+planted.length)
 assert.ok(planted.some(p=>p.x< -1261)&&planted.some(p=>p.x> -1140))
 for(const id of [9459090239,9459090246,9459090247])assert.ok(trees.some(p=>distance([p.x,p.z],nodes[id].point)<.001))
 assert.ok(trees.filter(p=>cut([p.x,p.z],ways[1025960468].points)<.005).length>=2)
 for(const p of trees){
   assert.ok(g.colliders.some(o=>o.x===p.x&&o.z===p.z&&o.height>1))
   const point=[p.x,p.z]
   assert.ok(contains(...point,forest)||contains(...point,scrub)||cut(point,ways[1025960468].points)<.005)
   assert.ok(data.ground.land.some(l=>contains(...point,l.points)))
   for(const lot of lots)assert.ok(!contains(...point,lot))
   for(const r of [1025960469,1025960470])assert.ok(cut(point,ways[r].points)>1.5)
 }
 const earth=g.getObjectByName(bed)
 assert.ok(earth?.receiveShadow)
 assert.ok(sample(earth,-1342,336).length)
 assert.equal(sample(earth,-1237,323).length,0,'do not overlay the original forest lawn')
 assert.equal(sample(earth,-1193,344).length,0,'keep inlet water open')
})
test('actual WASM ribbon remains 2.4 m wide and follows the entire bend without crossing asphalt',t=>{
 const g=run(t),slabs=g.getObjectByName(link),edge=g.getObjectByName(wall)
 assert.ok(slabs?.isMesh&&slabs.receiveShadow&&slabs.material.bumpMap)
 assert.ok(edge?.isMesh&&edge.geometry.attributes.position.count>96)
 const path=ribbonData(kernel,trail,alt,-1.2,1.2)
 assert.equal(path.length,trail.points.length*7)
 const ray=new Raycaster(new Vector3(-1193,-.46,344),new Vector3(0,0,1),0,8)
 const hit=ray.intersectObject(edge,false)[0]
 assert.ok(hit&&Math.abs(hit.point.z-348.84)<.1,'tie vertical face to mapped coast')
 const land=data.ground.land.find(p=>p.id===1).points,local=index.select(-1230,330,260)
 for(const m of [slabs,g.getObjectByName(bed)]){
   const p=m.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    const pt=[p.getX(i),p.getZ(i)]
    assert.ok(contains(...pt,land)||cut(pt,land)<.001)
    assert.ok(!lots.some(l=>contains(...pt,l)),'yard overlap '+pt)
    assert.notEqual(surface(local,alt,...pt,0).kind,'road','road overlap '+pt)
   }
 }
 for(let i=7;i<15*7;i+=7)for(const t of [.1,.4,.9]){
   const at=j=>path[i+j]*(1-t)+path[i+j+7]*t
   for(const f of [.04,.5,.96]){
     const x=at(0)+(at(3)-at(0))*f,z=at(2)+(at(5)-at(2))*f
     const h=sample(slabs,x,z)
     assert.ok(h.length&&h[0].point.y>-.013&&h[0].point.y<=.005,'gap or step at '+[x,z])
   }
 }
 for(const offset of [-1.27,1.27])assert.equal(sample(slabs,-1193.18,356.33+offset).length,0)
})
test('both LODs leave the bus envelope free of low branches along five local roads',t=>{
 const g=run(t),m=new Matrix4(),p=new Vector3(),meshes=g.children.filter(o=>/^park · (distant )?(bark|foliage)$/.test(o.name))
 const roads=data.roads.filter(r=>[138279932,321628439,372591207,372591211,377881814].includes(r.id))
 assert.equal(roads.length,5)
 const seen=new Set()
 let nearest=Infinity
 for(const x of [-1335,-1264,-1230,-1200,-1160,-1121]){
   g.update(new Vector3(x,1.66,329),0,0)
   for(const item of meshes)for(let i=0;i<item.count;i++){
     item.getMatrixAt(i,m)
     const [x,,z]=m.elements.slice(12,15),id=item.name+'/'+x+'/'+z
     if(!here({x,z})||seen.has(id))continue
     seen.add(id)
     const points=item.geometry.attributes.position
     for(let j=0;j<points.count;j++){
       p.fromBufferAttribute(points,j).applyMatrix4(m)
       if(p.y>3.78)continue
       for(const r of roads)for(let k=1;k<r.points.length;k++)
         nearest=Math.min(nearest,projectToSegment(p.x,p.z,r.points[k-1],r.points[k]).distance-r.width*.5)
     }
   }
 }
 assert.equal(seen.size,g.trees.filter(here).length*4)
 assert.ok(nearest>.10,'lowest lateral clearance below 3.78 m = '+nearest)
})

test('two starts, 4.3 m of running, camera arms, traffic and verges remain clear at five streamed views',async t=>{
 await Physics.init()
 const g=run(t),physics=new Physics(),trees=g.trees.filter(here),circuit=new StreetNetwork(city).routeThrough(testCircuit)
 const tex=new Texture();tex.userData.sharedSurface=true
 const m={color:tex,normal:tex,arm:tex},mat={road:m,slab:m,walk:m},yards=createLakeYards(data,mat)
 t.after(()=>{physics.dispose();yards.dispose();tex.dispose()})
 physics.sizePerson(1.98,.393)
 let minPerson=Infinity,minCar=Infinity,traffic=0,people=0
 for(const [x,z,id] of [[-1193.18,356.33,'nam-van'],[-1258.03,308.28,'macau-tower'],[-1261,303],[-1350,330],[-1090,327]]){
   const v=selectView(index,alt,{x,z,id:0}),street=new Avenue(v,kernel,mat)
   try{
     for(const tree of trees)for(const o of street.obstacles)assert.ok(Math.hypot(o.x-tree.x,o.z-tree.z)>3.85)
     const fixtures=[...street.obstacles,...g.colliders,...yards.colliders]
     physics.replace(fixtures)
     const stop=id?entryPoint(id):undefined
     if(id){
       assert.deepEqual(resolveArrival(stop,v,physics,()=>true),{x,y:0,z})
       const p=new Walker(physics,x,z),chase=new ChaseCamera(),camera=new PerspectiveCamera(56,1,.05,6200),focus=new Vector3()
       p.place(x,z,0);p.yaw=stop.yaw
       chase.update(camera,focus,p,stop,1.08,fixtures,0)
       assert.ok(chase.safe&&camera.position.distanceTo(focus)>3.1&&camera.position.y>p.y+.9)
       for(let k=0;k<70;k++){
         p.step({yaw:stop.yaw,forward:1,run:true},1/60)
         const h=surface(v.district,v.altitude,p.x,p.z,p.ground)
         assert.notEqual(h.kind,'sea');p.followGround(h.y)
       }
       assert.ok((p.x-x)*Math.sin(stop.yaw)+(p.z-z)*Math.cos(stop.yaw)>4.3)
       assert.ok(Math.abs((p.x-x)*Math.cos(stop.yaw)-(p.z-z)*Math.sin(stop.yaw))<.15)
     }
     // Use the live NPC fixture list (no extra tree colliders in main.ts).
     const sim=new Traffic(v.district,circuit,v.altitude,arrivalFixtures(stop,street.obstacles),v)
     const actor={x,z,y:0,yaw:0,speed:0,driving:false}
     for(let i=0;i<600;i++){
       sim.step(.1,actor)
       people+=sim.people.length;traffic+=sim.cars.length
       assert.ok(sim.people.length<=20&&sim.cars.length<=9)
       for(const tree of trees){
         for(const p of sim.people)minPerson=Math.min(minPerson,Math.hypot(tree.x-p.x,tree.z-p.z))
         for(const c of sim.cars)minCar=Math.min(minCar,Math.hypot(tree.x-c.x,tree.z-c.z))
       }
     }
   }finally{street.dispose()}
 }
 assert.ok(people>10000&&traffic>6000)
 assert.ok(minPerson>.8&&minCar>3.65,'closest actor/vehicle centres '+minPerson+' / '+minCar)
})

test('the four district cameras and two named views stay open under day, rain and night',t=>{
 const g=run(t)
 const views=[
   [[-1193.18,1.66,356.33],[-1393,13,310]],[[-1193.18,1.66,356.33],[-1360.9,2,419.5]],
   [[-1258.03,1.69,308.28],[-1392,9,216]],[[-1261,1.68,303],[-1544,12,198]],
   [[-1193.18,1.66,356.33],[-1468,20,302.32]],[[-1258.03,1.69,308.28],[-1900.23,85,366.24]],
 ]
 const assets=[link,wall,bed].map(name=>g.getObjectByName(name))
 assert.ok(assets.every(m=>m?.visible&&m.isMesh))
 assert.ok(assets.reduce((sum,o)=>sum+o.geometry.index.count/3,0)<8800)
 const resources=new Map()
 for(const m of assets)for(const res of [m.geometry,m.material,m.material.bumpMap,m.material.map]){
   if(!res||resources.has(res))continue
   resources.set(res,0);res.addEventListener('dispose',()=>resources.set(res,resources.get(res)+1))
 }
 const dry=assets.map(m=>m.material.roughness),day=assets[1].material.color.r,children=g.children.slice()
 for(const [night,wet] of [[0,0],[1,0],[1,1],[0,1]]){
   for(const [a,b] of views){
     const p=new Vector3(...a),dir=new Vector3(...b).sub(p)
     g.update(p,night,wet)
     g.updateMatrixWorld(true)
     const ray=new Raycaster(p,dir.clone().normalize(),0,dir.length())
     const blocking=ray.intersectObjects(g.children.filter(o=>o.visible&&o.isMesh),false)
     assert.equal(blocking.length,0,'blocked '+a+' to '+b+' by '+blocking[0]?.object.name)
     if(night)assert.ok(assets[1].material.color.r<day)
     if(wet)assert.ok(assets.every((m,i)=>m.material.roughness<dry[i]))
   }
 }
 for(let i=0;i<32;i++){
   g.update(new Vector3(-800,1.7,349),0,0)
   assert.ok(assets.every(m=>m.visible),'retain permanent bank geometry beyond near streaming radius')
   g.update(new Vector3(0,1.7,0),0,0)
   assert.ok(assets.every(m=>!m.visible))
   g.update(cam,1,1)
   assert.ok(assets.every(m=>m.visible))
 }
 assert.ok(g.children.length===children.length&&children.every((m,i)=>m===g.children[i]))
 g.dispose();g.dispose()
 assert.ok(resources.size>=8&&[...resources.values()].every(v=>v===1))
})

test('missing, duplicate, regraded or changed source footprints do not trigger the link',()=>{
 const patch=(list,id,f)=>list.map(p=>p.id===id?f(p):p)
 const move=p=>({...p,points:p.points.map(([x,z],i)=>i===4?[x+.01,z]:[x,z])})
 const ground=data.ground
 const changed=g=>({...data,ground:{...ground,...g}})
 for(const source of [
  changed({parks:ground.parks.filter(p=>p.id!==1300555546)}),
  changed({parks:patch(ground.parks,1300555546,move)}),
  changed({paths:[...ground.paths,trail]}),
  changed({paths:patch(ground.paths,1461842507,move)}),
  changed({paths:patch(ground.paths,1461842507,p=>({...p,width:3.4}))}),
  changed({land:patch(ground.land,1,p=>({...p,points:p.points.filter(([x])=>x!==-1213.9)}))}),
  {...data,roads:patch(data.roads,138279932,p=>({...p,width:p.width+1}))},
  {...data,altitude:new Map(data.altitude).set(13408744507,1)},
 ]){
   const g=createPublicWalks(source)
   try{
     assert.equal(g.getObjectByName(link),undefined)
     assert.equal(g.trees.filter(here).length,0)
     assert.ok(g.getObjectByName('藝園 · red pavers'))
   }finally{g.dispose()}
 }
})
