import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Matrix4,Raycaster,Vector3} from 'three'
import {createFurnishings,furnishingPlan,romaCurb} from '../src/roma/furnish.ts'
import {createRomaRoad,groundHeight} from '../src/roma/road.ts'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {ContactPools} from '../src/render/ground-light.ts'

const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
const finish={color:null,normal:null,arm:null}
const ray=new Raycaster(new Vector3(0,2,0),new Vector3(0,-1,0),0,3)
function rendered(scene){
  scene.updateMatrixWorld(true)
  const meshes=[]
  scene.traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
  for(const mesh of meshes){
    assert.ok(mesh.material.depthTest)
    assert.equal(mesh.material.depthWrite,false)
    if(mesh.isInstancedMesh)mesh.computeBoundingSphere()
    else mesh.geometry.computeBoundingSphere()
  }
  return meshes
}
function hits(meshes,x,z){
  ray.ray.origin.set(x,2,z)
  return ray.intersectObjects(meshes,false)
}
function footprint(group,pool){
  const meshes=rendered(group),map=pool.material.map.image
  assert.equal(meshes.length,1)
  assert.equal(pool.count,1)
  const m=new Matrix4(),p=new Vector3()
  pool.getMatrixAt(0,m)
  const [x,y,z]=p.setFromMatrixPosition(m).toArray()
  let energy=0,blocked=0,floating=0,missing=0,seam=0,samples=0
  for(let j=0;j<map.height;j++)for(let i=0;i<map.width;i++){
    const w=map.data[(j*map.width+i)*4+3]
    if(!w)continue
    const u=(i+.5)/map.width,v=(j+.5)/map.height
    p.set(u-.5,0,.5-v).applyMatrix4(m)
    const top=hits(meshes,p.x,p.z)[0],floor=groundHeight(p.x,p.z)??0
    samples++
    energy+=w
    if(!top){missing+=w;continue}
    if(Math.abs(top.uv.x-u)>.0002||Math.abs(top.uv.y-v)>.0002)seam+=w
    if(top.point.y<floor+.001)blocked+=w
    if(top.point.y>floor+.022)floating+=w
  }
  const pct=w=>+(100*w/energy).toFixed(4)
  return {x,z,y,samples,energy,blocked:pct(blocked),floating:pct(floating),missing:pct(missing),seam:pct(seam)}
}
function check(m){
  assert.ok(m.samples>5900&&m.energy>380000)
  for(const k of ['blocked','floating','missing','seam'])assert.ok(m[k]<=.2,JSON.stringify(m))
}
test('each of the six actual lamp projections crosses both pavement levels with continuous UV',()=>{
  const road=createRomaRoad({road:finish,slab:finish}),s=createFurnishings(buildings),scene=new Group(),pool=new ContactPools(scene)
  road.updateMatrixWorld(true)
  try{
    assert.equal(s.lamps.length,6)
    const results=s.lamps.map(lamp=>{
      pool.begin(1,1);pool.street({lamps:[lamp],obstacles:[]},[],[],lamp);pool.end()
      const m=footprint(scene,pool.spill)
      const actual=hits(road.children,m.x,m.z)[0]?.point.y
      return {...m,actual}
    })
    console.log('Roma lamps',JSON.stringify(results))
    for(const m of results){
      assert.ok(m.y>m.actual+.002&&m.y<m.actual+.02,JSON.stringify(m))
      check(m)
    }
  }finally{pool.dispose();s.dispose();road.dispose()}
})
test('both zebra pairs and the two garage ramps receive the full footprint',()=>{
  const scene=new Group(),pool=new ContactPools(scene)
  try{
    const results=[]
    for(const [x,side] of [[9.17,'north'],[9.17,'south'],[123.41,'north'],[123.41,'south'],[61.46,'north'],[78.99,'north']]){
      const lamp={x,z:romaCurb(x,side)+(side==='north'?-.61:.61)}
      pool.begin(1,.6);pool.street({lamps:[lamp],obstacles:[]},[],[],lamp);pool.end()
      results.push(footprint(scene,pool.spill))
    }
    console.log('Roma ramps',JSON.stringify(results))
    results.forEach(check)
  }finally{pool.dispose()}
})
test('wet shop glow and grounded contact fade cross the kerb without a seam',()=>{
  const scene=new Group(),pool=new ContactPools(scene)
  try{
    const shop={x:44,z:romaCurb(44,'north')-2.71,yaw:.36,seed:9}
    const data=[]
    for(const wet of [0,1]){
      pool.begin(1,wet);pool.street({lamps:[],obstacles:[]},[shop],[],shop);pool.end()
      assert.ok(Math.abs(pool.spill.material.opacity-(.17+.24*wet))<1e-7)
      data.push(footprint(scene,pool.spill))
    }
    const p={x:43.1,z:romaCurb(43.1,'south')+.05,y:.105,yaw:.74}
    pool.begin(0,0);pool.person(p,p.y);pool.end()
    data.push(footprint(scene,pool.contact))
    console.log('Wet, dry and feet',JSON.stringify(data))
    data.forEach(check)
  }finally{pool.dispose()}
})
test('each moving wheel, headlight and taillight lands on its own level while preserving distant roads',()=>{
  const scene=new Group(),pool=new ContactPools(scene),m=new Matrix4(),p=new Vector3()
  try{
    for(const kind of ['car','bus','bike'])for(const [x,y,z] of [[66,0,-4.47],[46,.105,-8.7],[63,5.2,-5],[63,-4.5,-5],[140,1.82,-8]]){
      pool.begin(1,1)
      pool.atBody({kind,x,y,z,yaw:Math.PI/2},true);pool.end()
      assert.equal(pool.contact.count,kind==='bike'?3:5)
      assert.equal(pool.spill.count,2)
      assert.equal(rendered(scene).length,2)
      for(const source of [pool.contact,pool.spill])for(let i=0;i<source.count;i++){
        source.getMatrixAt(i,m);p.setFromMatrixPosition(m)
        const surface=Math.abs(y)>.3?y:groundHeight(p.x,p.z)??y
        assert.ok(Math.abs(p.y-surface-.014)<.0001,JSON.stringify({kind,i,y,p,surface}))
      }
    }
    pool.begin(0,0);pool.street({lamps:[{x:129.8,z:16.32}],obstacles:[]},[],[],{x:130,z:16});pool.end()
    assert.equal(rendered(scene).length,0)
  }finally{pool.dispose();assert.equal(scene.children.length,0)}
})
test('Roma tree roots and all parked tyre contacts have their own shadow above the road mesh',()=>{
  const road=createRomaRoad({road:finish,slab:finish}),f=createFurnishings(buildings)
  const plan=furnishingPlan(buildings),layout=romaParking(romaCurb),parked=createParked(layout)
  const m=new Matrix4(),p=new Vector3()
  road.updateMatrixWorld(true)
  let roots=0,tyres=0
  try{
    const trees=f.getObjectByName('roma:contact'),cars=parked.getObjectByName('roma.parked.contact')
    const matrix=(mesh,q)=>{
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,m);p.setFromMatrixPosition(m)
        if(Math.hypot(p.x-q.x,p.z-q.z)<.001)return m
      }
      assert.fail('missing contact '+JSON.stringify(q))
    }
    for(const q of plan.filter(p=>p.kind==='tree'||p.kind==='sapling')){
      f.update(new Vector3(q.x,1.7,q.z),1,1)
      const pose=matrix(trees,q)
      const y=p.fromBufferAttribute(trees.geometry.attributes.position,0).applyMatrix4(pose).y
      const floor=hits(road.children,q.x,q.z)[0].point.y
      assert.ok(Math.abs(y-floor-.014)<.002)
      roots++
    }
    for(const q of layout){
      parked.update(new Vector3(q.x,1.7,q.z),1,1)
      const pose=matrix(cars,q),inv=pose.clone().invert()
      const axes=q.kind==='van'?[-1.435,1.409]:q.kind==='car'?[-1.322,1.371]:[-.677,.683]
      const w=q.kind==='car'?.760:.747,a=q.yaw+(q.reversed?Math.PI:0)
      for(const d of axes)for(const side of q.kind==='scooter'?[0]:[-w,w]){
        p.set(q.x+side*Math.cos(a)+d*Math.sin(a),pose.elements[13],q.z-side*Math.sin(a)+d*Math.cos(a))
        const floor=hits(road.children,p.x,p.z)[0].point.y
        assert.ok(Math.abs(p.y-floor-.011)<.001)
        p.applyMatrix4(inv)
        const {width,height,data}=cars.material.map.image
        const i=Math.floor((p.x+.5)*width),j=Math.floor((.5-p.z)*height)
        assert.ok(i>=0&&i<width&&j>=0&&j<height&&data[4*(j*width+i)+3]>100)
        tyres++
      }
    }
    console.log('Existing contacts',JSON.stringify({roots,tyres,parked:layout.length}))
    assert.ok(roots>=20&&tyres>=140)
  }finally{road.dispose();f.dispose();parked.dispose()}
})
test('overlap headroom and rendering stay consistent across the edge of Roma, growth and recycling',()=>{
  const scene=new Group(),pool=new ContactPools(scene)
  const lamps=[{x:129.80,z:16.317},{x:129.80,z:14.953}]
  const disposed=[]
  try{
    const frame=(list,focus)=>{
      pool.begin(1,1);pool.street({lamps:list,obstacles:[]},[],[],focus);pool.end()
      const active=rendered(scene)
      assert.equal(active.length,1)
      const mesh=active[0]
      assert.equal(mesh.material.map,pool.spill.material.map)
      assert.ok(mesh.material.depthTest&&!mesh.material.depthWrite)
      return mesh
    }
    const first=frame(lamps,lamps[0])
    const distant={x:-114,z:83},flat=frame([distant],distant)
    assert.equal(flat.isInstancedMesh,true)
    for(const k of ['blending','premultipliedAlpha','blendSrc','blendDst','blendSrcAlpha','blendDstAlpha']){
      assert.equal(first.material[k],flat.material[k],'changing zones must not switch '+k)
    }
    const many=Array.from({length:37},(_,i)=>({x:5+i*3.54,z:romaCurb(5+i*3.54,'north')-.18}))
    const peak=frame(many,{x:68,z:-5}),geometry=peak.geometry
    const n=geometry.drawRange.count
    assert.equal(pool.spill.count,many.length)
    assert.ok(n>200&&n<20000)
    for(let step=0;step<40;step++){
      const m=frame(step%2?lamps:many,{x:68,z:0})
      assert.equal(m.geometry,geometry)
      assert.equal(m===peak,true)
      assert.ok(step%2?m.geometry.drawRange.count<n:m.geometry.drawRange.count===n)
    }
    const small=hits([peak],129.8,16.31)
    assert.ok(small.length>=2&&small.every(p=>Math.abs(p.point.y-.119)<.0001))
    assert.equal(hits([peak],many[3].x,many[3].z).length,0)
    for(const object of [geometry,peak.material,flat.material,flat.material.map])
      object.addEventListener('dispose',()=>disposed.push(object.uuid))
  }finally{pool.dispose()}
  assert.equal(scene.children.length,0)
  assert.equal(disposed.length,4)
  assert.equal(new Set(disposed).size,4)
})
test('independent road triangles agree with the projected footprint away from centre',()=>{
  const road=createRomaRoad({road:finish,slab:finish}),s=createFurnishings(buildings),scene=new Group(),pool=new ContactPools(scene)
  road.updateMatrixWorld(true)
  const marks=[...s.lamps]
  for(const [x,side] of [[9.17,'north'],[9.17,'south'],[123.41,'north'],[123.41,'south'],[61.46,'north'],[78.99,'north']]){
    marks.push({x,z:romaCurb(x,side)+(side==='north'?-.61:.61)})
  }
  let samples=0,min=Infinity,max=-Infinity
  try{
    for(const lamp of marks){
      pool.begin(1,1);pool.street({lamps:[lamp],obstacles:[]},[],[],lamp);pool.end()
      const meshes=rendered(scene)
      for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
        if(u*u+v*v>19)continue
        const x=lamp.x+.733*u,z=lamp.z+.806*v
        const roadHit=hits(road.children,x,z)[0]
        if(!roadHit)continue
        const a=hits(meshes,x,z)[0]
        assert.ok(a)
        const gap=a.point.y-roadHit.point.y
        assert.ok(gap>=.001&&gap<=.023,JSON.stringify({x,z,gap,road:roadHit.object.name}))
        min=Math.min(min,gap);max=Math.max(max,gap);samples++
      }
    }
    assert.ok(samples>=575)
    console.log('Independent mesh',JSON.stringify({samples,min,max}))
  }finally{pool.dispose();s.dispose();road.dispose()}
})
