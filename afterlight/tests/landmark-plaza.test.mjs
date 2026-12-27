import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {napePreload} from '../src/world/district.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Physics} from '../src/sim/physics.ts'
import {createLandmarkPlaza} from '../src/roma/landmark-plaza.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const alt=gradedRoads(data.roads)
const {scenery}=napePreload(new CityIndex(data),alt)
const ids=[205784373,205784375],pair=ids.map(id=>scenery.buildings.find(b=>b.id===id))
const [podium,tower]=pair,near=new Vector3(-300.15,1.7,-293.77)
const draw=g=>g.children.filter(m=>m.visible)
function fixture(t){
  const g=createLandmarkPlaza(scenery.buildings)
  t.after(()=>g.dispose())
  assert.deepEqual([...g.claimed],ids)
  g.update(near,0,0);g.updateMatrixWorld(true)
  return g
}
function ray(g,x,y,z,dx,dy,dz,length=100){
  return new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz),0,length).intersectObjects(draw(g),false)
}

test('both rings must agree in full, including duplicates, without consuming the adjacent commercial tower',t=>{
  const g=fixture(t),snap=JSON.stringify(pair)
  const next=scenery.buildings.find(b=>b.id===205784466)
  assert.equal(next.zh,'澳門置地廣場')
  assert.ok(!g.claimed.has(next.id))
  const dup=createLandmarkPlaza([...pair,...structuredClone(pair),next])
  assert.equal(dup.colliders.length,g.colliders.length)
  dup.dispose()
  function empty(records){
    const bad=createLandmarkPlaza(records)
    assert.equal(bad.claimed.size+bad.children.length+bad.colliders.length,0)
    bad.update(near,1,1);bad.dispose();bad.dispose()
  }
  empty([]);empty([next])
  for(const b of pair){
    empty([b])
    for(const patch of [{kind:'hotel'},{base:1},{height:77.81},{heightSource:'levels'},{levels:22},
      {zh:'澳門置地廣場'},{pt:'other'},{points:b.points.slice(1)},
      ...b.points.map((_,i)=>({points:b.points.map(([x,z],j)=>[x+(i===j?.01:0),z])}))]){
      const conflict={...b,...patch}
      empty([conflict,...pair]);empty([...pair,conflict]);empty(pair.map(r=>r===b?conflict:r))
    }
  }
  assert.equal(JSON.stringify(pair),snap)
})

test('the outer rectangle is low, the L rises once and its Amizade end floats on transfer piers',t=>{
  const g=fixture(t)
  for(const eye of [near,new Vector3(1200,23,210),near]){
    g.update(eye,0,0)
    for(const [x,z] of [[-262,-342],[-295,-328],[-332,-374],[-293,-375],[-284,-352]]){
      const roofs=ray(g,x,92,z,0,-1,0)
      assert.ok(roofs[0].point.y>16&&roofs[0].point.y<21,'podium cap '+[x,z])
    }
    for(const [x,z] of [[-318,-363],[-276,-364],[-316,-339],[-314,-326]]){
      const roofs=ray(g,x,92,z,0,-1,0)
      assert.ok(roofs[0].point.y>74&&roofs[0].point.y<77.81)
      assert.equal(roofs.filter(r=>r.point.y>74).length,1,'duplicate roof '+[x,z])
    }
    assert.equal(ray(g,-244,92,-360,0,-1,0).length,0)
    const front=y=>ray(g,-317.5,y,-315,0,0,-1)[0].distance
    assert.ok(front(20.7)>12&&front(26)<8.5)
    const center=y=>ray(g,-286,y,-312,0,0,-1)[0].distance
    assert.ok(center(10)<9&&center(30)>43)
    for(const x of [-302,-270])assert.ok(ray(g,x,1.7,-315,0,0,-1)[0].distance>25)
  }
})

