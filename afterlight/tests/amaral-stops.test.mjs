import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Vector3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {distance,projectToSegment} from '../src/world/types.ts'
import {createFerreiraStation} from '../src/roma/ferreira-station.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const bays=[
  ['G',2914195639,-916.16,-325.75,5.4,-1.23,1.01,755010905],
  ['H',7474858433,-859.51,-315.05,4.6,3.09,1.79,819061609]
].map(([bay,node,x,z,a,b,d,way])=>{
 const v=new Vector3(a,0,b).normalize(),normal=new Vector3(v.z,0,-v.x)
 const q=(t,h,n=0)=>new Vector3(x,h,z).addScaledVector(v,t).addScaledVector(normal,d+n)
 assert.deepEqual(city.stops.find(s=>s.id===node).p,[x,z])
 return {bay,q,way,normal,v}
})
function make(t,source=scenery){
 const station=createFerreiraStation(source),meshes=[]
 t.after(()=>station.dispose())
 station.update(new Vector3(-875,1.6,-325),.35,.5)
 station.updateMatrixWorld(true)
 station.traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
 return {station,meshes}
}
const up=new Vector3(0,1,0)
function shelter({meshes},{q},t=0,n=0){
 const roof=meshes.filter(o=>o.name.endsWith('glass'))
 return new Raycaster(q(t,1.63,n),up,0,2).intersectObjects(roof,false)[0]?.point.y
}
function gap(p,o){
 const x=p.x-o.x,z=p.z-o.z,s=Math.sin(o.yaw),c=Math.cos(o.yaw)
 return Math.hypot(Math.max(0,Math.abs(x*c-z*s)-o.width/2),Math.max(0,Math.abs(x*s+z*c)-o.depth/2))
}
for(const bay of bays){
 test('M172 '+bay.bay+' has a continuous, curved real canopy at its recorded roadside bay',t=>{
   const m=make(t),n=[]
   for(let i=-3;i<=3;i++){
     const heights=[-.75,0,.75].map(d=>shelter(m,bay,i,d))
     assert.ok(heights.every(h=>h>2.29&&h<3.1),'open canopy at '+i+'m '+heights)
     assert.ok(heights[1]-Math.max(heights[0],heights[2])>.18)
     n.push(...heights)
   }
   t.diagnostic(JSON.stringify({bay:bay.bay,rays:n.length,min:Math.min(...n),max:Math.max(...n)}))
 })
 test('M172 '+bay.bay+' leaves room on both sides, including the road junction and mapped access',t=>{
   const {station,meshes}=make(t),{q}=bay
   const walls=station.colliders.filter(o=>gap(q(0,1),o)<4.2)
   assert.ok(walls.length>=6,'no protected bay supports')
   const surfaces=city.roads.filter(r=>!r.tunnel&&!r.layer&&!r.bridge)
   const paths=city.paths.filter(r=>!r.tunnel&&!r.layer&&!r.bridge)
   const segs=rs=>rs.flatMap(r=>r.points.slice(1).map((b,i)=>[r.points[i],b,r.width/2]))
    .filter(([a,b])=>projectToSegment(q(0,0).x,q(0,0).z,a,b).distance<22)
   let walk=Infinity,road=Infinity,board=Infinity,rays=0
   for(const [segments,foot] of [[segs(surfaces),false],[segs(paths),true]]){
     for(const [a,b,w] of segments){
       const count=Math.ceil(distance(a,b)/.05)
       for(let i=0;i<=count;i++){
         const p=new Vector3(a[0],0,a[1]).lerp(new Vector3(b[0],0,b[1]),i/count)
         for(const o of walls)if(foot)walk=Math.min(walk,gap(p,o)-w)
         else road=Math.min(road,gap(p,o)-w)
       }
     }
   }
   for(const d of [-.21,1.6])for(let s=-3.2;s<3.21;s+=.05){
     const p=q(s,.12,d)
     for(const o of walls)board=Math.min(board,gap(p,o))
     assert.equal(new Raycaster(p,up,0,2.03).intersectObjects(meshes,false).length,0)
     rays++
   }
   t.diagnostic(JSON.stringify({walk,road,board,rays}))
   assert.ok(walk>.05&&road>.4&&board>.48)
 })
}
test('G has five separate double-sided cases with daylight between them',t=>{
 const {meshes}=make(t),{q,normal}=bays[0]
 const groups=[]
 let last=false
 for(let i=0;i<=650;i++){
   const s=-3.25+i*.01
   const touch=new Raycaster(q(s,1.18,-.25),normal,0,1.38).intersectObjects(meshes,false).length>0
   if(touch&&!last)groups.push([s,s])
   if(touch)groups.at(-1)[1]=s
   last=touch
 }
 const cases=groups.filter(([a,b])=>b-a>.55)
 t.diagnostic(JSON.stringify(cases))
 assert.equal(cases.length,5)
 assert.ok(cases.every(([a,b])=>b-a<1.17))
})
test('G and H independently expose a double-sided bay letter and plate from pedestrian eye height',t=>{
 const {meshes}=make(t)
 const panel=meshes.find(o=>o.name.endsWith('signs')),{position,uv}=panel.geometry.attributes
 for(const [index,{q,v}] of bays.entries()){
   const hits=[]
   for(let i=0;i<position.count;i+=4){
     const at=j=>new Vector3().fromBufferAttribute(position,i+j)
     const centre=at(0).lerp(at(2),.5)
     if(centre.y<2.85||centre.distanceTo(q(0,3))>4.4)continue
     const n=at(1).sub(at(0)).cross(at(3).sub(at(0))).normalize()
     assert.ok(Math.abs(n.dot(v))>.99)
     const eye=centre.clone().addScaledVector(n,3);eye.y=1.63
     const ray=new Raycaster(eye,centre.clone().sub(eye).normalize(),0,4)
     const h=ray.intersectObjects(meshes,false)[0]
     if(h?.object===panel&&h.point.distanceTo(centre)<.01){
       assert.ok(uv.getY(i)<.14)
       hits.push(Math.floor(uv.getX(i)*4))
     }
   }
   assert.deepEqual(hits.sort(),[index*2,index*2,index*2+1,index*2+1])
 }
})
test('changed approach road level, line or width disables just that curb shelter',t=>{
 for(const bay of bays){
   const r=scenery.roads.find(row=>row.id===bay.way)
   const altitude=new Map(scenery.altitude);altitude.set(r.nodes.at(-2),.07)
   for(const change of [{altitude},...[
     {...r,width:r.width+.03},{...r,oneway:false},
     {...r,points:r.points.map(([x,z])=>[x+.25,z])}
   ].map(edit=>({roads:scenery.roads.map(row=>row===r?edit:row)}))]){
     const m=make(t,{...scenery,...change})
     assert.equal(shelter(m,bay),undefined)
     assert.ok(shelter(m,bays.find(b=>b!==bay)))
     assert.equal(m.station.claimed.size,2)
   }
 }
})
test('shelters have no coincident hardware faces, even in the reverse direction',t=>{
 const {meshes}=make(t),faces=new Set()
 let duplicates=0
 for(const {geometry:g} of meshes){
   const p=g.attributes.position
   for(let i=0;i<g.index.count;i+=3){
     const a=new Vector3().fromBufferAttribute(p,g.index.getX(i))
     if(!bays.some(({q})=>a.distanceTo(q(0,1.63))<4.3))continue
     const ids=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,g.index.getX(i+j)).toArray().join(','))
     const key=ids.sort().join('|')
     if(faces.has(key))duplicates++
     faces.add(key)
   }
 }
 t.diagnostic(JSON.stringify({duplicates,unique:faces.size}))
 assert.ok(faces.size>1600)
 assert.equal(duplicates,0)
})
test('all kerb stanchions intersect the paving and land on the same surface as their waiting area',t=>{
 const {meshes,station}=make(t)
 const down=new Vector3(0,-1,0)
 const land=meshes.filter(m=>m.name.endsWith('islands'))
 const frame=meshes.find(m=>m.name.endsWith('canopies')).geometry.attributes.position
 let supports=0,walking=0
 for(const {q,normal} of bays){
   const posts=station.colliders.filter(o=>gap(q(0,1),o)<4.2&&o.height>2)
   assert.ok(posts.length>=5)
   for(const {x,z} of posts){
     const p=new Vector3(x,.21,z)
     const ground=new Raycaster(p,down,0,.42).intersectObjects(land,false)[0]?.point.y
     assert.ok(Number.isFinite(ground)&&ground>-.015&&ground<.045,'uncovered verge')
     let low=Infinity
     for(let i=0;i<frame.count;i++)if(Math.hypot(frame.getX(i)-x,frame.getZ(i)-z)<.10)low=Math.min(low,frame.getY(i))
     assert.ok(low<ground,'floating support')
     const side=new Raycaster(p.addScaledVector(normal,-.82),down,0,.42).intersectObjects(land,false)[0]
     assert.ok(side&&Math.abs(ground-side.point.y)<.02)
     walking++;supports++
   }
 }
 assert.equal(supports,11)
 t.diagnostic(JSON.stringify({supports,walking}))
})
