import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Horizon} from '../src/render/horizon.ts'
import {createGrandLisboa} from '../src/roma/grand-lisboa.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),{scenery}=napePreload(index,gradedRoads(city.roads))
const ids=[192182404,192182405],parcel=ids.map(id=>scenery.buildings.find(b=>b.id===id))
const x=-806.33,z=-526.44,a=Math.atan2(24.55,57.85),c=Math.cos(a),s=Math.sin(a)
const local=(u,h,v)=>new Vector3(x+c*u-s*v,h,z+s*u+c*v)
const camera=local(0,1.68,96)
const all=(g,eye=camera,night=.85,rain=0)=>{
  g.update(eye,night,rain);g.updateMatrixWorld(true)
  const meshes=[]
  g.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  return meshes
}
function model(t){
 const g=createGrandLisboa(scenery)
 t.after(()=>g.dispose())
 return g
}
function hit(meshes,origin,to){
 const ray=new Raycaster(origin,to.clone().sub(origin).normalize(),0,origin.distanceTo(to))
 return ray.intersectObjects(meshes,false)[0]?.point
}
test('both stamped ways replace precisely two generic facades and reject conflicting surveys',t=>{
 const before=JSON.stringify(parcel),g=model(t)
 assert.deepEqual([...g.claimed].sort(),ids)
 const extras=scenery.buildings.filter(b=>[823044815,826813158,699456294].includes(b.id))
 const h=new Horizon({buildings:[...parcel,...extras],roads:[]},undefined,g.claimed)
 t.after(()=>h.dispose())
 for(const id of ids)assert.equal(h.visibleBuilding(id),false)
 for(const b of extras)assert.ok(h.visibleBuilding(b.id))
 for(const [id,b] of parcel.entries()){
   const other=parcel[1-id],bad=structuredClone(b)
   bad.points.at(-1)[0]+=.35
   for(const rows of [[bad,other],[b],[...parcel,bad],[other,{...b,height:0}]]){
     const q=createGrandLisboa({...scenery,buildings:rows})
     assert.equal(q.claimed.size+q.colliders.length+q.children.length,0)
     q.update(camera,1,1);q.dispose()
   }
 }
 assert.equal(JSON.stringify(parcel),before)
})
test('the waist, paired setbacks, concave brow, dome and tip survive a streamed round trip',t=>{
 const g=model(t)
 for(const d of [1020,290,95,1550,94]){
   const meshes=all(g,local(0,1.7,d))
   const max=new Box3().setFromObject(g).max.y
   assert.ok(Math.abs(max-258)<.03,String(max))
   function span(y){
     const q=local(-90,y,0),p=local(90,y,0),l=hit(meshes,q,p),r=hit(meshes,p,q)
     assert.ok(l&&r,'gap at '+y)
     return l.distanceTo(r)
   }
   const waist=span(89)
   assert.ok(waist>55&&waist<66,String(waist))
   assert.ok(span(149)>waist+23&&span(190)>waist+14)
   assert.ok(span(149)>span(153)+3&&span(175)>span(180)+3)
   assert.ok(span(225)>10&&span(225)<36&&span(241)<13)
   const roof=u=>hit(meshes,local(u,235,0),local(u,185,0))?.y
   assert.ok(roof(41)>roof(22)+1.4&&roof(-41)>roof(-22)+1.4)
 }
})
test('the spherical facade recedes above and below the equator, with a deep covered threshold',t=>{
 const g=model(t),meshes=all(g)
 const depth=(u,y)=>{
   const from=local(u,y,110),p=hit(meshes,from,local(u,y,-30))
   assert.ok(p,'no front '+[u,y])
   return 110-p.distanceTo(from)
 }
 const mid=depth(0,28)
 assert.ok(mid>55&&mid<64,String(mid))
 assert.ok(mid>depth(0,48)+5&&mid>depth(0,10)+2)
 assert.ok(mid>depth(32,28)+3&&mid>depth(-32,28)+3)
 assert.ok(depth(0,2)<mid-3.5)
 for(const [xx,zz] of [[-980.8,-249.74],[-841.97,-363.38],[-864.74,-356.02],[-882.66,-741.68]]){
   assert.ok(hit(meshes,new Vector3(xx,1.68,zz),local(0,134,0)))
 }
})
test('the porte-cochere faces the public walk and keeps the adjoining carriageways open',t=>{
 const g=model(t),meshes=all(g)
 function clearance(x,z,b){
   const dx=x-b.x,dz=z-b.z,u=Math.cos(b.yaw),v=Math.sin(b.yaw)
   return Math.hypot(Math.max(0,Math.abs(u*dx-v*dz)-b.width/2),Math.max(0,Math.abs(v*dx+u*dz)-b.depth/2))
 }
 assert.ok(g.colliders.length>20)
 for(const q of g.colliders)assert.ok(contains(q.x,q.z,parcel[0].points),'outside podium '+JSON.stringify(q))
 const roads=[...city.roads,...city.paths].filter(o=>o.layer===0&&!o.tunnel&&!o.bridge)
 let probes=0,roof=0
 const ids=new Set()
 for(const r of roads)for(let j=1;j<r.points.length;j++){
   const [ax,az]=r.points[j-1],[bx,bz]=r.points[j],len=Math.hypot(bx-ax,bz-az)
   if(Math.hypot(ax-x,az-z)>len+135)continue
   const n=Math.ceil(len/.22)
   for(let i=0;i<=n;i++){
     const xx=ax+(bx-ax)*i/n,zz=az+(bz-az)*i/n
     if(Math.hypot(xx-x,zz-z)>114)continue
     ids.add(r.id);probes++
     for(const b of g.colliders)assert.ok(clearance(xx,zz,b)>r.width/2+.3,'road '+[r.id,xx,zz])
     if(r.id===823044813||r.id===823044816||r.id===823044814){
       if(i%5)continue
       roof++
       const clipping=hit(meshes,new Vector3(xx,.06,zz),new Vector3(xx,5.1,zz))
       assert.ok(!clipping,'clearance '+[r.id,xx,zz])
     }
   }
 }
 for(const i of [823044813,823044816,823044814,192182433])assert.ok(ids.has(i))
 console.log('Grand Lisboa',probes,'road/path samples',roof,'ground clearances')
 assert.ok(roof>120&&probes>1500)
})
test('bounded PBR batches retain normals, wet response, scene fog and single ownership',t=>{
 const g=model(t),meshes=all(g),resources=new Set()
 const p=new Vector3(),q=new Vector3(),r=new Vector3()
 for(const m of meshes){
   const {geometry:b,material:mat}=m
   resources.add(b);resources.add(mat)
   assert.ok(mat.fog&&mat.depthTest&&mat.depthWrite)
   const pos=b.attributes.position,ix=b.index
   assert.ok(b.attributes.normal.array.every(Number.isFinite))
   for(let i=0;i<ix.count;i+=3){
     p.fromBufferAttribute(pos,ix.getX(i));q.fromBufferAttribute(pos,ix.getX(i+1));r.fromBufferAttribute(pos,ix.getX(i+2))
     assert.ok(q.sub(p).cross(r.sub(p)).lengthSq()>1e-12,'degenerate at '+m.name+' '+i)
   }
 }
 const glass=meshes.find(o=>o.material.roughness<.35&&o.material.metalness>.3)
 assert.ok(glass)
 const dry=glass.material.roughness
 const day=all(g,camera,0,0)
 assert.ok(day.length<all(g,camera,1,1).length)
 assert.ok(glass.material.roughness<dry)
 let freed=0
 for(const o of resources)o.addEventListener('dispose',()=>freed++)
 for(const [d,draws,tris] of [[1850,3,16000],[340,5,44000],[93,7,70000],[1850,3,16000]]){
   const m=all(g,local(0,1.7,d)),n=m.reduce((s,t)=>s+t.geometry.index.count/3,0)
   console.log('Grand Lisboa',d,m.length,n)
   assert.ok(m.length<=draws&&n<=tris&&n>2700)
   assert.ok(m.every(o=>meshes.includes(o)))
 }
 g.dispose();g.dispose()
 assert.equal(freed,resources.size);assert.equal(g.children.length,0)
})

