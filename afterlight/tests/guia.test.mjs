import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {createGuia,guiaFlash} from '../src/roma/guia.ts'
import {guiaDeck} from '../src/roma/guia-profile.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const ids=[230576208,230576209,230576210,643625401,755265986,1046208156]
const cluster=scenery.buildings.filter(b=>ids.includes(b.id))
const site=(t,data=scenery)=>{
  const g=createGuia(data)
  t.after(()=>g.dispose())
  g.update(new Vector3(4,89,-848),.2,0,.5)
  g.updateMatrixWorld(true)
  return g
}
function meshes(g){
  const a=[]
  g.traverseVisible(o=>{if(o.isMesh)a.push(o)})
  return a
}
function ray(m,x,y,z,u,v,w){
  return new Raycaster(new Vector3(x,y,z),new Vector3(u,v,w).normalize(),0,200).intersectObjects(m,false)[0]
}
function contains(box,x,z,r=.33){
  const c=Math.cos(box.yaw),s=Math.sin(box.yaw),u=x-box.x,v=z-box.z
  return Math.abs(u*c-v*s)<box.width/2+r&&Math.abs(u*s+v*c)<box.depth/2+r
}
function close(a,b,e=.04){assert.ok(Math.abs(a-b)<=e,`${a} vs ${b} ±${e}`)}

test('Guia claims only the six observed summit parcels and refuses stale geometry, high tags and road changes',t=>{
  const saved=JSON.stringify(cluster),g=site(t)
  assert.deepEqual(cluster.filter(b=>b.height).map(b=>b.height).sort((a,b)=>b-a),[104.2,97.8])
  assert.deepEqual([...g.claimed].sort((a,b)=>a-b),ids)
  assert.equal(JSON.stringify(cluster),saved)
  for(const buildings of [cluster.slice(1),[...cluster,cluster[1]],
      cluster.map(b=>b.id===230576208?{...b,height:15}:b),
      cluster.map(b=>b.id===230576209?{...b,points:[[17,-846],...b.points.slice(1)]}:b)]){
    const bad=site(t,{...scenery,buildings})
    assert.equal(bad.children.length+bad.claimed.size+bad.colliders.length,0)
  }
  for(const roads of [[],[...scenery.roads,{...scenery.roads[0],id:-1,points:[[14,-910],[14,-820]]}]]){
    const bad=site(t,{...scenery,roads})
    assert.equal(bad.children.length+bad.claimed.size+bad.colliders.length,0)
  }
})

test('West approach reads a 15 m taper on the summit beside a deep nave, twin galleries and a separate low annex',t=>{
  const g=site(t),m=meshes(g),x=25.4,z=-838.83,y=guiaDeck(x,z)
  assert.ok(y>=88&&y<=94)
  close(ray(m,x,150,z,0,-1,0).point.y-y,15,.08)
  for(const [h,r]of [[.54,3.45],[8.74,2.64]]){
    const edge=ray(m,x+8,y+h,z,-1,0,0)
    close(edge.point.x-x,r,.13)
  }
  for(const h of [10.1,12.54]){
    const bar=ray(m,x+6,y+h,z,-1,0,0)
    assert.ok(bar.point.x-x>2.68,`open rail at ${h}`)
  }
  const nave=ray(m,25.7,130,-849.42,0,-1,0).point.y-y
  assert.ok(nave>7&&nave<8.3)
  assert.ok(ray(m,46,130,-862,0,-1,0).point.y-y<8)
  const door=ray(m,13,y+1.35,-848.55,1,0,-.088)
  close(door.point.x,17.82,.35)
  assert.ok(g.colliders.some(b=>contains(b,25.35,-838.83)))
  assert.ok(g.colliders.some(b=>contains(b,17.94,-849)))
})

