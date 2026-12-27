import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {distance,projectToSegment} from '../src/world/types.ts'
import {createFerreiraStation} from '../src/roma/ferreira-station.ts'
import {islands,runs,markers} from '../src/roma/ferreira-stops.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const ids=[826813133,826813134]
const eye=new Vector3(-864.74,1.68,-356.02)
function make(t){
 const m=createFerreiraStation(scenery)
 t.after(()=>m.dispose())
 return m
}
function active(m,camera=eye,night=.8,rain=.4){
 m.update(camera,night,rain)
 m.updateMatrixWorld(true)
 const out=[]
 m.traverseVisible(o=>{if(o.isMesh)out.push(o)})
 return out
}
function clearance([x,z],b){
 const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
 return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-b.width/2),Math.max(0,Math.abs(dx*s+dz*c)-b.depth/2))
}
function cast(meshes,[x,z],height,dist=5){
 return new Raycaster(new Vector3(x,height,z),new Vector3(0,1,0),0,dist).intersectObjects(meshes,false)
}
test('the terminal replaces only the two unmeasured roofs after a complete road and building match',t=>{
 const before=JSON.stringify(scenery.buildings)
 const m=make(t)
 assert.deepEqual([...m.claimed].sort(),ids)
 assert.equal(JSON.stringify(scenery.buildings),before)
 for(const id of ids){
   const b=scenery.buildings.find(q=>q.id===id)
   const shifted=structuredClone(b)
   shifted.points[1][1]+=.025
   for(const buildings of [scenery.buildings.filter(q=>q!==b),[...scenery.buildings,shifted],[...scenery.buildings,{...b,height:12}]]){
     const o=createFerreiraStation({...scenery,buildings})
     assert.equal(o.claimed.size+o.children.length+o.colliders.length,0)
     o.update(eye,0,0);o.dispose()
   }
 }
 for(const roads of [scenery.roads.filter(r=>r.id!==751603543),scenery.roads.map(r=>r.id===820959429?{...r,width:5}:r)]){
   const o=createFerreiraStation({...scenery,roads})
   assert.equal(o.children.length+o.claimed.size,0);o.dispose()
 }
})

test('four contoured islands, six continuous eaves, fourteen signed stops and two sloping glazed covers',t=>{
 const m=make(t),meshes=active(m),canopy=meshes.filter(o=>o.name.endsWith('canopies'))
 const ramps=meshes.filter(o=>o.name.endsWith('glass'))
 const signs=meshes.filter(o=>o.name.endsWith('signs'))
 assert.deepEqual(Object.keys(islands).map(Number),[792954599,792954600,792954601,792954602])
 for(const [id,q] of Object.entries(islands)){
   const area=Math.abs(q.reduce((a,[x,z],i)=>a+x*q[(i+1)%q.length][1]-z*q[(i+1)%q.length][0],0)/2)
   assert.ok(Math.abs(area-[203.62,345.33,467.73,74.85][Number(id)-792954599])<.45,id+' '+area)
 }
 assert.deepEqual(Object.keys(runs),['A','B','C','D','E','F'])
 assert.deepEqual(Object.keys(markers).sort(),['A1','A2','A3','B1','B2','B3','C1','C2','D1','D2','D3','E1','E2','E3'])
 let length=0,sampled=0
 for(const [key,{axis}] of Object.entries(runs)){
   for(let i=1;i<axis.length;i++){
     const a=axis[i-1],b=axis[i],len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
     length+=len
     for(let j=.14;j<len;j+=.43){
       for(const d of [0,-.85,.85]){
         if(d&&(Math.min(j,len-j)<.6))continue
         const point=[a[0]+j*u-d*v,a[1]+j*v+d*u]
         assert.ok(cast(canopy,point,2.3,1.6).length,key+' open roof '+point)
         sampled++
       }
     }
   }
 }
 assert.ok(length>200&&length<240)
 assert.equal(signs.length,1)
 const labels=signs[0].geometry
 assert.equal(labels.attributes.uv.count,labels.attributes.position.count)
 const centres=[]
 for(let i=0;i<labels.attributes.position.count;i+=4){
   const p=new Vector3()
   for(let j=0;j<4;j++)p.add(new Vector3().fromBufferAttribute(labels.attributes.position,i+j))
   centres.push(p.divideScalar(4))
 }
 for(const [key,[id,point]] of Object.entries(markers)){
   assert.deepEqual(city.stops.find(m=>m.id===id)?.p,point)
   assert.ok(contains(...point,islands[runs[key[0]].island]))
   assert.ok(centres.some(v=>v.y>2.12&&distance([v.x,v.z],point)<2.3),'missing sign '+key)
 }
 for(const id of ids){
   const [a,b,c,d]=city.buildings.find(b=>b.id===id).points
   const mid=t=>[0,1].map(i=>((1-t)*(a[i]+(id===ids[0]?b[i]:d[i]))+t*(c[i]+(id===ids[0]?d[i]:b[i])))/2)
   const hits=[.12,.88].map(f=>cast(ramps,mid(f),.5).at(-1)?.point.y)
   assert.ok(hits[0]>hits[1]+1.15&&hits[0]<4.8&&hits[1]>.8,JSON.stringify(hits))
 }
 console.log({length,sampled,faces:centres.length})
})

