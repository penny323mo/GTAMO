import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Horizon} from '../src/render/horizon.ts'
import {createYoho} from '../src/roma/yoho.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const heights=gradedRoads(city.roads),{scenery}=napePreload(new CityIndex(city),heights)
const id=1249374776,parcel=scenery.buildings.find(b=>b.id===id)
const c=.27,s=Math.sqrt(1-c*c),at=(u,y,v)=>new Vector3(-982.65+c*u-s*v,y,-162+s*u+c*v)
const model=t=>{const g=createYoho(scenery);t.after(()=>g.dispose());return g}
function layers(g,eye=at(6,1.68,-15),night=1,wet=0){
 g.update(eye,night,wet);g.updateMatrixWorld(true)
 const meshes=[];g.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 return meshes
}
function first(meshes,a,b){
 const dir=b.clone().sub(a),r=new Raycaster(a,dir.clone().normalize(),0,dir.length())
 return r.intersectObjects(meshes,false)[0]
}
test('only the stamped hotel outline is substituted, never the parcel, POIs or a changed survey',t=>{
 const source=JSON.stringify(parcel),g=model(t)
 assert.deepEqual([...g.claimed],[id])
 assert.equal(parcel.points.length,34);assert.equal(parcel.heightSource,'unknown')
 for(const [x,z] of [[-992.22,-127.62],[-1032.99,-193.43]])assert.ok(contains(x,z,parcel.points))
 const other={...parcel,id:1249374777},moved=structuredClone(parcel);moved.points[13][0]+=.08
 const h=new Horizon({buildings:[parcel,other],roads:[]},undefined,g.claimed)
 t.after(()=>h.dispose());assert.ok(h.visibleBuilding(other.id)&&!h.visibleBuilding(id))
 for(const rows of [[],[other],[moved],[parcel,moved],[{...parcel,height:61}],[{...parcel,base:4}],[{...parcel,levels:3}]]){
  const q=createYoho({...scenery,buildings:rows})
  assert.equal(q.children.length+q.claimed.size+q.colliders.length,0);q.update(at(0,2,1),1,0);q.dispose()
 }
 assert.equal(JSON.stringify(parcel),source)
})
test('the upper deck has two unequal lake wings, deep inward court and complete roof at every LOD',t=>{
 const g=model(t),y=new Box3().setFromObject(g).max.y
 assert.ok(y>70&&y<76,'roof '+y)
 for(const distance of [1350,412,134,935,63]){
  const meshes=layers(g,at(0,6,-distance))
  const depth=(u,h)=>{const p=first(meshes,at(u,h,90),at(u,h,-5));assert.ok(p,[u,h].join());return 90-p.distance}
  const a=depth(-47,43),b=depth(42,43),m=depth(0,43)
  assert.ok(m>15&&m<29&&a>m+17&&b>m+13&&Math.abs(a-b)>1,[a,b,m].join())
  assert.ok(depth(0,14)>m+33)
  const top=(u,v)=>first(meshes,at(u,82,v),at(u,0,v))?.point.y
  assert.ok(top(-50,35)>70&&top(38,35)>70&&top(6,11)>70)
  assert.ok(top(3,58)>15&&top(3,58)<22)
  const gap=first(meshes,at(0,2,72),at(0,2,30))
  assert.ok(gap?.distance>6,'covered lake walk')
 }
})
test('glass returns, paired screen, raised northern soffit and double height lake arcade are actual depth',t=>{
 // Measure the hotel shell alone from ground level; in the assembled scene
 // the independent bridge is the first solid overhead. Its deck-to-ceiling
 // gap and the original ground-to-ceiling bound are also checked together.
 const g=createYoho({...scenery,roads:[]}),meshes=layers(g)
 t.after(()=>g.dispose())
 const floor=(u,v)=>first(meshes,at(u,.2,v),at(u,30,v))?.point.y
 const coast=(u,h)=>first(meshes,at(u,h,-15),at(u,h,26))?.distance
 assert.ok(floor(-47,3)>9.8&&floor(-47,3)<16,'arrival overhang')
 assert.ok(floor(0,1)>4.65&&floor(0,1)<8.5,'bridge reveal')
 assert.ok(floor(-3,66)>8&&floor(-3,66)<14,'double storey terrace')
 assert.ok(coast(19,42)<coast(43,42)-2,'curved southern corner')
 assert.ok(coast(0,2)>coast(0,16)+1.5)
 for(const p of [[-965.35,1.68,-234.07],[-950.67,1.68,-209.17],[-1069,2,-159],[-1005,2,-80]]){
  assert.ok(first(meshes,new Vector3(...p),at(0,37,9)),p.join())
 }
})
function clearance(x,z,b){
 const dx=x-b.x,dz=z-b.z,u=Math.cos(b.yaw),v=Math.sin(b.yaw)
 return Math.hypot(Math.max(0,Math.abs(u*dx-v*dz)-b.width/2),Math.max(0,Math.abs(v*dx+u*dz)-b.depth/2))
}
test('all street and path widths remain clear, including both elevated forks under the podium',t=>{
 const g=model(t),meshes=layers(g)
 assert.ok(g.colliders.length>=18)
 for(const b of g.colliders)assert.ok(contains(b.x,b.z,parcel.points),'outside '+JSON.stringify(b))
 const ids=new Set();let samples=0,rays=0,minimum=Infinity
 for(const r of [...city.roads,...city.paths]){
  if(r.layer<0||r.tunnel)continue
  for(let j=1;j<r.points.length;j++){
   const [ax,az]=r.points[j-1],[bx,bz]=r.points[j],l=Math.hypot(bx-ax,bz-az),n=Math.ceil(l/.27)
   if(!l||Math.hypot(ax+1015,az+161)>l+98)continue
   const lo=heights.get(r.nodes[j-1])??0,hi=heights.get(r.nodes[j])??0
   for(let k=0;k<=n;k++){
    const f=k/n,x=ax+(bx-ax)*f,z=az+(bz-az)*f,y=lo+(hi-lo)*f
    if(Math.hypot(x+1015,z+161)>98)continue
    ids.add(r.id);samples++
    const h=r.kind==='footway'?2.5:4.5
    for(const b of g.colliders){
     if((b.base??0)>y+h)continue
     const gap=clearance(x,z,b)-r.width/2
     minimum=Math.min(minimum,gap)
     assert.ok(gap>.27,'blocked '+[r.id,x,z,gap]+' '+JSON.stringify(b))
    }
    if(k%7!==0||Math.hypot(x+1015,z+161)>84)continue
    for(const d of [-.49,0,.49]){
     const p=new Vector3(x+d*r.width*(bz-az)/l,y+.03,z-d*r.width*(bx-ax)/l)
     const hit=first(meshes,p,p.clone().add(new Vector3(0,h-.03,0)))
     assert.ok(!hit,'clip '+[r.id,...p.toArray(),hit?.object.name,hit?.point.y]);rays++
    }
   }
  }
 }
 for(const road of [1249374778,1249374779,1249374780,1249374781,1249374782,1254058440,1205115421,1205115419,751608925])assert.ok(ids.has(road),String(road))
 console.log('YOHO clearance',samples,rays,minimum)
 assert.ok(samples>1600&&rays>250)
})
test('all triangles have area; bronze panels, silver ribs and lamp lines survive day, rain and round trips',t=>{
 const g=model(t),eye=at(0,1.6,-14),all=layers(g,eye),resources=new Set()
 const p=new Vector3(),q=new Vector3(),r=new Vector3()
 for(const m of all){
  const {geometry:b,material:mat}=m
  assert.ok(mat.fog&&mat.depthTest&&mat.depthWrite)
  resources.add(b);resources.add(mat)
  for(const tex of [mat.map,mat.emissiveMap])if(tex)resources.add(tex)
  const pos=b.attributes.position,ix=b.index
  assert.ok(b.attributes.normal.array.every(Number.isFinite))
  for(let i=0;i<ix.count;i+=3){
   p.fromBufferAttribute(pos,ix.getX(i));q.fromBufferAttribute(pos,ix.getX(i+1));r.fromBufferAttribute(pos,ix.getX(i+2))
   assert.ok(q.sub(p).cross(r.sub(p)).lengthSq()>1e-12,'degenerate '+m.name+' '+i)
  }
 }
 const skin=all.find(m=>m.material.isMeshStandardMaterial&&m.material.metalness>.4&&m.material.map)
 assert.ok(skin?.material.emissiveMap&&skin.geometry.attributes.uv1)
 const glass=skin.material,dry=glass.roughness,lit=glass.emissiveIntensity
 assert.ok(layers(g,eye,0,1).length<all.length)
 assert.ok(glass.emissiveIntensity<lit*.4&&glass.roughness<dry)
 let freed=0
 for(const o of resources)o.addEventListener('dispose',()=>freed++)
 for(const [d,draws,tris] of [[1550,3,15500],[343,5,29000],[82,7,44000],[1700,3,15500]]){
  const meshes=layers(g,at(0,2,-d)),n=meshes.reduce((sum,m)=>sum+m.geometry.index.count/3,0)
  console.log('YOHO batches',d,meshes.length,n)
  assert.ok(meshes.length<=draws&&n<tris&&n>2500)
  assert.ok(meshes.every(m=>all.includes(m)))
 }
 g.dispose();g.dispose();g.update(eye,1,1)
 assert.equal(freed,resources.size);assert.equal(g.children.length+g.colliders.length,0)
})
