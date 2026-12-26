import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Group,Raycaster,Vector3} from 'three'
import {surface} from '../src/world/street.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {normalize} from '../src/city/footprint.ts'
import {createPromenadeDistrict,promenadeIds} from '../src/roma/promenade-district.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const ids=[404194489,1026990111,1026990112,1026990113,1026990114,1026990115,1026990116,1026990117]
const coast=[231068755,346900285,376509790,1024726900,1024726904,1024726905,1024726906,1024726907,1024726908]
const source=city.buildings.filter(b=>ids.includes(b.id))
const centre=b=>b.points.reduce(([x,z],[u,v])=>[x+u/4,z+v/4],[0,0])
const stats=group=>{
  let tris=0,draws=0
  group.traverseVisible(o=>{if(o.isMesh){draws++;tris+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1)}})
  return {draws,tris}
}
const block=(col,x,z,margin=.31)=>col.some(c=>{
  const dx=x-c.x,dz=z-c.z,u=Math.cos(c.yaw),v=Math.sin(c.yaw)
  return (c.base??0)<1.86&&Math.abs(dx*u-dz*v)<c.width/2+margin&&Math.abs(dx*v+dz*u)<c.depth/2+margin
})
test('preloaded set includes only the eight new shoreline claims once and ignores malformed input',()=>{
  assert.deepEqual([...promenadeIds].sort(),[...ids].sort())
  assert.equal(source.length,8)
  const {scenery}=napePreload(new CityIndex(city),new Map())
  assert.deepEqual(scenery.buildings.filter(b=>ids.includes(b.id)).map(b=>b.id).sort(),[...ids].sort())
  const empty=createPromenadeDistrict([...city.buildings.filter(b=>coast.includes(b.id)),...source.map(b=>({...b,points:[[NaN,0],[2,4],[1,2],[0,1]]}))])
  assert.ok(empty instanceof Group);assert.equal(empty.children.length,0);assert.deepEqual(empty.colliders,[]);empty.dispose()
  const frozen=JSON.stringify(source),full=createPromenadeDistrict([...scenery.buildings,...source])
  const reversed=createPromenadeDistrict(source.map(b=>({...b,points:[...b.points.slice(1),b.points[0]].reverse()})))
  const key=c=>[c.x,c.z,c.width,c.depth,c.height].map(n=>n.toFixed(3)).join(',')
  assert.deepEqual(full.colliders.map(key).sort(),reversed.colliders.map(key).sort())
  assert.equal(full.children.length,3)
  assert.equal(JSON.stringify(source),frozen)
  full.dispose();reversed.dispose()
})
test('eight false ten-to-twenty-metre residential blocks become grounded site-specific forms',()=>{
  const v=new Vector3()
  for(const b of source){
    const k=createPromenadeDistrict([b]),[x,z]=centre(b),i=ids.indexOf(b.id)
    k.update(v.set(x,1.8,z),0,0)
    assert.ok(normalize(b).height>10)
    const size=new Box3().setFromObject(k)
    const roof=size.max.y
    assert.ok(size.min.y<.05&&size.min.y>-.24,'base '+b.id)
    assert.ok(roof>(i===0?3:i<3?1.4:3.1)&&roof<(i===0?4.3:i<3?3.7:6.5),b.id+' height '+roof)
    assert.ok(Math.abs((size.max.x+size.min.x)*.5-x)<1.4&&Math.abs((size.max.z+size.min.z)*.5-z)<1.4,b.id+' placement')
    for(const [u,w] of b.points)assert.ok(u>=size.min.x-.5&&u<=size.max.x+.5&&w>=size.min.z-.5&&w<=size.max.z+.5)
    assert.ok(k.colliders.length>0&&stats(k).tris>400)
    console.log(b.id,'generic',normalize(b).height,'new',+roof.toFixed(3),stats(k))
    k.dispose()
  }
})
test('promenade buildings retain legal road, footway, parking and service access from the city data',()=>{
  const k=createPromenadeDistrict(source),ways=[287845993,297728707,548115257,1125403427,1230936224,1306400400,1306413145,1306413146]
  const seen=new Set()
  let samples=0
  for(const way of [...city.roads,...city.paths].filter(r=>ways.includes(r.id))){
    seen.add(way.id)
    for(let i=1;i<way.points.length;i++){
      const [x,z]=way.points[i-1],[u,v]=way.points[i],n=Math.ceil(Math.hypot(x-u,z-v)/.18)
      for(let j=0;j<=n;j++){
        samples++
        assert.ok(!block(k.colliders,x+(u-x)*j/n,z+(v-z)*j/n),'route '+way.id+' blocked')
      }
    }
  }
  assert.deepEqual([...seen].sort(),ways.sort())
  assert.ok(!block(k.colliders,371.7,354.48))
  assert.ok(block(k.colliders,377.5,354.5))
  for(const b of source.filter(b=>b.id>=1026990113))assert.ok(block(k.colliders,...centre(b)))
  const stems=k.colliders.filter(c=>c.width===c.depth&&c.width<.48&&c.height>2)
  assert.equal(stems.length,30)
  for(const tree of stems)assert.equal(surface(city,new Map(),tree.x,tree.z,0).kind,'land')
  console.log('way clearance samples',samples,'colliders',k.colliders.length,'stems on land',stems.length)
  k.dispose()
})
test('M44 WC is legible from the public path with a finite entrance recess and no overlay sprites',()=>{
  const k=createPromenadeDistrict(source),v=new Vector3(366.91,1.73,354.49)
  k.update(v,0,0);k.updateMatrixWorld(true)
  const site=k.getObjectByName('promenade:m44')
  assert.equal(site.userData.label,'M44 · WC')
  const meshes=[]
  site.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  const cast=(y,z)=>new Raycaster(new Vector3(v.x,y,z),new Vector3(1,0,0),0,15).intersectObjects(meshes,false)[0]
  assert.ok(cast(2.81,354.5)?.point.x<372.2)
  assert.ok(cast(1.44,353.1)?.point.x>372.70)
  for(const m of meshes)assert.ok(m.material.depthTest&&m.material.depthWrite)
  k.dispose()
})
test('600 views keep indexed PBR geometry bounded, avoid degenerate triangles and free every resource once',()=>{
  const k=createPromenadeDistrict(source),owned=new Set(),arr=[]
  const v=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3()
  let bytes=0,freed=0
  k.traverse(m=>{
    if(!m.isMesh)return
    const g=m.geometry,mat=m.material
    assert.ok(g.index&&mat.isMeshStandardMaterial)
    const {position:p,uv,normal:n,color}=g.attributes
    assert.equal(n.count,p.count);assert.equal(color.count,p.count);assert.equal(uv.count,p.count)
    for(let i=0;i<p.count;i++){
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+uv.getX(i)+uv.getY(i)))
      assert.ok(Math.abs(v.fromBufferAttribute(n,i).length()-1)<.001)
    }
    const ix=g.index.array
    for(let j=0;j<ix.length;j+=3){
      a.fromBufferAttribute(p,ix[j]);b.fromBufferAttribute(p,ix[j+1]);c.fromBufferAttribute(p,ix[j+2])
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-15,m.name+' '+j)
    }
    for(const r of [g,mat,...Object.values(mat).filter(t=>t?.isTexture)]){
      if(owned.has(r))continue
      if(r.isTexture)bytes+=r.image.data.byteLength*4/3
      if(r.isBufferGeometry){bytes+=g.index.array.byteLength;for(const attr of Object.values(g.attributes))bytes+=attr.array.byteLength}
      owned.add(r);r.addEventListener('dispose',()=>freed++)
    }
    arr.push([m,g,mat,p.array])
  })
  assert.ok(bytes<7*1024*1024)
  let max=0,draws=0
  k.update(v.set(371,1.67,354),0,0)
  let sample,lit
  k.traverseVisible(m=>{if(m.material?.map)sample=m.material;if(m.name.endsWith(':lamps'))lit=m.material})
  assert.ok(sample?.map&&lit)
  const dry=sample.roughness,day=lit.emissiveIntensity
  k.update(v,1,1);assert.ok(sample.roughness<dry&&lit.emissiveIntensity>day)
  for(let i=0;i<600;i++){
    k.update(v.set(410-i*1.52,1.8,349-96*Math.cos(i/190)),i/600,1-i/600)
    const s=stats(k);max=Math.max(max,s.tris);draws=Math.max(draws,s.draws)
  }
  const atRoma=()=>{k.update(v.set(24,1.74,-10.56),0,0);return stats(k)}
  assert.ok(max>atRoma().tris*1.5&&max<42000&&draws<=12)
  console.log('600-step max',max,draws,'bytes',bytes,'Roma',atRoma())
  for(const [m,g,mat,p] of arr){assert.equal(m.geometry,g);assert.equal(m.material,mat);assert.equal(g.attributes.position.array,p)}
  k.dispose();k.dispose();assert.equal(freed,owned.size);assert.equal(k.children.length,0)
})

