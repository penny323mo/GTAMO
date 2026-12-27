import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads,makeKernel,ribbonData} from '../src/world/street.ts'
import {Physics} from '../src/sim/physics.ts'
import {createLakeYards} from '../src/roma/lake-yards.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery:data}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const sheds=[640261101,495057830,495057831]
const down=new Vector3(0,-1,0),ray=new Raycaster()
const hit=(m,x,z)=>{ray.set(new Vector3(x,2,z),down);return ray.intersectObject(m,false)}
function make(){
 const t=new Texture();t.userData.sharedSurface=true
 const yard=createLakeYards(data,{road:{color:t,normal:t,arm:t}})
 yard.updateMatrixWorld(true)
 return {t,yard,deck:yard.getObjectByName('Lake yards · asphalt'),paint:yard.getObjectByName('Lake yards · paint')}
}
function triangles(mesh){
 const p=mesh.geometry.attributes.position,index=mesh.geometry.index.array
 const at=i=>[p.getX(i),p.getZ(i)],list=[]
 for(let i=0;i<index.length;i+=3)list.push([at(index[i]),at(index[i+1]),at(index[i+2])])
 return list
}
// Separating axes for convex footprints. A common edge has zero area.
function overlap(a,b){
 for(const p of [a,b])for(let i=0;i<p.length;i++){
   const [x,z]=p[i],[u,v]=p[(i+1)%p.length]
   const project=([x1,z1])=>(x1-x)*(z-v)+(z1-z)*(u-x)
   const m=a.map(project),n=b.map(project)
   if(Math.max(...m)<=Math.min(...n)||Math.max(...n)<=Math.min(...m))return false
 }
 return true
}
function box({x,z,yaw,width,depth}){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return [[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>[x+(u*c*width+v*s*depth)/2,z+(v*c*depth-u*s*width)/2])
}
test('the two audited 1902×1170 columns cross both lots, leaving a gap between them',()=>{
 const {yard,deck,t}=make()
 try{
   assert.ok(deck?.isMesh&&deck.receiveShadow&&deck.material.map===t&&deck.material.normalMap===t)
   const p=deck.geometry.attributes.position
   for(let i=0;i<p.count;i++)assert.ok(p.getY(i)>-.019&&p.getY(i)<-.014&&deck.geometry.attributes.normal.getY(i)>.99)
   const f=585/Math.tan(59*Math.PI/360)
   for(const [x,z,a,b,col,intervals] of [
     [-1189.29168,356.69671,-1193.10479,355.94732,400,[[8,156],[164,300]]],
     [-1254.20053,307.54280,-1258.06506,307.89158,300,[[81,126],[134,297]]],
   ]){
     const lat=(col-951)/f,h=Math.hypot(a-x,b-z)*Math.hypot(1,lat)
     const sample=s=>hit(deck,x+s*(a-x-(b-z)*lat)/h,z+s*(b-z+(a-x)*lat)/h).length
     for(const [lo,hi] of intervals){
       let n=0
       for(let s=lo+.5;s<hi;s++){const count=sample(s);assert.ok(count<=1);n+=count}
       assert.ok(n/(hi-lo)>.65,[col,lo,n].join(','))
     }
     assert.equal(sample((intervals[0][1]+intervals[1][0])/2),0)
     assert.equal(sample(intervals[0][0]-3),0)
   }
   for(const [x,z] of [[-1249,390],[-1407,437],[-1227,518]])assert.equal(hit(deck,x,z).length,1)
   for(const [x,z] of [[-1240,390],[-1193.18,356.33],[-1308.16,441.06],[-1900.23,366.24],[-1497,368]])assert.equal(hit(deck,x,z).length,0)
 }finally{yard.dispose()}
})
test('no paving, parking paint or fixtures across WASM road strips, covered buildings or the existing gate',async()=>{
 const {yard,deck,paint}=make()
 await Physics.init()
 const sim=new Physics()
 try{
   assert.ok(paint?.isMesh&&paint.receiveShadow&&paint.geometry.index.count>500)
   assert.ok(yard.colliders.length>5&&yard.colliders.length<36)
   assert.equal('buses' in yard,false)
   const bounds=yard.colliders.map(box),paving=triangles(deck),stripes=triangles(paint)
   const pieces=[...bounds,...paving,...stripes].map(poly=>({poly,x:poly.map(p=>p[0]),z:poly.map(p=>p[1])}))
   function exclude(id,p){
     const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
     const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
     const conflict=pieces.find(a=>Math.max(...a.x)>left&&Math.min(...a.x)<right&&Math.max(...a.z)>top&&Math.min(...a.z)<bottom&&overlap(a.poly,p))
     assert.ok(!conflict,JSON.stringify({id,poly:conflict?.poly,p}))
   }
   const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
   let ways=0
   sim.replace(yard.colliders)
   for(const r of data.roads){
     if(!r.points.some(([x,z])=>x>=-1510&&x<=-1120&&z>=330&&z<=566))continue
     ways++
     const line=ribbonData(kernel,r,data.altitude,-r.width/2,r.width/2)
     const pt=i=>[line[i],line[i+2]]
     for(let i=7;i<line.length;i+=7){
       exclude(r.id,[pt(i-7),pt(i-4),pt(i)])
       exclude(r.id,[pt(i),pt(i-4),pt(i+3)])
     }
   }
   assert.ok(ways>=16)
   for(const id of sheds)exclude(id,data.buildings.find(b=>b.id===id).points)
   for(const [x,z] of [[-1308.16,441.06],[-1193.18,356.33],[-1258.03,308.28]])assert.ok(sim.isClear(x,0,z,.45))
   for(let i=0;i<bounds.length;i++){
     const b=yard.colliders[i]
     assert.ok(!sim.isClear(b.x,0,b.z))
     assert.ok(!bounds.slice(i+1).some(other=>overlap(bounds[i],other)))
     assert.ok(!stripes.some(q=>overlap(bounds[i],q)))
   }
   for(const p of stripes){
     const x=(p[0][0]+p[1][0]+p[2][0])/3,z=(p[0][1]+p[1][1]+p[2][1])/3
     assert.ok(paving.some(q=>contains(x,z,q)))
   }
 }finally{sim.dispose();yard.dispose()}
})
test('service-road edits, new paths, a raised yard or a changed shed disable stale cuts and solids',()=>{
 const lanes=data.roads.filter(p=>p.id===495057833),r=lanes[0]
 const points=[[-1280,320],[-1280,556]]
 for(const scenario of [
   {...data,ground:undefined},
   {...data,roads:data.roads.filter(p=>p!==r)},
   {...data,roads:[...data.roads,r]},
   {...data,roads:data.roads.map(v=>v===r?{...v,width:v.width+1}:v)},
   {...data,roads:data.roads.map(v=>v===r?{...v,points:[v.points[0],[-1386.21,390.89]]}:v)},
   {...data,altitude:new Map(data.altitude).set(r.nodes[0],1)},
   {...data,ground:{...data.ground,paths:[...data.ground.paths,{...r,id:-1,points}]}},
   {...data,buildings:data.buildings.filter(v=>v.id!==640261101)},
   {...data,buildings:[...data.buildings,{...data.buildings[0],id:-2,points:[[-1240,380],[-1233,380],[-1233,385],[-1240,385]]}]},
 ]){
   const y=createLakeYards(scenario)
   y.update(new Vector3(-1210,1,381),1,0)
   assert.equal(y.children.length,0);assert.equal(y.colliders.length,0);y.dispose()
 }
})
test('persistent surfaces, layered detail, night and wet response, deterministic release',()=>{
 const {yard,t,deck,paint}=make()
 const assets=new Map(),track=a=>{if(!assets.has(a)){assets.set(a,0);a.addEventListener('dispose',()=>assets.set(a,assets.get(a)+1))}}
 track(t)
 const tally=()=>{let draws=0,tri=0;yard.traverseVisible(m=>{if(m.isMesh){draws++;tri+=m.geometry.index.count/3;track(m.geometry);track(m.material)}});return {draws,tri}}
 const lamp=yard.getObjectByName('Lake yards · lenses')
 const eye=new Vector3(-1190,1.2,357)
 yard.update(eye,0,0)
 const dry=deck.material.roughness,near=tally()
 assert.equal(lamp.material.emissiveIntensity,0);assert.ok(paint.visible)
 assert.ok(near.draws<=8&&near.tri<=35000)
 yard.update(eye,1,1)
 assert.ok(deck.material.roughness<dry&&lamp.material.emissiveIntensity>1)
 yard.update(new Vector3(-1660,2,435),0,0)
 const mid=tally();assert.ok(mid.tri>0&&mid.tri<near.tri)
 yard.update(new Vector3(0,2,0),0,0)
 assert.equal(tally().draws,0)
 yard.update(eye,0,0);assert.deepEqual(tally(),near)
 yard.dispose();yard.dispose()
 assert.equal(yard.children.length,0)
 for(const [obj,n] of assets)assert.equal(n,obj===t?0:1)
})
test('at the actual eye height the perimeter leaves both courts readable along each camera column',()=>{
 const {yard,deck,paint}=make()
 try{
   for(const [x,y,z,a,b,col,ranges] of [
     [-1189.29168,1.24007,356.69671,-1193.10479,355.94732,400,[[8,156],[164,300]]],
     [-1254.20053,1.04929,307.54280,-1258.06506,307.89158,300,[[81,126],[134,297]]],
   ]){
     const eye=new Vector3(x,y,z),lat=(col-951)*Math.tan(59*Math.PI/360)/585
     const h=Math.hypot(a-x,b-z)*Math.hypot(1,lat)
     for(const [lo,hi] of ranges){
       let available=0,visible=0
       for(let d=lo+.5;d<hi;d+=3){
         const u=x+d*(a-x-(b-z)*lat)/h,v=z+d*(b-z+(a-x)*lat)/h
         if(!hit(deck,u,v).length)continue
         available++
         const to=new Vector3(u,-.0155,v).sub(eye).normalize()
         const first=new Raycaster(eye,to,.1,d+.5).intersectObject(yard,true)[0]?.object
         if(first===deck||first===paint)visible++
       }
       assert.ok(available>10&&visible/available>.5,JSON.stringify({col,lo,visible,available}))
     }
   }
 }finally{yard.dispose()}
})
test('no new park overlap, deck on the lake or blocked sightline to the tower',()=>{
 const {yard,deck}=make()
 try{
   const park=city.parks.find(p=>p.id===192180023)
   for(const q of triangles(deck)){
     for(const p of q)assert.ok(!contains(...p,park.points))
   }
   for(const a of [new Vector3(-1189.29168,1.24007,356.69671),new Vector3(-1254.20053,1.04929,307.54280)]){
     const dir=new Vector3(-1900.23,10,366.24).sub(a).normalize()
     assert.equal(new Raycaster(a,dir,.1,715).intersectObject(yard,true).length,0)
   }
   for(const key of ['parks','water']){
     const patch={id:-35,points:[[-1450,445],[-1200,445],[-1200,470],[-1450,470]]}
     const changed=createLakeYards({...data,ground:{...data.ground,[key]:[...data.ground[key],patch]}})
     try{assert.equal(changed.children.length,0,key);assert.equal(changed.colliders.length,0,key)}
     finally{changed.dispose()}
   }
 }finally{yard.dispose()}
})
