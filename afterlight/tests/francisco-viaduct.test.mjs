import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {Horizon} from '../src/render/horizon.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {distance,mix,projectToSegment} from '../src/world/types.ts'
import {refineAmaralApproach,refineMarineRoads} from '../src/world/marine-roads.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
city.roads=refineAmaralApproach(refineMarineRoads(city.roads))
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const view=(x,z)=>selectView(index,alt,{id:1,x,z})
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const v=view(-710,-450),d=v.district
const ids=[183827690,183827699,206853635,714482012]
const roads=ids.map(id=>d.roads.find(r=>r.id===id))
const tex=new Texture();tex.userData.sharedSurface=true
const mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
const avenue=new Avenue(v,kernel,mats)
avenue.updateMatrixWorld(true)
const label='Francisco · structure',far='Francisco · distant structure'
const structure=avenue.getObjectByName(label)
const up=(o,x,y,z,limit=15)=>new Raycaster(new Vector3(x,y,z),new Vector3(0,1,0),0,limit).intersectObject(o,true)
const release=m=>{m?.mesh.geometry.dispose();m?.mesh.material.dispose()}
const make=async(...args)=>(await import('../src/roma/francisco-viaduct.ts')).createFrancisco(...args)
after(()=>{avenue.dispose();tex.dispose()})

test('the first hit underneath each branch is a recessed concrete soffit, not reverse asphalt',()=>{
 assert.ok(structure?.isMesh,'missing Avenida de Lisboa viaduct')
 for(const [k,i,t] of [[0,0,.92],[0,1,.28],[1,5,.38],[1,10,.51],[2,2,.54],[3,1,.29]]){
   const r=roads[k],a=r.points[i],b=r.points[i+1]
   const x=mix(a[0],b[0],t),z=mix(a[1],b[1],t),y=mix(alt.get(r.nodes[i]),alt.get(r.nodes[i+1]),t)
   const first=up(avenue,x,.16,z)[0]
   assert.equal(first?.object.name,label,r.id+' '+[x,z])
   assert.ok(first.point.y<y-.30&&first.point.y>y-1.45,'underside '+first.point.y+' at deck '+y)
 }
})

test('the mapped fork and both travel corridors remain open on the original grades',()=>{
 assert.ok(structure)
 let checked=0
 for(const r of roads){
   const strip=ribbonData(kernel,r,alt,-r.width/2,r.width/2)
   for(let i=1;i<r.points.length;i++){
     const j=(i-1)*7
     const lane=(k,t,s)=>mix(mix(strip[j+k],strip[j+k+7],t),mix(strip[j+k+3],strip[j+k+10],t),s)
     for(let m=0;m<Math.ceil(distance(r.points[i-1],r.points[i]));m++){
       const t=(m+.47)/Math.ceil(distance(r.points[i-1],r.points[i]))
       for(const s of (r.lanes===1?[.28,.5,.72]:[.15,.25,.5,.75,.85])){
         const [x,y,z]=[0,1,2].map(k=>lane(k,t,s))
         assert.equal(up(structure,x,y+.12,z,2.38).length,0,'blocked road '+r.id+' '+[x,y,z])
         const support=surface(d,v.altitude,x,z,y)
         assert.equal(support.kind,'road');assert.ok(Math.abs(support.y-y)<.16)
         checked++
       }
     }
   }
 }
 assert.ok(checked>1500)
})