test('Mapped approach and real stairs reach church without a wall across the gate or a gap underfoot',t=>{
  const g=site(t),m=meshes(g)
  const line=[[3.25,-857.99],[3.42,-853.07],[4.76,-847.85],[12.65,-848.55],[17.02,-848.92]]
  let last=-1,checks=0
  for(let i=1;i<line.length;i++)for(let j=0;j<=40;j++){
    const [x,z]=line[i-1].map((n,k)=>n+(line[i][k]-n)*j/40),y=guiaDeck(x,z)
    assert.ok(y>80&&y>=last-.03&&(!j||y-last<.21),`${x},${z} at ${y}, previous ${last}`)
    assert.ok(!g.colliders.some(b=>contains(b,x,z)&&b.base<y+1.85&&b.base+b.height>y+.15),`blocked at ${x},${z}`)
    close(ray(m,x,y+.39,z,0,-1,0).point.y,y,.16)
    last=y;checks++
  }
  assert.equal(checks,164)
  const steps=city.paths.find(r=>r.id===755265988),landing=city.paths.find(r=>r.id===643625404)
  assert.equal(steps.kind,'steps')
  assert.equal(landing.kind,'footway')
  assert.deepEqual(steps.points.at(-1),landing.points[0])
  close(guiaDeck(...steps.points.at(-1))-guiaDeck(...steps.points[0]),2.4,.05)
  close(guiaDeck(...landing.points.at(-1))-guiaDeck(...landing.points[0]),0,.012)
})

test('Roads are clear across both verges and corners. The forest has a continuous sampled surface',t=>{
  const g=site(t),m=meshes(g),segments=[]
  let probes=0
  for(const road of city.roads)for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i]
    if(projectToSegment(26,-851,a,b).distance>146)continue
    const u=b[0]-a[0],v=b[1]-a[1],length=Math.hypot(u,v)
    if(!length)continue
    segments.push({a,b,r:road.width/2})
    for(let j=0;j<=Math.ceil(length*2);j++)for(const k of [-1,0,1]){
      const d=(road.width/2+2.25)*k,t=j/Math.ceil(length*2)
      const x=a[0]+u*t+v/length*d,z=a[1]+v*t-u/length*d
      assert.equal(guiaDeck(x,z),undefined)
      assert.ok(!g.colliders.some(b=>contains(b,x,z)))
      probes++
    }
  }
  assert.ok(probes>2000)
  for(const o of m){
    const p=o.geometry.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const {x,y,z}=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
      assert.ok(Number.isFinite(x+y+z)&&y<110)
      if(x>-20&&x<72&&z>-889&&z< -820)continue
      for(const {a,b,r}of segments)assert.ok(projectToSegment(x,z,a,b).distance>=r+1,`verge invaded at ${x},${z}`)
    }
  }
  const terrain=g.getObjectByName('松山山坡')
  let samples=0
  for(let x=-45.17;x<113;x+=4.31)for(let z=-924.24;z< -773;z+=5.27){
    if(x>-7&&x<72&&z>-890&&z< -818)continue
    const y=guiaDeck(x,z)
    if(y===undefined)continue
    const foot=ray([terrain],x,130,z,0,-1,0)
    assert.ok(foot)
    close(foot.point.y,y,.035)
    samples++
  }
  assert.ok(samples>375)
})

test('Distinct double flash, wet masonry, stable skyline, bounded draw calls and idempotent cleanup',t=>{
  const g=site(t),near=meshes(g),lens=g.getObjectByName('雙閃航標燈'),stone=g.getObjectByName('炮台及教堂')
  const dry=stone.material.roughness,roof=new Box3().setFromObject(g).max.y
  const faces=objects=>objects.reduce((n,o)=>n+o.geometry.index.count/3,0)
  assert.deepEqual([.42,1.55,3.53,4.06,9.75,10.6].map(guiaFlash),[true,false,true,false,false,true])
  assert.ok(near.length<=10&&faces(near)<82000)
  g.update(new Vector3(24,2,-10),1,1,3.6)
  const far=meshes(g)
  assert.ok(lens.visible&&stone.material.roughness<dry)
  assert.ok(faces(far)<faces(near)*.64&&far.length<=6)
  close(Math.max(...far.map(o=>new Box3().setFromObject(o).max.y)),roof,.09)
  g.update(new Vector3(24,2,-10),1,0,5.6)
  assert.equal(lens.visible,false)
  const tracked=new Set(near.flatMap(m=>[m.geometry,m.material])),calls=[]
  for(const r of tracked)r.addEventListener('dispose',()=>calls.push(r))
  g.dispose();g.dispose()
  assert.equal(calls.length,tracked.size)
  assert.equal(new Set(calls).size,tracked.size)
  assert.equal(g.children.length+g.colliders.length,0)
})
