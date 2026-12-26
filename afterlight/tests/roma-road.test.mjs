import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {groundHeight} from '../src/roma/road-profile.ts'
import {furnishingPlan,romaCurb} from '../src/roma/furnish-layout.ts'
import {markingLayout} from '../src/roma/marking-layout.ts'
import {romaBays} from '../src/roma/parked-layout.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const road=city.roads.find(r=>r.id===170528195)
const fixtures=furnishingPlan(city.buildings),markings=markingLayout()
const check=(x,z,h,eps=.00001)=>{
  const actual=groundHeight(x,z)
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-h)<eps,JSON.stringify({x,z,h,actual}))
}

test('the Roma profile covers the projected asphalt without invading either cross street or a building',()=>{
  assert.equal(road.points.at(-1)[0],137.68)
  for(const [x,z] of road.points)check(x,z,0)
  for(let x=0;x<=137.68;x+=.2)for(const z of [-3,-1.5,-.1,.01])check(x,z,0)
  for(const [x,z] of [[-1,0],[138,0],[80,8],[74,-14],[15,15],[50,-30],[0,40],[NaN,1],[1,Infinity]])assert.equal(groundHeight(x,z),undefined)
  for(const x of [0,3.2,134.74,137.68])for(let z=-20;z<20;z+=.5)assert.ok((groundHeight(x,z)??0)===0)
})

test('all fixture bases and existing inspection covers retain their designed grades',()=>{
  assert.equal(fixtures.length,67)
  for(const p of fixtures)check(p.x,p.z,p.y)
  for(const p of markings.signs)check(p.x,p.z,.105)
  for(const p of markings.drainage){
    check(p.x,p.z,p.y)
    for(const u of [-.5,.5])for(const v of [-.5,.5]){
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      check(p.x+u*c*p.width+v*s*p.depth,p.z-u*s*p.width+v*c*p.depth,p.y)
    }
  }
  for(const b of romaBays(romaCurb)){
    for(const a of [-.5,0,.5])for(const v of [-.5,0,.5]){
       const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
       check(b.x+a*c*b.width+v*s*b.depth,b.z-a*s*b.width+v*c*b.depth,0)
    }
  }
  for(const item of markings.paint)for(const [x,z] of item.points)check(x,z,0)
})

test('each crossing and both garage cuts are flush and climb continuously to the 105 mm footway',()=>{
  for(const [x,side] of [[9.17,'north'],[9.17,'south'],[123.41,'north'],[123.41,'south'],[61.46,'north'],[78.99,'north']]){
    const sign=side==='north'?-1:1
    for(const ox of [-.79,0,.79]){
      const X=x+ox,z=romaCurb(X,side)
      check(X,z,0)
      let prev=0
      for(let i=1;i<=70;i++){
        const h=groundHeight(X,z+sign*i*.025)
        assert.ok(h>=prev-1e-8&&h-prev<=.0026&&h<=.1050001,JSON.stringify({X,z,side,i,h,prev}))
        prev=h
      }
      check(X,z+sign*1.75,.105)
    }
  }
  for(const [x,side] of [[32,'north'],[58,'south'],[67.3,'north'],[88,'south'],[121.75,'north']]){
    const k=side==='north'?-1:1,z=romaCurb(x,side)
    check(x,z-k*.03,0);check(x,z+k*.04,.105)
  }
})

import {DataTexture,Group,Raycaster,Vector3} from 'three'
import {createRomaRoad} from '../src/roma/road.ts'

