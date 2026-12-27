import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Raycaster,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {makeKernel,gradedRoads,ribbonData} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {Avenue} from '../src/render/avenue.ts'
import {createSunVerge} from '../src/roma/sun-verge.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(data),alt=gradedRoads(data.roads),{scenery}=napePreload(index,alt)
const main=[708078919,708079739,562893034,753794122]
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const start=new Vector3(-445.5,2.8,255)
function setup(t){
  const tex=new Texture();tex.userData.sharedSurface=true
  const m={color:tex,normal:tex,arm:tex},materials={road:m,walk:m,slab:m,grass:tex}
  const verge=createSunVerge(scenery,materials)
  t.after(()=>{verge.dispose();tex.dispose()})
  verge.update(start,.07,0);verge.updateMatrixWorld(true)
  const [lawn,rim,leaves]=verge.children
  assert.ok(lawn?.isMesh&&rim?.isMesh&&leaves?.isInstancedMesh,'actual clipped lawn, drain and leaves required')
  return {tex,materials,verge,lawn,rim,leaves}
}
const down=new Vector3(0,-1,0)
const ray=(x,z,meshes)=>new Raycaster(new Vector3(x,.53,z),down,0,.6).intersectObjects(meshes,false)[0]

test('street floor no longer reads as a single expanse of generic paving across consecutive views',t=>{
  const {materials,lawn,rim}=setup(t)
  for(const [x,z] of [[-445.5,255],[-515,271],[-622,311]]){
    const view=selectView(index,alt,{x,z,id:1})
    const avenue=new Avenue(view,kernel,materials)
    avenue.updateMatrixWorld(true)
    const ground=avenue.children.filter(m=>m.isMesh&&!m.isInstancedMesh)
    for(const [a,b] of [[-445.5,255],[-459.58,257.65],[-460,257.6],[-444,260]]){
      const hit=ray(a,b,[...ground,lawn,rim])
      assert.ok(hit.object.material===avenue.sidewalk,[x,z,a,b,hit.object.name,hit.point.y].join(','))
      assert.ok(Math.abs(hit.point.y+.024)<.0001)
    }
    for(const [a,b] of [[-460,263],[-460,267],[-480,271],[-523,280]]){
      assert.ok(ray(a,b,ground).object.material===avenue.sidewalk,[x,z,a,b].join(','))
      assert.ok(ray(a,b,[...ground,lawn,rim]).object===lawn,[a,b].join(','))
    }
    avenue.dispose()
  }
})

test('each quarter metre at the western lengths keeps 3.50 m open and starts green by 3.65 m',t=>{
  const {lawn,rim}=setup(t)
  let n=0
  for(const way of main){
    const road=scenery.roads.find(r=>r.id===way)
    const v=ribbonData(kernel,road,alt,-road.width/2,road.width/2)
    for(let i=1;i<road.points.length;i++){
      const [a,b]=road.points[i-1],[c,d]=road.points[i]
      const len=Math.hypot(c-a,d-b),nx=(d-b)/len,nz=(a-c)/len
      const j=(i-1)*7,dx=v[j+7]-v[j],dz=v[j+9]-v[j+2]
      for(let x=-482;x>=-627;x-=.25){
        if(x>a||x<=c)continue
        const z=b+(x-a)*(d-b)/(c-a)
        const h=((v[j]-x)*dz-(v[j+2]-z)*dx)/(nx*dz-nz*dx)
        assert.ok(Math.abs(h-3.475)<.001)
        const at=(offset,f)=>ray(x+nx*(h+offset),z+nz*(h+offset),f)
        assert.ok(!at(3.50,[lawn,rim]),'walkway '+x)
        assert.ok(at(3.65,[lawn,rim])?.object===lawn,'green '+x)
        n++
      }
    }
  }
  assert.equal(n,581)
})

function pointsInside(mesh){
  const p=mesh.geometry.getAttribute('position'),points=[]
  for(let i=0;i<p.count;i++)points.push([p.getX(i),p.getZ(i)])
  return points
}
function lineDistance(x,z,line){
  return Math.min(...line.slice(1).map((p,i)=>projectToSegment(x,z,line[i],p).distance))
}
test('three fitted surfaces and the full extent of every plant leave the crossing, tree and service turn open',t=>{
  const {lawn,rim,leaves}=setup(t)
  const lane=scenery.roads.find(r=>r.id===1074845786),garden=pointsInside(lawn),edge=pointsInside(rim)
  const cross=[[-444.7,249.07],[-441.90,266.83]]
  const replay=[[-483,336],[-483,278],[-452,260],[-416,251]]
  const pos=new Vector3(),m=new Matrix4(),plant=[]
  const p=leaves.geometry.getAttribute('position')
  for(let i=0;i<leaves.count;i++){
    leaves.getMatrixAt(i,m)
    for(let k=0;k<p.count;k++){
      pos.fromBufferAttribute(p,k).applyMatrix4(m)
      plant.push([pos.x,pos.z])
      assert.ok(pos.y<.44&&pos.y>-.025)
    }
  }
  for(const [x,z] of [...garden,...edge,...plant]){
    assert.ok(lineDistance(x,z,replay)>1.219,'return route')
    assert.ok(lineDistance(x,z,cross)>2.299,'crossing')
    assert.ok(lineDistance(x,z,lane.points)-lane.width/2>8.59,'turn-off')
    assert.ok(Math.hypot(x+449.792,z-270.425)>.80,'tree')
    assert.ok(scenery.ground.land.some(w=>contains(x,z,w.points)))
  }
  const ix=lawn.geometry.index.array
  let area=0
  for(let j=0;j<ix.length;j+=3){
    const [x,z]=garden[ix[j]],[a,b]=garden[ix[j+1]],[c,d]=garden[ix[j+2]]
    area+=Math.abs((a-x)*(d-z)-(b-z)*(c-x))*.5
  }
  assert.ok(Math.abs(area-1315.62)<.02,'clipped area '+area)
  assert.ok(edge.length>2000&&plant.length>2000)
  // The narrow eastern bed wraps around a real, triangular woodland parcel.
  assert.ok(contains(-431,259,scenery.ground.parks.find(p=>p.id===1350302366).points))
  assert.ok(!ray(-431,259,[lawn,rim]))
  for(const [x,z] of [[-431,257.3],[-431,261.5],[-454,266],[-615,317]])assert.ok(ray(x,z,[lawn]),[x,z].join(','))
})