test('vehicles keep the entire local carriageway and walking lines pass each physical support',t=>{
 const m=make(t),meshes=active(m)
 const roads=city.roads.filter(o=>!o.tunnel&&!o.bridge&&!o.layer)
 const near=roads.filter(o=>o.points.some(p=>distance(p,[-877,-353])<125))
 const paths=city.paths.filter(o=>!o.layer&&!o.bridge&&!o.tunnel&&o.id>=1060223401&&o.id<=1060223416)
 assert.equal(paths.length,16)
 const posts=m.colliders.filter(q=>q.depth<.32&&q.height>2.7&&q.height<4)
 assert.ok(posts.length>=46)
 for(const b of posts){
   assert.ok(cast(meshes,[b.x,b.z],.02,3.3).length)
   assert.ok(Object.values(islands).some(p=>contains(b.x,b.z,p)))
 }
 let minWalk=Infinity,minRoad=Infinity,drives=0,walks=0
 for(const [group,isRoad] of [[near,true],[paths,false]])for(const r of group){
   for(let j=1;j<r.points.length;j++){
     const a=r.points[j-1],b=r.points[j],count=Math.ceil(distance(a,b)/.18)
     for(let i=0;i<=count;i++){
       const p=[a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count]
       if(distance(p,[-877,-353])>65)continue
       const margin=Math.min(...m.colliders.map(b=>clearance(p,b)))
       if(isRoad){drives++;minRoad=Math.min(minRoad,margin-r.width/2)}
       else{walks++;minWalk=Math.min(minWalk,margin)}
     }
   }
 }
 // No roof overhang or raised kerb protrudes above a service turn.
 let minSurface=Infinity
 const segments=[]
 for(const r of near)for(let i=1;i<r.points.length;i++)segments.push([r.points[i-1],r.points[i],r.width/2])
 for(const o of meshes){
   const attr=o.geometry.attributes.position
   for(let i=0;i<attr.count;i++){
     const x=attr.getX(i),z=attr.getZ(i)
     if(attr.getY(i)>5.1)continue
     for(const [a,b,h] of segments){
       if(x<Math.min(a[0],b[0])-h-2||z<Math.min(a[1],b[1])-h-2||x>Math.max(a[0],b[0])+h+2||z>Math.max(a[1],b[1])+h+2)continue
       minSurface=Math.min(minSurface,projectToSegment(x,z,a,b).distance-h)
     }
   }
 }
 console.log({posts:posts.length,drives,walks,minRoad,minWalk,minSurface})
 assert.ok(minRoad>.40&&minWalk>.55&&minSurface>.02)
 assert.ok(drives>4500&&walks>1000)
})

test('distance tiers reuse indexed nondegenerate surfaces, rain, atmospheric fog and finite lighting',t=>{
 const m=make(t),resources=new Set(),all=active(m)
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(const mesh of all){
   const g=mesh.geometry,mat=mesh.material,p=g.attributes.position
   for(const o of [g,mat,mat.map,mat.emissiveMap])if(o)resources.add(o)
   assert.ok(g.index&&mat.fog&&mat.depthTest&&mat.isMeshStandardMaterial)
   assert.ok(g.attributes.normal.array.every(Number.isFinite))
   for(let i=0;i<g.index.count;i+=3){
     a.fromBufferAttribute(p,g.index.getX(i))
     b.fromBufferAttribute(p,g.index.getX(i+1))
     c.fromBufferAttribute(p,g.index.getX(i+2))
     assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-12,mesh.name+' '+i)
   }
 }
 const lamps=all.find(o=>o.name.endsWith('lamps')),glass=all.find(o=>o.name.endsWith('glass'))
 active(m,eye,0,0)
 const dim=lamps.material.emissiveIntensity,dry=glass.material.roughness
 active(m,eye,1,1)
 assert.ok(lamps.material.emissiveIntensity>dim&&glass.material.roughness<dry)
 for(const [d,draws,cap] of [[780,3,6000],[216,6,16000],[5,7,28000],[780,3,6000]]){
    const list=active(m,new Vector3(-877+d,1.6,-353))
    const triangles=list.reduce((s,q)=>s+q.geometry.index.count/3,0)
    console.log({d,draws:list.length,triangles})
    assert.ok(list.length<=draws&&triangles<=cap&&triangles>500)
    assert.ok(list.every(o=>all.includes(o)))
 }
 let freed=0
 for(const q of resources)q.addEventListener('dispose',()=>freed++)
 m.dispose();m.dispose()
 assert.equal(freed,resources.size);assert.equal(m.children.length+m.colliders.length,0)
})
test('all measured bay labels have an unobstructed eye-level approach under the canopy',t=>{
 const m=make(t),meshes=active(m),panel=meshes.find(o=>o.name.endsWith('signs'))
 const {position,uv}=panel.geometry.attributes
 const names=Object.keys(markers),readable=new Set()
 for(let i=0;i<position.count;i+=4){
   const x=Math.floor(uv.getX(i)*4),y=Math.floor((1-uv.getY(i))*768/160),key=names[y*4+x]
   if(!key)continue
   const at=j=>new Vector3().fromBufferAttribute(position,i+j)
   const a=at(0),centre=a.clone().lerp(at(2),.5)
   const normal=at(1).sub(a).cross(at(3).sub(a)).normalize()
   assert.ok(distance([centre.x,centre.z],markers[key][1])<2.3,key+' wrong fascia')
   for(const side of [0,-.54,.54]){
     const eye=centre.clone().addScaledVector(normal,2.1)
     eye.y=1.63;eye.x+=normal.z*side;eye.z-=normal.x*side
     if(m.colliders.some(c=>clearance([eye.x,eye.z],c)<.32))continue
     const ray=new Raycaster(eye,centre.clone().sub(eye).normalize(),0,eye.distanceTo(centre)+.01)
     const hit=ray.intersectObjects(meshes,false)[0]
     if(hit&&hit.object===panel&&hit.point.distanceTo(centre)<.007)readable.add(key)
   }
 }
 assert.deepEqual([...readable].sort(),names.sort())
})