function surfaceFixture(){
  const released=[]
  const texture=()=>{
    const map=new DataTexture(new Uint8Array([142,125,102,255]),1,1)
    map.addEventListener('dispose',()=>released.push(map))
    map.needsUpdate=true
    return map
  }
  const set=()=>({color:texture(),normal:texture(),arm:texture()})
  const surfaces={road:set(),slab:set()},scene=createRomaRoad(surfaces)
  scene.updateMatrixWorld(true)
  const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  function probe(x,z){
    cast.ray.origin.set(x,1.3,z)
    return cast.intersectObjects(scene.children,false)
  }
  return {scene,probe,surfaces,released}
}
test('rendered asphalt, footways, four dropped crossings and paired concrete aprons follow the movement profile',()=>{
  const {scene,probe}=surfaceFixture()
  try{
    for(const [axis,side] of [[9.17,'north'],[9.17,'south'],[123.41,'north'],[123.41,'south'],[61.46,'north'],[78.99,'north']]){
      const k=side==='north'?-1:1
      for(const offset of [-1.376,-1.179,-.814,.037,.612,1.184,1.327]){
        const x=axis+offset,z=romaCurb(x,side)
        for(const d of [-.46,-.024,.012,.04,.09,.142,.202,.351,.571,.896,1.18,1.371,1.611,1.81]){
          const q=z+k*d
          const hits=probe(x,q)
          assert.ok(hits.length,JSON.stringify({x,q}))
          const hit=hits[0]
          assert.ok(Math.abs(hit.point.y-groundHeight(x,q))<.0037,JSON.stringify({x,q,h:hit.point.y,expected:groundHeight(x,q)}))
          if(axis>50&&axis<100&&d>.22)assert.equal(hit.object.name,'roma:road:stone')
        }
      }
    }
    for(const x of [1.3,6.401,21.85,32.48,44.414,56.52,71.12,87.21,105.342,118.45,132.21,136.05]){
      const hit=probe(x,-1.78)[0]
      assert.equal(hit.object.name,'roma:road:asphalt')
      assert.ok(Math.abs(hit.point.y)<.00001)
    }
  }finally{scene.dispose()}
})
test('the physical surfaces support all fixtures, projected road paint, two transverse brick bands and garage lids',()=>{
  const {scene,probe}=surfaceFixture()
  try{
    for(const p of [...fixtures,...markings.drainage]){
      const hit=probe(p.x,p.z)[0]
      assert.ok(hit&&Math.abs(hit.point.y-p.y)<.0038,p.id)
    }
    for(const s of markings.paint)for(const [x,z] of s.points){
      const hit=probe(x,z)[0]
      assert.ok(hit&&hit.point.y<.003&&hit.point.y>-.0001,JSON.stringify({x,z,id:s.id,y:hit?.point.y}))
    }
    for(const x of [31.41,92.23]){
      const spot=probe(x,-10.134)[0]
      assert.equal(spot.object.name,'roma:road:stone')
      const v=spot.object.geometry.attributes.color
      assert.ok(v.getX(spot.face.a)>v.getY(spot.face.a)*1.6)
    }
    assert.equal(probe(72,-10)[0]?.object.name,'roma:road:paving')
    assert.equal(probe(124.62,5.82)[0]?.object.name,'roma:road:paving')
    assert.ok(probe(138.22,0).length===0&&probe(-.8,0).length===0)
  }finally{scene.dispose()}
})
test('indexed geometry, world-scale UVs, weather reset and owned GPU disposal remain bounded',()=>{
  const {scene,released,surfaces}=surfaceFixture()
  const seen=[]
  const watch=o=>{let n=0;o.addEventListener('dispose',()=>n++);seen.push(()=>n)}
  assert.ok(scene instanceof Group)
  assert.equal(scene.children.length,3)
  assert.ok(!scene.colliders?.length)
  let triangles=0
  for(const m of scene.children){
    assert.ok(m.isMesh&&m.receiveShadow&&m.material.isMeshStandardMaterial)
    const geo=m.geometry,{position:p,normal:n,color:c,uv}=geo.attributes
    assert.ok(geo.index&&p.count===n.count&&n.count===uv.count&&p.count===c.count)
    for(let i=0;i<n.count;i++){
      const length=Math.hypot(n.getX(i),n.getY(i),n.getZ(i))
      assert.ok(length>.999&&length<1.001,m.name+' normal '+i)
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+uv.getX(i)+uv.getY(i)+c.getX(i)))
      if(m.name==='roma:road:paving'){
        assert.ok(Math.abs(p.getX(i)-uv.getX(i))<.0001)
        assert.ok(Math.abs(p.getZ(i)-uv.getY(i))<.0001)
      }
    }
    for(const k of geo.index.array)assert.ok(k<p.count)
    triangles+=geo.index.count/3
    watch(geo);watch(m.material)
  }
  assert.ok(triangles<27000)
  const mat=name=>scene.getObjectByName('roma:road:'+name).material
  assert.equal(mat('asphalt').map,surfaces.road.color)
  assert.equal(mat('stone').map,surfaces.slab.color)
  assert.ok(scene.getObjectByName('roma:road:stone').geometry.boundingBox.min.y<-.02)
  const brick=mat('paving')
  for(const key of ['map','normalMap','roughnessMap','aoMap'])watch(brick[key])
  const cam=new Vector3(61,1.64,-4)
  scene.update(cam,0,0)
  const baseline=scene.children.map(m=>[m.material.roughness,m.material.color.toArray()])
  scene.update(cam,.6,.96)
  for(let i=0;i<scene.children.length;i++)assert.ok(scene.children[i].material.roughness<baseline[i][0])
  scene.update(cam,0,0)
  assert.deepEqual(scene.children.map(m=>[m.material.roughness,m.material.color.toArray()]),baseline)
  scene.dispose();scene.dispose();scene.update(cam,1,.2)
  assert.equal(scene.children.length,0)
  assert.deepEqual(released,[])
  assert.ok(seen.every(read=>read()===1))
})

// Regression for the pale slit seen at an oblique angle in the first near-field render.
// A downward ray hits the mortar even if the side wall leaks. Look horizontally through the gap.
test('recessed mortar meets the edges of both clay bands without seeing through the floor',()=>{
  const {scene}=surfaceFixture()
  try{
    for(const [x,direction] of [[31.18,-1],[31.62,1],[91.98,-1],[92.42,1]]){
      for(const z of [-9.217,-10.134,-11.014]){
        const ray=new Raycaster(new Vector3(x-direction*.0008,.1035,z),new Vector3(direction,0,0),0,.0012)
        const hit=ray.intersectObjects(scene.children,false)[0]
        assert.ok(hit&&Math.abs(hit.point.x-x)<.00002,JSON.stringify({x,z}))
        assert.equal(hit.object.name,'roma:road:stone')
      }
    }
  }finally{scene.dispose()}
})
