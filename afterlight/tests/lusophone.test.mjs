import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Physics} from '../src/sim/physics.ts'
import {createLusophone} from '../src/roma/lusophone.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(data)
const {scenery}=napePreload(index,gradedRoads(data.roads))
const id=552850820,source=scenery.buildings.find(b=>b.id===id),ring=source.points
const near=new Vector3(-1551,1.68,243)
function fixture(t){
  const g=createLusophone(scenery.buildings)
  t.after(()=>g.dispose())
  g.update(near,0,0);g.updateMatrixWorld(true)
  return g
}
function edge(i){
  const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length],n=Math.hypot(a-x,b-z)
  const u=(a-x)/n,v=(b-z)/n
  return {n,at:(t,h,d=0)=>new Vector3(x+u*t-v*d,h,z+v*t+u*d),inward:new Vector3(v,0,-u)}
}
function visible(g){
  const a=[]
  g.traverseVisible(m=>{if(m.isMesh)a.push(m)})
  return a
}
function ray(g,i,t,y){
  const {at,inward}=edge(i)
  const hit=new Raycaster(at(t,y,1.15),inward,0,9).intersectObjects(visible(g),false)[0]
  assert.ok(hit,'missing section '+[i,t,y])
  return {depth:hit.distance-1.15,name:hit.object.name}
}
const vertical=(g,p,up=true)=>new Raycaster(p,new Vector3(0,up?1:-1,0),0,50).intersectObjects(visible(g),false)[0]
test('only the full surveyed complex is claimed and conflicting revisions fall back safely',t=>{
  const g=fixture(t),before=JSON.stringify(source)
  assert.equal(ring.length,35)
  assert.equal(source.height,null)
  assert.deepEqual([...g.claimed],[id])
  const twin=createLusophone([source,structuredClone(source)])
  assert.deepEqual(twin.colliders,g.colliders);twin.dispose()
  for(const changed of [{height:14},{levels:3},{base:.02},{heightSource:'height'},{kind:'office'},
    {zh:'中葡'}, {pt:''},{points:ring.slice(1)},...ring.map((_,i)=>({points:ring.map(([x,z],j)=>[x+(i===j?.01:0),z])}))]){
    const bad={...source,...changed}
    for(const list of [[bad],[source,bad],[bad,source]]){
      const empty=createLusophone(list)
      assert.equal(empty.children.length+empty.claimed.size+empty.colliders.length,0)
      empty.update(near,1,1);empty.dispose();empty.dispose()
    }
  }
  const missing=createLusophone([{...source,id:192180013}])
  assert.equal(missing.claimed.size,0);missing.dispose()
  assert.equal(JSON.stringify(source),before)
})
test('the main entrance has a high curved canopy over a lit glass concourse, not the flat north porch',t=>{
  const g=fixture(t),south=edge(12),north=edge(27)
  const lip=[1,4,7,10,14,18,21,24,27].map(x=>vertical(g,south.at(x,0,1.7))?.point.y)
  assert.ok(lip.every(y=>y>4.9&&y<8.8),'guarded overhang '+lip)
  assert.ok(lip[4]>lip[0]+1.12&&lip[4]>lip[8]+1.12&&new Set(lip.map(y=>y.toFixed(1))).size>=5)
  assert.equal(vertical(g,south.at(14,0,7)),undefined)
  const porch=[1.1,3.45].map(x=>vertical(g,north.at(x,0,1.1))?.point.y)
  assert.ok(porch.every(y=>y>5&&y<10)&&Math.abs(porch[0]-porch[1])<.24)
  for(const y of [2.4,4.36,9]){
    const a=[1.03,3.38,6.01,9.8,12.83,16.7,20.28,24.43,26.78].map(x=>ray(g,12,x,y))
    assert.ok(a.filter(s=>s.name.includes('幕牆')).length>=5,'south curtain '+y)
  }
  console.log('Entrance soffit profiles',lip.map(y=>y.toFixed(2)),porch)
})
test('separate civic wings, east colonnade and west office strips have physical depth',t=>{
  const g=fixture(t),h=(x,z)=>vertical(g,new Vector3(x,38,z),false)?.point.y
  assert.ok(h(-1592,192)>17&&h(-1592,192)<=21.9)
  assert.ok(h(-1506,193)>11.5&&h(-1506,193)<=14)
  assert.ok(h(-1570,165)>7&&h(-1570,165)<11.5)
  assert.equal(h(-1570,147),undefined)
  for(const y of [6.8,11,15.5]){
    const office=[20.73,23.72,26.01,28.42,31.7,34.41,36.52,39.63].map(x=>ray(g,1,x,y))
    assert.ok(office.filter(m=>m.name.includes('幕牆')&&m.depth>.21).length>=5,'office tier '+y)
  }
  const wall=ray(g,19,24.62,1.6),beam=ray(g,19,24.62,6.3),window=ray(g,19,24.62,10.96)
  assert.ok(wall.depth>2.5&&beam.depth<.2&&window.depth<.5&&window.name.includes('幕牆'))
  assert.ok(ray(g,19,12,1.7).depth<1.27)
  assert.ok(ray(g,18,30.77,8.55).depth>.2,'south end slot')
})
test('every ground casting respects the lot, all roof and curtain triangles are finite and nondegenerate',t=>{
  const g=fixture(t),a=new Vector3(),b=new Vector3(),c=new Vector3()
  let top=0,count=0
  for(const m of visible(g)){
    assert.ok(m.material.isMeshStandardMaterial&&!m.material.map&&m.geometry.index)
    const {attributes:{position:p,normal},index}=m.geometry
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      assert.ok(Number.isFinite(x+y+z)&&new Vector3().fromBufferAttribute(normal,i).length()>.98)
      if(y<4.9&&!contains(x,z,ring)){
        const d=Math.min(...ring.map((q,k)=>projectToSegment(x,z,q,ring[(k+1)%ring.length]).distance))
        if(d>.001)assert.fail('ground outside '+m.name+' '+[x,y,z,d])
      }
      top=Math.max(top,y)
    }
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2))
      if(!(b.sub(a).cross(c.sub(a)).length()>1e-8))assert.fail('degenerate '+m.name+' '+i)
      count++
    }
  }
  assert.ok(count>1000&&top>17&&top<=21.9)
})
test('Rapier aligns shell, recessed gallery, both columns, entry paths and covered drive',async t=>{
  const g=fixture(t)
  await Physics.init()
  const world=new Physics();t.after(()=>world.dispose());world.replace(g.colliders)
  for(let i=0;i<ring.length;i++){
    if(i===19)continue
    const {n,at,inward}=edge(i)
    assert.equal(world.isClear(...at(n/2,0).toArray()),false,'wall '+i)
    assert.equal(world.isClear(...at(n/2,0,.75).toArray()),true,'sidewalk '+i)
    const a=at(n/2,1.6,1.25),b=at(n/2,1.6,-1.25)
    assert.ok(Math.abs(world.sight(a,b)-1.24)<.03)
    if(n<6)continue
    for(const car of [undefined,{width:1.84,length:4.1,yaw:Math.atan2(inward.x,inward.z)}]){
      const s=world.move(at(n/2,0,3),inward.clone().multiplyScalar(5),undefined,car)
      assert.ok(s.x*inward.x+s.z*inward.z<(car?1:2.72),'sweep '+i)
    }
  }
  const e=edge(19)
  for(const x of [12,43])assert.equal(world.isClear(...e.at(x,0,-1).toArray()),false)
  for(const d of [.7,-.8,-1.6,-2.2])assert.equal(world.isClear(...e.at(25,0,d).toArray()),true)
  const v=world.sight(e.at(25,1.6,0),e.at(25,1.6,-6))
  assert.ok(v>2.7&&Math.abs(v-ray(g,19,25,1.6).depth)<.14)
  const side=edge(12)
  assert.ok(world.sight(side.at(14,0,1.7),side.at(14,10,1.7))>5)
  assert.ok(world.sight(side.at(14,0,1.7),side.at(14,10,1.7))<8.8)
  const entries=[930710854,930710855,930710853,747498483]
  let count=0
  for(const r of [...data.paths,...data.roads].filter(r=>entries.includes(r.id))){
    for(let k=1;k<r.points.length;k++){
      const [x,z]=r.points[k-1],[a,b]=r.points[k],steps=Math.ceil(Math.hypot(a-x,b-z)/.15)
      for(let j=0;j<=steps;j++){
        const u=x+(a-x)*j/steps,v=z+(b-z)*j/steps
        if(Math.min(...ring.map((p,i)=>projectToSegment(u,v,p,ring[(i+1)%ring.length]).distance))<.65)continue
        assert.ok(world.isClear(u,0,v),'access '+r.id);count++
      }
    }
  }
  assert.ok(count>400)
  console.log('Pedestrian centreline samples and obstacle count',count,g.colliders.length)
})
test('both sealed viewpoints keep the roofline and glass; damped detail transitions and disposal stay bounded',t=>{
  const g=fixture(t),watch=new Map(),all=visible(g)
  assert.ok(all.length>2)
  for(const m of all)for(const o of [m.geometry,m.material]){
    watch.set(o,0);o.addEventListener('dispose',()=>watch.set(o,watch.get(o)+1))
  }
  const core=all.filter(m=>/石材|幕牆|波形/.test(m.name))
  assert.equal(core.length,3)
  const glass=core.find(m=>m.name.includes('幕牆')).material,day=[glass.roughness,glass.emissiveIntensity]
  for(const [eye,target,x0,x1] of [
    [[-1254.20053,1.04929,307.5428],[-1258.06506,1.263056,307.89158],1213,1734],
    [[-1189.29168,1.24007,356.69671],[-1193.10479,1.263056,355.94732],1006,1377],
  ]){
    const c=new PerspectiveCamera(59,1902/1170,.055,6200)
    c.position.set(...eye);c.lookAt(...target);c.updateMatrixWorld();g.update(c.position,.16,0)
    for(const m of core){
      const p=m.geometry.attributes.position,xs=[]
      for(let j=0;j<p.count;j++)xs.push(951*(1+new Vector3().fromBufferAttribute(p,j).project(c).x))
      const a=Math.min(...xs),b=Math.max(...xs)
      assert.ok(m.visible&&b-a>48&&a>x0-16&&b<x1+16,m.name+' '+[a,b])
      console.log('Screen columns',m.name,Math.round(a),Math.round(b))
    }
  }
  for(const [eye,batches,budget] of [[near,5,24000],[new Vector3(-1190,1.68,355),4,14000],[new Vector3(),3,6000],[near,5,24000]]){
    g.update(eye,.93,.97)
    const show=visible(g),cost=show.reduce((n,m)=>n+m.geometry.index.count/3,0)
    assert.ok(show.every(m=>all.includes(m))&&core.every(m=>show.includes(m)))
    assert.ok(visible(g).length===batches&&cost<=budget,'cost '+[show.length,cost])
    assert.ok(glass.roughness<day[0]&&glass.emissiveIntensity>day[1])
    console.log('Visible meshes and triangles',show.length,cost)
  }
  g.dispose();g.dispose();g.update(near,1,1)
  assert.ok([...watch.values()].every(n=>n===1))
  assert.equal(g.children.length+g.colliders.length,0)
})