test('the eastern rotunda has stepped horizontal returns and no sloping filler wall behind the arcade',t=>{
 const g=model(t),surfaces=all(g)
 let longSlopes=0
 for(const m of surfaces){
   const {attributes:{position:p},index:ix}=m.geometry
   for(let i=0;i<ix.count;i+=3){
     const tri=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,ix.getX(i+j)))
     const [a,b,c]=tri
     if(tri.some(v=>v.y<10.75||v.y>42.5)||tri.every(v=>v.x<37))continue
     const area=b.clone().sub(a).cross(c.clone().sub(a)).length()/2
     if(area>25&&Math.max(...tri.map(v=>v.y))-Math.min(...tri.map(v=>v.y))>7.2)longSlopes++
   }
 }
 assert.equal(longSlopes,0,'exposed diagonal podium slab')
})
test('the bronze entrance display and upper identity band follow the two curved fronts in the same material batch',t=>{
 const g=model(t),meshes=all(g)
 const skin=meshes.find(m=>m.material.map)
 assert.ok(skin?.geometry?.attributes.uv)
 const {uv,position}=skin.geometry.attributes
 const inlay=[]
 for(let i=0;i<uv.count;i++){
   assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)))
   if(uv.getX(i)>.04&&uv.getY(i)>.1)inlay.push([position.getY(i),position.getZ(i)])
 }
 assert.ok(inlay.filter(([y,z])=>y>193&&z>11).length>=16,'missing curved sign')
 assert.ok(inlay.filter(([y,z])=>y>9&&y<29&&z>48).length>=12,'missing entrance display')
 let freed=0
 skin.material.map.addEventListener('dispose',()=>freed++)
 g.dispose();g.dispose()
 assert.equal(freed,1)
})