test('drive, road and walkway edges stay open but the doors, side walls, canopy and piers are solid',async t=>{
  const g=fixture(t)
  await Physics.init()
  const world=new Physics();t.after(()=>world.dispose())
  world.replace(g.colliders)
  const route=[830717361,830717359,830717362]
  let samples=0,walks=0,sweeps=0
  for(const id of [...route,1231146592,377732402,572077907,782437200,830717360,830717363]){
    const r=[...data.roads,...data.paths].find(r=>r.id===id)
    if(route.includes(id)){
      assert.equal(r.width,3.8);assert.ok(r.nodes.every(n=>alt.get(n)===0))
    }
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[a,b]=r.points[i],len=Math.hypot(a-x,b-z),n=Math.ceil(len/.1)
      const ux=(a-x)/len,uz=(b-z)/len
      for(let j=0;j<=n;j++){
        for(const side of [-r.width/2,0,r.width/2]){
          const u=x+(a-x)*j/n-side*uz,v=z+(b-z)*j/n+side*ux
          assert.ok(world.isClear(u,0,v),'blocked '+[id,u,v])
          if(route.includes(id))samples++
          else walks++
        }
      }
      if(route.includes(id)){
        const move=world.move({x,y:0,z},{x:a-x,y:0,z:b-z},undefined,
          {width:1.94,length:4.7,roof:1.88,yaw:Math.atan2(ux,uz)})
        assert.ok(Math.hypot(move.x-(a-x),move.z-(b-z))<.015,'sweep '+[id,x,z])
        sweeps++
      }
    }
  }
  assert.ok(samples>3000&&walks>9000&&sweeps>=21)
  for(const [x,z] of [[-334.46,-350],[-287,-381.1],[-285,-341.31]])assert.ok(!world.isClear(x,0,z),'solid '+[x,z])
  const sight=(x,y,z,dx,dy,dz)=>world.sight({x,y,z},{x:x+dx,y:y+dy,z:z+dz})
  assert.ok(sight(-302,1.6,-315,0,0,-40)>25)
  assert.ok(sight(-302,1.6,-326,0,12,0)<5.5)
  const pier=g.colliders.find(c=>c.width<1.5&&c.depth>.6&&c.z>-323)
  assert.ok(pier&&!world.isClear(pier.x,0,pier.z))
  console.log('Landmark drive samples / streets / car sweeps',samples,walks,sweeps)
})

test('all facets remain in the measured lot, including the exposed upper L, without collapsed faces',t=>{
  const g=fixture(t)
  let top=0
  for(const m of draw(g)){
    const {attributes:{position:p,normal},index}=m.geometry
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const ring=y>22?tower.points:podium.points
      if(!contains(x,z,ring)){
        const gap=Math.min(...ring.map((a,j)=>projectToSegment(x,z,a,ring[(j+1)%ring.length]).distance))
        if(gap>.0002)assert.fail('outside '+m.name+' '+[x,y,z,gap])
      }
      assert.ok(Number.isFinite(normal.getY(i))&&y>=-.08)
      top=Math.max(top,y)
    }
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2))
      if(b.sub(a).cross(c.sub(a)).length()<=1e-8)assert.fail('degenerate '+[m.name,i])
    }
  }
  assert.ok(Math.abs(top-77.8)<.001)
})

test('Amizade approach retains podium and tower glazing. LOD, weather and disposal are bounded',t=>{
  const g=fixture(t),resources=new Map()
  const glass=g.getObjectByName('置地 · 煙灰玻璃'),base=glass.material.roughness,power=glass.material.emissiveIntensity
  assert.ok(g.getObjectByName('置地 · 酒店入口名牌').material.map)
  for(const m of draw(g))for(const resource of [m.material,m.material.map,m.geometry]){
    if(!resource||resources.has(resource))continue
    resources.set(resource,0)
    resource.addEventListener('dispose',()=>resources.set(resource,resources.get(resource)+1))
  }
  const p=glass.geometry.attributes.position
  for(const [x,z] of [[-329.85,-291.48],[-300.15,-293.77],[-269.47,-295.61]]){
    const cam=new PerspectiveCamera(62,1.7,.055,4200)
    cam.position.set(x,1.7,z);cam.lookAt(-294,15,-336);cam.updateMatrixWorld()
    const bins=[0,0]
    for(let i=0;i<p.count;i++){
      const q=new Vector3().fromBufferAttribute(p,i).project(cam)
      if(q.z<=0||q.z>=1||Math.abs(q.x)>1||Math.abs(q.y)>1)continue
      bins[p.getY(i)<19?0:1]++
    }
    assert.ok(bins.every(n=>n>3),'glazing '+[x,z,bins])
  }
  for(const [eye,calls,max] of [[near,5,24000],[new Vector3(-93,2,-295),3,10500],[new Vector3(350,1,0),2,4800],[near,5,24000]]){
    g.update(eye,.93,.8)
    const visible=draw(g),faces=visible.reduce((sum,v)=>sum+v.geometry.index.count/3,0)
    assert.ok(visible.every(m=>resources.has(m.geometry)&&resources.has(m.material)))
    console.log('Landmark batches / triangles',visible.length,faces)
    assert.ok(visible.length<=calls&&faces<=max)
    assert.ok(glass.material.roughness<base-.055&&glass.material.emissiveIntensity>power)
  }
  g.dispose();g.dispose()
  assert.ok([...resources.values()].every(n=>n===1))
})