test('surveyed continuous clusters gain ground and a planted strip without losing access or ignoring instanced work',()=>{
 const k=createPromenadeDistrict(source),v=new Vector3(),down=new Vector3(0,-1,0)
 k.updateMatrixWorld(true)
 let peak=0,calls=0
 for(const [x,z] of [[391,255],[377,354],[-405,454],[24,-10.56]]){
  k.update(v.set(x,1.8,z),0,0)
  let tris=0,count=0
  const solids=[]
  k.traverseVisible(m=>{
   if(m.isMesh){
    count++
    tris+=m.geometry.index.count/3*(m.isInstancedMesh?m.count:1)
    solids.push(m)
   }
  })
  if(x===391){
   const sample=new Raycaster(new Vector3(x,3,z),down,0,4).intersectObjects(solids,false)[0]
   assert.ok(sample&&Math.abs(sample.point.y)<.05,'continuous staging pad')
  }
  if(x<0)assert.ok(solids.some(m=>m.isInstancedMesh&&m.count>=10),'foreshore planting strip')
  peak=Math.max(peak,tris);calls=Math.max(calls,count)
 }
 assert.ok(peak<42000&&calls<=12)
 console.log('including instanced work',peak,calls)
 k.dispose()
})

test('seawall view preserves the end-wall clerestory and site shadows stay within the material budget',()=>{
 const k=createPromenadeDistrict(source),v=new Vector3(-158,1.78,263)
 k.update(v,0,0);k.updateMatrixWorld(true)
 const meshes=[]
 k.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 const [[x,z],[u,w]]=source.find(b=>b.id===1026990117).points
 const axis=new Vector3(u-x,0,w-z).normalize()
 const out=new Vector3(axis.z,0,-axis.x)
 const origin=new Vector3(x+(u-x)*.375,2.79,z+(w-z)*.375).addScaledVector(out,4)
 const hit=new Raycaster(origin,out.negate(),0,6).intersectObjects(meshes,false)[0]
 assert.ok(hit?.distance<3.94,'clerestory aperture disappears at seawall '+hit?.distance)
 k.update(v.set(396,1.73,257.5),0,0)
 let budget=0,calls=0
 k.traverseVisible(o=>{
  if(!o.isMesh)return
  const passes=o.castShadow?2:1
  budget+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1)*passes
  calls+=passes
 })
 console.log('eastern yard including shadow pass',budget,calls)
 assert.ok(budget<42000&&calls<=12)
 k.dispose()
})