test('both light panels glow in place without backlighting the curtain wall or the mirror facets',t=>{
 const g=model(t),meshes=all(g,camera,0)
 const layers=meshes.filter(m=>m.material.map)
 assert.equal(layers.length,2)
 const m=layers[0].material
 assert.ok(m.emissiveMap,'no independent light mask')
 assert.notEqual(m.emissiveMap,m.map)
 assert.equal(m.emissiveMap.source,m.map.source)
 assert.equal(m.emissiveMap.channel,1)
 let front=0,crown=0,dim=0
 for(const layer of layers){
   assert.equal(layer.material,m)
   const {uv,uv1,position}=layer.geometry.attributes
   assert.equal(uv1.count,position.count)
   for(let i=0;i<uv.count;i++){
     if(uv.getY(i)>.1){
       assert.equal(uv1.getX(i),uv.getX(i))
       assert.equal(uv1.getY(i),uv.getY(i))
       if(position.getY(i)>193)crown++
       if(position.getY(i)>9&&position.getY(i)<29)front++
     }else{
       assert.ok(uv1.getX(i)>.63&&uv1.getX(i)<.77&&uv1.getY(i)>.025&&uv1.getY(i)<.075)
       dim++
     }
   }
 }
 assert.ok(front>=12&&crown>=16&&dim>9000)
 const day=m.emissiveIntensity
 g.update(camera,1,1)
 assert.ok(m.emissiveIntensity>=1&&m.emissiveIntensity>day*6)
 g.update(camera,0,0)
 assert.equal(m.emissiveIntensity,day)
 let freed=0
 m.emissiveMap.addEventListener('dispose',()=>freed++)
 g.dispose();g.dispose()
 assert.equal(freed,1)
})