test('narrowing refuses stale boundaries, a moved ramp or a new pedestrian or vehicle connection',t=>{
  const {materials}=setup(t)
  const shift=(list,id)=>{list.find(r=>r.id===id).points[0][0]+=.01}
  for(const change of [
    s=>s.ground=undefined,s=>s.roads=[],s=>shift(s.roads,708079739),
    s=>s.ground.land=[],s=>s.ground.land.find(f=>f.id===1).points.find(([x,z])=>x===-448.63&&z===270.08)[0]+=.01,
    s=>shift(s.ground.parks,192180024),s=>shift(s.ground.parks,948934250),s=>shift(s.ground.parks,1350302366),
    s=>shift(s.ground.paths,936392055),s=>shift(s.roads,1074845786),
    s=>s.roads.find(r=>r.id===562893034).width+=.1,
    ...['paths','roads'].map(k=>s=>(k==='roads'?s.roads:s.ground.paths).push({
      ...s.ground.paths.find(r=>r.id===936392055),id:-20,points:[[-460,221],[-460,369]],
    })),
  ]){
    const copy=structuredClone(scenery)
    change(copy)
    const v=createSunVerge(copy,materials)
    assert.equal(v.children.length,0,String(change))
    v.update(start,1,1);v.dispose()
  }
})

test('three bounded batches, shared textures, wet response, distance handoff and idempotent teardown',t=>{
  const {tex,verge,rim,leaves,lawn}=setup(t)
  assert.equal(verge.children.length,3)
  assert.ok(leaves.count>85)
  assert.equal(verge.colliders,undefined)
  assert.equal(rim.material.normalMap,tex);assert.equal(rim.material.roughnessMap,tex)
  assert.equal(lawn.material.bumpMap,tex)
  const count=()=>{let n=0,tri=0;verge.traverseVisible(m=>{
    if(m.isMesh){n++;tri+=m.geometry.index.count/3*(m.isInstancedMesh?m.count:1)}
  });return {n,tri}}
  const near=count()
  assert.ok(near.tri>3000&&near.tri<12000,JSON.stringify(near))
  const dry=verge.children.map(m=>m.material.roughness)
  verge.update(start,0,1)
  assert.ok(verge.children.every((m,i)=>m.material.roughness<dry[i]))
  verge.update(new Vector3(-515,4,150),.8,.1);assert.equal(count().n,2)
  verge.update(new Vector3(-1400,3,-271),0,0);assert.equal(count().n,0)
  verge.update(start,.07,0);assert.deepEqual(count(),near)
  let freed=0,external=0
  tex.addEventListener('dispose',()=>external++)
  for(const m of verge.children)for(const r of [m.geometry,m.material])r.addEventListener('dispose',()=>freed++)
  verge.dispose();verge.dispose();verge.update(start,0,0)
  assert.equal(external,0);assert.equal(freed,6);assert.equal(verge.children.length,0)
})

test('actual worker coastline, locally created grass, renderable triangle normals and buffer budget',async t=>{
  const old=globalThis.self,rows=[]
  globalThis.self={postMessage:q=>rows.push(structuredClone(q))}
  t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old})
  t.mock.method(globalThis,'fetch',async()=>new Response(readFileSync('public/macao.json.gz')))
  await import('../src/world/worker.ts?sun-verge')
  await self.onmessage({data:{event:'start',preloadStreet:true,url:'map'}})
  const msg=rows[0]
  assert.equal(msg.event,'ready',msg.message)
  const {materials}=setup(t)
  const verge=createSunVerge(msg.scenery,{...materials,grass:undefined})
  t.after(()=>verge.dispose())
  assert.equal(verge.children.length,3)
  const [lawn,rim,leaves]=verge.children
  let bytes=0,triangles=0,freed=0
  lawn.material.map.addEventListener('dispose',()=>freed++)
  for(const m of [lawn,rim,leaves]){
    const g=m.geometry,ix=g.index.array,p=g.getAttribute('position'),normal=g.getAttribute('normal')
    const a=new Vector3(),b=a.clone(),c=a.clone()
    bytes+=Object.values(g.attributes).reduce((n,v)=>n+v.array.byteLength,0)+ix.byteLength
      +(m.instanceMatrix?.array.byteLength??0)+(m.instanceColor?.array.byteLength??0)
    triangles+=m.count*ix.length/3
    for(let i=0;i<ix.length;i+=3){
      a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2])
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-10)
      assert.ok(normal.getY(ix[i])>0,'outward normals on '+m.name)
    }
  }
  assert.ok(bytes<360000&&triangles<12000)
  t.diagnostic(JSON.stringify({bytes,triangles,draws:verge.children.length,sedges:leaves.count}))
  verge.dispose()
  assert.equal(freed,1)
})
