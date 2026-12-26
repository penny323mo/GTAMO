import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {createWestDistrict,westIds} from '../src/roma/west-district.ts'
import {westFootprints} from '../src/roma/west-anchors.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const ids=[192179913,192179994,422413329,422413327,192179929,192179934,378721696,192179915,605485397]
const data=city.buildings.filter(b=>ids.includes(b.id))
const sites=['arc','star','wynn','mgm']
const stats=group=>{
  let calls=0,triangles=0
  group.traverseVisible(m=>{if(m.isMesh){calls++;triangles+=m.geometry.index.count/3*(m.count??1)}})
  return {calls,triangles}
}
test('nine identified hotel ways agree exactly with attributed metre anchors; keep Sands independent',()=>{
  assert.deepEqual(westIds.slice().sort(),ids.slice().sort())
  assert.equal(data.length,9)
  for(const b of data)assert.deepEqual(westFootprints[b.id].points,b.points,'way '+b.id)
  const blank=createWestDistrict([])
  assert.ok(blank instanceof Group)
  assert.equal(blank.children.length,0)
  assert.equal(blank.colliders.length,0)
  blank.dispose()
})
test('real Roma worker selection still yields four distinct skyline groups at 1.4 km',()=>{
  const roma=new CityIndex(city).select(69,-2,293,234).buildings
  assert.equal(roma.some(b=>ids.includes(b.id)),false)
  const k=createWestDistrict(roma)
  k.update(new Vector3(860,2,0),0,0)
  assert.ok(k instanceof Group)
  for(const id of sites){
    const site=k.getObjectByName('west:'+id)
    assert.ok(site?.visible,id)
    assert.ok(stats(site).triangles>100,id)
  }
  const s=stats(k)
  assert.ok(s.calls<=12&&s.triangles<32000,JSON.stringify(s))
  console.log('far',s)
  k.dispose()
})
test('all physical podium and tower meshes are indexed, non-degenerate and within resource limits',()=>{
  const before=JSON.stringify(data),k=createWestDistrict([...data,...data])
  assert.equal(JSON.stringify(data),before)
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3()
  const owned=new Set()
  let bytes=0
  for(const [name,top] of [['arc',213.8],['star',162.5],['wynn',177.5],['mgm',120]]){
    const site=k.getObjectByName('west:'+name)
    let cap=-1
    site.traverse(o=>{
      if(!o.isMesh)return
      const g=o.geometry
      assert.ok(o.material.isMeshStandardMaterial&&g.index)
      assert.equal(o.material.depthTest,true)
      for(const resource of [g,o.material,...Object.values(o.material).filter(v=>v?.isTexture)]){
        if(owned.has(resource))continue
        owned.add(resource)
        if(resource.isTexture)bytes+=resource.image.data.byteLength
        if(resource.isBufferGeometry){
          for(const v of Object.values(g.attributes))bytes+=v.array.byteLength
          bytes+=g.index.array.byteLength
        }
      }
      const {position:p,normal,uv,color}=g.attributes
      assert.equal(p.count,uv.count);assert.equal(p.count,normal.count);assert.equal(p.count,color.count)
      for(let i=0;i<p.count;i++){
        cap=Math.max(cap,p.getY(i))
        assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+uv.getX(i)+uv.getY(i)))
        assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.0005)
      }
      const ix=g.index.array
      for(let i=0;i<ix.length;i+=3){
        a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2])
        assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14,o.name+' triangle '+i/3)
      }
    })
    assert.ok(Math.abs(cap-top)<.07,name+' top '+cap)
  }
  assert.ok(bytes<22*1024*1024,bytes)
  console.log('authored bytes',bytes)
  let freed=0
  for(const o of owned)o.addEventListener('dispose',()=>freed++)
  k.dispose();k.dispose()
  assert.equal(k.children.length,0)
  assert.equal(freed,owned.size)
})
test('six hundred approaches keep buffers, lighting, street centrelines and multiple detail tiers stable',()=>{
  const k=createWestDistrict(city.buildings)
  const refs=[],v=new Vector3(),ids=[819799018,1476224885,1476224886,819664361,820474487,893983709,819799017,1476224888,819061621]
  k.traverse(m=>{if(m.isMesh)refs.push([m,m.geometry,m.material,m.geometry.attributes.position.array])})
  assert.ok(k.colliders.length>45)
  const blocked=(x,z)=>k.colliders.some(c=>{
    const dx=x-c.x,dz=z-c.z,a=Math.cos(c.yaw),b=Math.sin(c.yaw)
    return (c.base??0)<2&&Math.abs(dx*a-dz*b)<c.width*.5+.31&&Math.abs(dx*b+dz*a)<c.depth*.5+.31
  })
  for(const r of city.roads.filter(r=>ids.includes(r.id))){
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[xx,zz]=r.points[i]
      for(let j=0;j<=64;j++)assert.ok(!blocked(x+(xx-x)*j/64,z+(zz-z)*j/64),'blocked road '+r.id)
    }
  }
  let min=Infinity,max=0,draws=0
  const tile=k.getObjectByName('west:arc')
  k.update(new Vector3(-446,1.6,-72),0,0)
  let sample
  tile.traverseVisible(m=>{if(m.material?.emissiveMap)sample=m.material})
  assert.ok(sample)
  const day=sample.emissiveMap.image.data.slice(),rough=sample.roughness
  k.update(new Vector3(-446,1.6,-72),1,1)
  assert.notDeepEqual(day,sample.emissiveMap.image.data)
  assert.ok(rough>sample.roughness)
  for(let i=0;i<600;i++){
    const u=i/599
    k.update(v.set(840-u*1600,1.68,140*Math.cos(u*6)),u,1-u)
    const s=stats(k)
    min=Math.min(min,s.triangles);max=Math.max(max,s.triangles);draws=Math.max(draws,s.calls)
  }
  for(const [m,g,mat,arr] of refs){
    assert.equal(m.geometry,g);assert.equal(m.material,mat);assert.equal(g.attributes.position.array,arr)
  }
  assert.ok(max>min*1.5&&max<120000&&draws<=32,JSON.stringify({max,min,draws}))
  console.log('walk',JSON.stringify({min,max,draws,colliders:k.colliders.length}))
  k.dispose()
})

