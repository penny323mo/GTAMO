import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Mesh,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createScienceCentre} from '../src/roma/science-centre.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(data),gradedRoads(data.roads))
const point=(x,y,z)=>new Vector3(x,y,z)
const meshes=g=>{
  const a=[]
  g.traverseVisible(o=>{if(o instanceof Mesh)a.push(o)})
  return a
}
function site(t){
  const g=createScienceCentre(scenery)
  t.after(()=>g.dispose())
  g.update(point(300,1.8,461),.7,.2);g.updateMatrixWorld(true)
  return g
}
function range(o,v,dir){return new Raycaster(v,dir.normalize()).intersectObjects(meshes(o),false)[0]?.distance}
const down=point(0,-1,0)
const top=(g,x,z)=>80-range(g,point(x,80,z),down)
test('fixed site needs the correct waterfront parcel, Largo and public promenade',t=>{
  for(const s of [{...scenery,ground:undefined},{...scenery,roads:scenery.roads.filter(r=>r.id!==183322989)},
    ...[['parks',1012327621],['paths',297728909]].map(([key,id])=>({...scenery,ground:{...scenery.ground,
      [key]:scenery.ground[key].map(o=>o.id===id?{...o,points:o.points.map(([x,z])=>[x,z+2])}:o)}}))]){
    const g=createScienceCentre(s)
    g.update(point(300,2,440),1,1)
    assert.equal(g.colliders.length,0);assert.equal(g.children.length,0);g.dispose()
  }
  assert.ok(site(t).children.length)
})
test('exhibition cone is inclined and cut, planetarium diameter is separate from its platform',t=>{
  const g=site(t),box=new Box3().setFromObject(g)
  assert.ok(Math.abs(box.max.y-57)<.02,String(box.max.y))
  const widthAt=(y,z)=>{
    const a=range(g,point(180,y,z),point(1,0,0))
    const b=range(g,point(310,y,z),point(-1,0,0))
    return [130-a-b,(180+a+310-b)/2]
  }
  const lo=widthAt(12,511.94),hi=widthAt(35,511.94)
  assert.ok(lo[0]>50&&hi[0]<42&&hi[1]-lo[1]>6,[lo,hi].join(' / '))
  assert.ok(Math.abs(top(g,350.27,511.78)-22.875)<.1)
  const span=range(g,point(320,13,511.78),point(1,0,0))+range(g,point(380,13,511.78),point(-1,0,0))
  assert.ok(Math.abs(60-span-19.35)<.07,String(60-span))
  assert.ok(top(g,254.16,457.18)>25)
  assert.ok(top(g,254.16,471)>24)
  assert.ok(top(g,264,468)>16)
  assert.ok(top(g,301,475)>4)
  assert.ok(top(g,358,463)>6)
  assert.ok(!Number.isFinite(top(g,268,485))||top(g,268,485)<.1)
})
test('cone, planetarium and entrance remain in view on both sides of z=385',t=>{
  const g=site(t)
  for(const [x,z] of [[300,383],[300,387],[232.34,424.16],[300.73,465.13],[306.05,420.15],[312.74,422.86],[302.77,363.73]]){
    const v=point(x,1.7,z)
    g.update(v,.1,.5)
    for(const target of [point(244.53,22,511.94),point(350.27,17,511.78),point(300.96,2,484.38)]){
      const distance=v.distanceTo(target)
      const ray=target.clone().sub(v).normalize(),depth=range(g,v,ray)
      assert.ok(depth<=distance+.12,[x,z,'target',target.x,target.z].join('/'))
      const first=v.clone().addScaledVector(ray,depth)
      if(target.y===2)assert.ok(Math.abs(first.z-484.38)<.17)
      // The low, close approach can meet the connecting bridges first.
      if(target.y===17&&z<460)assert.ok(Math.hypot(first.x-350.27,first.z-511.78)<9.72&&first.y>13.2)
      if(target.y===22&&z<400)assert.ok(Math.hypot(first.x-244.53,first.z-511.94)<34.2&&first.y>14)
    }
  }
  g.update(point(-1280,2,500),1,.8)
  assert.ok(top(g,244.53,511.94)>25&&top(g,350.27,511.78)>22)
})
test('front drive, entrance, underneath the crossing and every rim path remain navigable',t=>{
  const g=site(t)
  const clear=(x,z,r)=>g.colliders.every(o=>{
    if(o.base>2.6)return true
    const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw)
    const a=Math.max(Math.abs(dx*c-dz*s)-o.width/2,0),b=Math.max(Math.abs(dx*s+dz*c)-o.depth/2,0)
    return Math.hypot(a,b)>r
  })
  for(const [x,z] of [[244.53,511.94],[350.27,511.78],[301,500],[369,448],[254.16,457.18]])assert.ok(!clear(x,z,0),[x,z].join('/'))
  let count=0
  for(const way of [...scenery.roads,...scenery.ground.paths]){
    for(let i=1;i<way.points.length;i++){
      const [ax,az]=way.points[i-1],[bx,bz]=way.points[i]
      if(Math.min(ax,bx)>445||Math.max(ax,bx)<200||Math.max(az,bz)<419||Math.min(az,bz)>559)continue
      const steps=Math.ceil(Math.hypot(bx-ax,bz-az)*4)
      for(let j=0;j<=steps;j++){
        const x=ax+(bx-ax)*j/steps,z=az+(bz-az)*j/steps
        const r=way.kind==='footway'?.44:way.width/2
        assert.ok(clear(x,z,r),[way.id,x,z,r].join(' / '))
        count++
      }
    }
  }
  assert.ok(count>3000,String(count))
})
test('indexed solids stay finite and within draw budget through the return trip',t=>{
  const g=site(t),all=meshes(g),resources=new Set(),a=new Vector3(),b=a.clone(),c=a.clone()
  const glass=all.find(m=>m.material.isMeshStandardMaterial&&m.material.roughness<.32)
  assert.ok(glass)
  const dry=glass.material.roughness
  g.update(point(301,1.7,449),1,1)
  assert.ok(glass.material.roughness<dry)
  for(const m of all){
    const {geometry:geo,material:mat}=m
    assert.ok(mat.depthTest&&mat.depthWrite)
    resources.add(geo);resources.add(mat)
    assert.ok([...geo.getAttribute('normal').array].every(Number.isFinite))
    const ix=geo.index,p=geo.getAttribute('position')
    for(let i=0;i<ix.count;i+=3){
      a.fromBufferAttribute(p,ix.getX(i));b.fromBufferAttribute(p,ix.getX(i+1));c.fromBufferAttribute(p,ix.getX(i+2))
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-13,m.name+' / '+i)
    }
  }
  for(const [z,n,limit] of [[-900,3,12000],[210,4,32000],[420,5,45000],[-600,3,12000]]){
    g.update(point(300,2,z),.8,.7)
    const batch=meshes(g),size=batch.reduce((a,m)=>a+m.geometry.index.count/3,0)
    assert.ok(batch.length<=n&&size>1200&&size<=limit,[z,batch.length,size].join('/'))
    assert.ok(batch.every(m=>all.includes(m)))
  }
  let freed=0
  for(const resource of resources)resource.addEventListener('dispose',()=>freed++)
  g.dispose();g.dispose()
  assert.equal(freed,resources.size);assert.equal(g.children.length,0)
})