test('all footway and road strips below pass the bases, while Rapier can hit the stems',async()=>{
 const unit=await make(d.roads,d.paths,v.altitude,kernel)
 assert.ok(unit?.obstacles.length>=8)
 await Physics.init()
 const physics=new Physics()
 try{
   physics.replace(unit.obstacles)
   const ground=[...city.roads,...city.paths].filter(r=>!r.layer&&!r.bridge&&!r.tunnel)
   for(const box of unit.obstacles){
     assert.ok(avenue.obstacles.some(b=>b.x===box.x&&b.z===box.z))
     assert.ok(!physics.isClear(box.x,0,box.z))
     const radius=Math.hypot(box.width,box.depth)/2
     for(const r of ground)for(let i=1;i<r.points.length;i++){
       const offset=projectToSegment(box.x,box.z,r.points[i-1],r.points[i]).distance
       assert.ok(offset-radius>r.width/2+.30,'pier blocks '+r.id)
     }
     for(const r of roads)for(let i=1;i<r.points.length;i++){
       const p=projectToSegment(box.x,box.z,r.points[i-1],r.points[i])
       if(p.distance>r.width/2+radius)continue
       const y=mix(alt.get(r.nodes[i-1]),alt.get(r.nodes[i]),p.t)
       assert.ok(box.height<y-.2,'stem enters deck '+r.id)
       assert.ok(physics.isClear(box.x,y,box.z))
     }
   }
 }finally{physics.dispose();release(unit)}
})

test('a separate glazed span crosses above the Lisboa branch only with matching footway evidence',async()=>{
 const x=-747.63,z=-441.36
 assert.ok(structure)
 const heights=up(structure,x,2,z).map(hit=>hit.point.y)
 assert.ok(heights.some(y=>y>6&&y<8)&&heights.some(y=>y>9&&y<12))
 for(const paths of [[],d.paths.map(p=>p.id===192182411?{...p,layer:1}:p)]){
   const patch=await make(d.roads,paths,v.altitude,kernel)
   try{assert.equal(up(patch.mesh,x,2,z).length,0)}finally{release(patch)}
 }
})

test('missing, changed or replaced inputs never claim other bridges or suppress their treatments',async()=>{
 const [a,b,c]=roads
 const check=async(rows,heights=alt,replaced)=>assert.equal(await make(rows,d.paths,heights,kernel,replaced),undefined)
 await check(roads.slice(1));await check([...roads,b]);await check(roads,alt,c.id)
 await check(city.roads.filter(r=>r.bridge&&!ids.includes(r.id)))
 const moved=structuredClone(b);moved.points[5][1]+=.5
 const variants=[{...b,kind:'service'},{...b,lanes:2},{...b,width:5},{...b,tunnel:true},
   {...b,bridge:false},{...b,layer:0},{...b,oneway:false},{...b,nodes:[...b.nodes].reverse()},moved]
 for(const row of variants)await check([a,row,c,roads[3]])
 await check(roads,new Map(alt).set(b.nodes[10],4))
 const partial=new Avenue({...v,district:{...d,roads:d.roads.filter(r=>r!==b)}},kernel,mats)
 try{assert.equal(partial.getObjectByName(label),undefined)}finally{partial.dispose()}
})

test('one bounded near buffer hands off to one retained distant buffer, including partial views',()=>{
 const horizon=new Horizon({...d,ground:d,altitude:v.altitude},kernel,new Set())
 const coarse=horizon.getObjectByName(far)
 try{
   for(const [mesh,budget] of [[structure,16000],[coarse,3000]]){
     assert.ok(mesh?.isMesh)
     const g=mesh.geometry
     assert.ok(g.index.count>300&&g.index.count/3<=budget)
     assert.equal(g.drawRange.count,g.index.count)
     for(const name of ['normal','color','position'])assert.ok(g.getAttribute(name).array.every(Number.isFinite))
     assert.ok(g.boundingSphere.radius>70&&g.boundingSphere.radius<140)
   }
   const buffer=coarse.geometry.index
   for(const [x,z,visible] of [[-427,-510,true],[-710,-450,false],[-1190,-380,true],[-675,-454,false]]){
     horizon.replace(view(x,z).district)
     assert.equal(coarse.visible,visible)
     assert.equal(coarse.geometry.index,buffer)
   }
   let freed=0
   coarse.geometry.addEventListener('dispose',()=>freed++)
   horizon.dispose();assert.equal(freed,1)
 }finally{if(horizon.children.length)horizon.dispose()}
})
