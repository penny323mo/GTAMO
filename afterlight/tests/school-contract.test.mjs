import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Raycaster,Vector3,Box3,Matrix4} from 'three'
import {createSchool,schoolIds} from '../src/roma/school.ts'
import {createHangKei} from '../src/roma/hang-kei.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const building=city.buildings.find(b=>b.id===192179930)
const pose=new Vector3(50,1.7,-1)
const total=k=>k.children.reduce((s,m)=>s+(m.count??1)*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)
const ray=(k,x,y,z,dx,dy,dz)=>new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz),0,150)
 .intersectObjects(k.children.filter(o=>o.material&&!o.material.transparent)).at(0)?.point
test('only the real school is replaced, selection and assembly leave the district immutable',()=>{
 assert.deepEqual(schoolIds,[192179930])
 const empty=createSchool(city.buildings.slice(0,3).filter(b=>b.id!==192179930))
 assert.ok(empty instanceof Group)
 assert.equal(empty.children.length,0);assert.equal(empty.colliders.length,0);empty.dispose()
 const snapshot=JSON.stringify(building)
 const k=createSchool(city.buildings)
 assert.ok(k instanceof Group)
 assert.equal(JSON.stringify(building),snapshot)
 assert.equal(building.levels,6);assert.equal(building.height,24.6)
 k.update(pose,0,0);k.updateMatrixWorld()
 for(const p of [[12,7],[28,14],[111,8],[123,49],[74,62]]){
  const h=ray(k,p[0],36,p[1],0,-1,0)?.y
  assert.ok(h>=24.58&&h<=24.68,'actual roof at '+p+' got '+h)
 }
 assert.equal(ray(k,31,36,38,0,-1,0),undefined,'courtyard stays outside the six-sided footprint')
 k.dispose()
})
test('walkable pavement, door depth and separate axes for Roma and Xian Xing Hai',()=>{
 const k=createSchool([building])
 k.update(pose,0,0);k.updateMatrixWorld()
 const blocked=(x,z)=>k.colliders.some(c=>{
  const dx=x-c.x,dz=z-c.z,cos=Math.cos(c.yaw),sin=Math.sin(c.yaw)
  return Math.abs(dx*cos-dz*sin)<c.width*.5&&Math.abs(dx*sin+dz*cos)<c.depth*.5&&(c.base??0)<1.5
 })
 for(let x=1;x<137;x+=.23)assert.equal(blocked(x,6.32),false,'pavement at '+x)
 for(let z=5;z<67;z+=.37)assert.equal(blocked(127.56,z),false,'east return at '+z)
 for(const [x,z] of [[21,8],[43,9],[51.6,10],[78,14],[122,35],[75,40],[113,60]])assert.ok(blocked(x,z),[x,z].join(','))
 for(const [x,z] of [[51.6,6.89],[127.02,34],[34,44],[62,28]])assert.equal(blocked(x,z),false,[x,z].join(','))
 const b=ray(k,51.6,1.42,0,0,0,1)
 const a=ray(k,135,1.42,34,-1,0,0)
 assert.ok(b&&b.z>7&&b.z<10,'international section is recessed at '+JSON.stringify(b))
 assert.ok(a&&a.x<126.6&&a.x>123,'main section is recessed at '+JSON.stringify(a))
 const w=ray(k,0,16,18.8,1,0,0)
 assert.ok(w&&w.x<11.15,'projecting western bays '+JSON.stringify(w))
 k.dispose()
})
test('PBR geometry stays bounded, finite, indexed correctly and supports active detail',()=>{
 const k=createSchool([building])
 k.update(pose,0,0)
 assert.ok(k.children.length>=7&&k.children.length<=18)
 const materials=new Set(),geos=new Set(),textures=new Set()
 const v=new Vector3(),u=new Vector3(),w=new Vector3(),mat=new Matrix4(),bounds=new Box3()
 for(const m of k.children){
  assert.match(m.name,/^school-/)
  const g=m.geometry
  assert.ok(m.material.isMeshStandardMaterial)
  materials.add(m.material)
  for(const t of Object.values(m.material))if(t?.isTexture)textures.add(t)
  if(m.isInstancedMesh){
   assert.ok(m.instanceMatrix.array.every(Number.isFinite))
   assert.ok(m.instanceColor.array.every(Number.isFinite))
   for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,mat);assert.ok(mat.determinant()>0,m.name+' positive transform')
    v.setFromMatrixPosition(mat)
    assert.ok(m.boundingSphere.containsPoint(v),'instance culling at '+v.toArray())
    bounds.expandByPoint(v)
   }
  }
  if(geos.has(g))continue
  geos.add(g)
  for(const key of ['normal','position','uv'])assert.ok(g.attributes[key]?.array.every(Number.isFinite))
  const normal=g.attributes.normal,p=g.attributes.position
  for(let i=0;i<normal.count;i++)assert.ok(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<1e-4,m.name)
  const idx=g.index?.array??Array.from({length:p.count},(_,i)=>i)
  assert.ok(idx.every(i=>i>=0&&i<p.count))
  for(let i=0;i<idx.length;i+=3){
   v.fromBufferAttribute(p,idx[i]);u.fromBufferAttribute(p,idx[i+1]);w.fromBufferAttribute(p,idx[i+2])
   assert.ok(u.sub(v).cross(w.sub(v)).lengthSq()>1e-15,m.name+' triangle '+i/3)
  }
 }
 assert.ok(bounds.min.x<11.4&&bounds.max.x>127.32&&bounds.min.z<6.46&&bounds.max.z>63.11)
 const light=k.getObjectByName('school-lantern').material
 const tile=k.getObjectByName('school-tile').material
 const initial=[light.emissiveIntensity,tile.roughness]
 const close=total(k)
 k.update(pose,1,1)
 assert.ok(light.emissiveIntensity>initial[0]&&tile.roughness<initial[1])
 k.update(new Vector3(441,12,803),0,0)
 assert.ok(total(k)<close)
 k.update(pose,0,0)
 assert.equal(total(k),close)
 const all=[...textures,...geos,...materials,...k.children.filter(c=>c.isInstancedMesh)]
 let count=0
 for(const o of all)o.addEventListener('dispose',()=>count++)
 console.log(JSON.stringify({batches:k.children.length,colliders:k.colliders.length,triangles:close,textures:textures.size,objects:all.length}))
 k.dispose();k.dispose()
 assert.equal(k.children.length,0)
 assert.equal(count,all.length)
})
test('independent south and north materials, 600 placements with durable GPU buffers',()=>{
 const n=createHangKei(city.buildings),k=createSchool(city.buildings)
 const north=n.getObjectByName('hang-kei-tile').material
 const south=k.getObjectByName('school-tile').material
 assert.notEqual(north.map,south.map)
 const keep=k.children.map(m=>[m,m.geometry,m.instanceMatrix?.array,m.instanceColor?.array])
 const timings=[]
 let peak=0
 const camera=new Vector3()
 for(let i=0;i<600;i++){
  const x=i<=300?i/300:(600-i)/300
  const t=performance.now()
  k.update(camera.set(1+x*137,1.74,-2.04),x,1-x)
  timings.push(performance.now()-t)
  peak=Math.max(peak,total(k))
 }
 assert.ok(peak>20000&&peak<=180000)
 for(const [i,entry] of keep.entries()){
  const m=k.children[i]
  for(const [j,x] of [m,m.geometry,m.instanceMatrix?.array,m.instanceColor?.array].entries())assert.equal(entry[j],x)
 }
 let released=false
 north.map.addEventListener('dispose',()=>{released=true})
 k.dispose();assert.equal(released,false);n.update(pose,.6,.6);n.dispose();assert.equal(released,true)
 timings.sort((a,b)=>a-b)
 console.log({median:timings[300],p95:timings[570],peak})
})
test('all upper main block frame edges have physical closure behind the metal cabinets',()=>{
 const k=createSchool([building])
 k.update(new Vector3(140,2,25),0,0)
 k.updateMatrixWorld()
 for(const z of [24.98,25.13,25.57,26.125,28.14,29.17,33.97,38.93,41.26,42.48,42.87]){
  for(const y of [8.72,12.09,16.43,20.77]){
   const hit=ray(k,135,y,z,-1,0,0)
   assert.ok(hit&&hit.x>126.51,'opaque school shell at '+y+','+z+' got '+JSON.stringify(hit))
  }
 }
 k.dispose()
})