test('an offshore camera with a completely empty live tile can still see the four distant sites',()=>{
  const sea=new CityIndex(city).select(845,7,220)
  assert.equal(sea.buildings.length,0)
  const k=createWestDistrict(sea.buildings)
  k.update(new Vector3(845,115,7),0,0)
  assert.equal(k.children.filter(c=>c.visible).length,4)
  assert.ok(stats(k).triangles>10000)
  k.dispose()
})

test('the service frontage has metre-based surface relief, independent lamp indexing and a bounded texture set',()=>{
  const kit=createWestDistrict(data)
  const maps=new Set()
  let stone=0,glass=0
  kit.traverse(m=>{
    if(!m.isMesh)return
    const a=m.geometry.attributes,t=m.material
    assert.ok(a.uv1&&a.uv1.count===a.uv.count,'emitter lookup must not stretch stone or glass UVs')
    assert.equal(t.emissiveMap.channel,1)
    assert.ok(t.map&&t.map.generateMipmaps)
    if(t.name==='stone'){
      assert.ok(t.bumpMap&&t.bumpScale>0&&t.roughnessMap)
      stone++
    }else glass++
    for(const t of Object.values(m.material))if(t?.isTexture)maps.add(t)
  })
  assert.ok(stone>0&&glass>0)
  const memory=[...maps].reduce((n,t)=>n+t.image.data.byteLength*(t.generateMipmaps?4/3:1),0)
  assert.ok(memory<2100000,memory)
  kit.dispose()
})

test('the four lobby doors face their approach roads and are not buried behind podium walls',()=>{
  const k=createWestDistrict(data)
  k.updateMatrixWorld(true)
  const paths=[
    ['arc',[-454,1.91,-77.59],[1,0,0]],
    ['star',[-452,1.91,-204.59],[1,0,0]],
    ['mgm',[-583.87,1.91,37],[0,0,1]],
    ['wynn',[-564.60,1.91,-230],[0,0,1]],
  ]
  for(const [name,eye,direction] of paths){
    const origin=new Vector3(...eye)
    k.update(origin,0,0)
    const surfaces=[]
    k.getObjectByName('west:'+name).traverseVisible(m=>{if(m.isMesh)surfaces.push(m)})
    const hit=new Raycaster(origin,new Vector3(...direction),0,42).intersectObjects(surfaces,false)[0]
    assert.equal(hit?.object.name,'west:'+name+':portals:glass','wrong approach '+name+' '+hit?.object.name)
  }
  k.dispose()
})

test('partial, re-indexed and corrupt streamed rings cannot rotate an entrance or destroy an entire district',()=>{
  const malformed=data.map((b,i)=>({
    ...b,height:i%2?Infinity:.2,
    points:i%2?b.points.slice(0,3):b.points.slice().reverse(),
  }))
  const subject=createWestDistrict(malformed),control=createWestDistrict(data)
  assert.deepEqual(subject.colliders,control.colliders)
  for(const s of sites){
    const name='west:'+s+':silhouette:glass'
    const slab=k=>k.getObjectByName(name).geometry.attributes.position.array
    assert.deepEqual(slab(subject),slab(control))
  }
  subject.dispose();control.dispose()
})

test('each hotel has graded entry light without overlay planes, new draw calls or texture churn',()=>{
  const kit=createWestDistrict(data)
  for(const key of sites){
    const mesh=kit.getObjectByName('west:'+key+':portals:glass')
    const attrs=mesh.geometry.attributes,tex=mesh.material.emissiveMap
    let lit=0
    for(let i=0;i+3<attrs.position.count;i+=4){
      const y=attrs.position.getY(i)
      if(y<.11||y>2)continue
      const lo=attrs.uv1.getX(i),hi=attrs.uv1.getX(i+2)
      const delta=Math.abs(hi-lo)*tex.image.width
      if(delta<.1)continue
      assert.ok(Math.abs(delta-1)<.001,'neighbouring lamp samples only')
      lit++
    }
    assert.ok(lit>=8,key+' missing graduated lobby illumination')
  }
  kit.dispose()
})