test('real mesh overhangs clear mapped paths and the drop-off kerb at one metre intervals',t=>{
  const g=site(t),all=meshes(g),up=point(0,1,0)
  let count=0
  for(const way of [...scenery.roads,...scenery.ground.paths]){
    for(let i=1;i<way.points.length;i++){
      const [ax,az]=way.points[i-1],[bx,bz]=way.points[i]
      if(Math.min(ax,bx)>440||Math.max(ax,bx)<202||Math.max(az,bz)<419||Math.min(az,bz)>556)continue
      const steps=Math.ceil(Math.hypot(bx-ax,bz-az))
      for(let j=0;j<=steps;j++){
        const x=ax+(bx-ax)*j/steps,z=az+(bz-az)*j/steps
        const ray=new Raycaster(point(x,.1,z),up,0,way.kind==='footway'?2.26:4.03)
        assert.equal(ray.intersectObjects(all,false).length,0,[way.id,x,z].join('/'))
        count++
      }
    }
  }
  assert.ok(count>=1500,String(count))
})

test('the inclined passage, observation ring and entrance have visible interior lights below the roof line',t=>{
 const g=site(t),all=meshes(g)
 const lit=all.find(m=>m.name==='觀景環與入口照明')
 assert.ok(lit)
 const cast=(eye,to)=>{
   const target=to.clone().sub(eye)
   return new Raycaster(eye,target.clone().normalize(),0,target.length()).intersectObjects(all,false)[0]?.object===lit
 }
 let windows=0,foyer=0,hub=0
 for(let j=0;j<16;j++){
   const t=(j+.51)/16,x=257.56+30.52*t,y=24.72-24.22*t,z=460.3+30.89*t
   for(const offset of [2.3,2.5,2.7,2.9,3.1,3.3]){
     if(cast(point(x+7,y+offset,z-6.91),point(x,y+offset,z))){windows++;break}
   }
 }
 for(let j=0;j<24;j++){
   const a=(j+.38)*Math.PI/12
   for(const y of [27.75,27.95,28.15,28.35,28.55]){
     if(cast(point(254.16+12*Math.cos(a),y,457.18+12*Math.sin(a)),point(254.16,y,457.18))){hub++;break}
   }
 }
 for(let j=0;j<8;j++){
   const x=292.72+(j+.5)*18.52/8
   for(const y of [5.7,5.9,6.1,6.3,6.5,6.7,6.9]){
     if(cast(point(x,y,481),point(x,y,485))){foyer++;break}
   }
 }
 console.log({windows,hub,foyer})
 assert.ok(windows>=14&&hub>=18&&foyer>=6)
 const mat=lit.material
 g.update(point(304,1.7,420),0,0)
 const day=mat.emissiveIntensity
 g.update(point(304,1.7,420),1,.95)
 assert.ok(mat.emissiveIntensity>day+1)
 assert.ok(all.every(m=>m.material.fog),'align with skyline at district handoff')
})
