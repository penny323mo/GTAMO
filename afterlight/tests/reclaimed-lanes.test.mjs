import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {freeGroup} from '../src/render/geometry.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {projectToSegment} from '../src/world/types.ts'
import {createReclaimedLanes} from '../src/roma/reclaimed-lanes.ts'
import {zoneB} from '../src/roma/zone-b-data.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const view=(x,z)=>selectView(index,alt,{id:1,x,z})
const texture=new Texture()
texture.userData.sharedSurface=true
const materials={slab:{color:texture,normal:texture,arm:texture}}
function cast(root,x,z){
  root.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(x,3,z),new Vector3(0,-1,0))
  const visible=root.children.filter(m=>m.visible)
  return ray.intersectObjects(visible,true)[0]?.point.y
}

test('the service road next to the MGM starting view retains its carriageway between sloped concrete edges and earth',()=>{
  const v=view(-460.334,381.08),lane=v.district.roads.find(r=>r.id===1306409531)
  assert.deepEqual(lane.points.slice(2,4),[[-460.54,361.52],[-475.78,444.41]])
  assert.equal(lane.width,3.8)
  const g=createReclaimedLanes(v,materials)
  assert.ok(g)
  // Independently surveyed cross-section 20 m along this packed OSM segment.
  const at=d=>cast(g,-464.1566-.9835*d,381.1903-.1808*d)
  assert.equal(at(0),undefined)
  assert.equal(at(1.5),undefined)
  for(const side of [-1,1]){
    const pan=at(side*1.76),kerb=at(side*2),earth=at(side*2.35)
    assert.ok(pan>=-.007&&pan<.025,'the drain tray stays close to asphalt at −8 mm')
    assert.ok(kerb>.04&&kerb<.1,'low kerb with a physical upstand')
    assert.ok(earth>-.019&&earth<.02,'the outer slope rejoins the grass')
    assert.equal(at(side*2.85),undefined)
  }
  assert.ok(g.children.every(m=>m.isMesh&&m.receiveShadow&&m.material.normalMap===texture))
  freeGroup(g)
})

const road=id=>city.roads.find(r=>r.id===id)
function along(id,segment,t,off=0){
  const r=road(id),[x,z]=r.points[segment],[xx,zz]=r.points[segment+1]
  const dx=xx-x,dz=zz-z,k=off/Math.hypot(dx,dz)
  return [x+t*dx-k*dz,z+t*dz+k*dx]
}
test('aprons remain flush, actual openings and the shared service junction stay completely clear',()=>{
  const g=createReclaimedLanes(view(-580,407),materials,zoneB)
  assert.ok(g)
  for(const s of [-1,1]){
    const p=along(1306457792,1,.47,s*1.92)
    assert.ok(contains(...p,zoneB.parking.find(p=>p.id===1265047722).points))
    const seam=cast(g,...p)
    assert.ok(seam>-.008&&seam<=0,'concrete seam must not rise above the apron')
  }
  const {x,z}=zoneB.gates[0]
  for(const [a,b] of [[x,z],[-421.85,406.04],[-702.84,402.07],[-659.13,508.51]]){
    const local=createReclaimedLanes(view(a,b),materials,zoneB)
    for(let i=0;i<16;i++)assert.equal(cast(local,a+2.43*Math.sin(i*.4),b+2.43*Math.cos(i*.4)),undefined,`clear opening at ${a},${b}`)
    freeGroup(local)
  }
  freeGroup(g)
})
test('water, building corners, other districts, the service bridge and graded or synthetic ways stay untouched',()=>{
  const v=view(-460,382),r=road(1306409531)
  assert.equal(createReclaimedLanes(view(0,0),materials),undefined)
  for(const candidate of [road(548115258),{...r,bridge:true},{...r,tunnel:true},{...r,layer:-1},{...r,id:0},{...r,kind:'primary'}]){
    const local={...v,district:{...v.district,roads:[candidate]}}
    assert.equal(createReclaimedLanes(local,materials),undefined)
  }
  const g=createReclaimedLanes(v,materials)
  const noIntrusion=[...zoneB.water,...zoneB.buildings]
  let posts=0
  for(const m of g.children){
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
      assert.ok(!noIntrusion.some(s=>contains(x,z,s.points)),`geometry entered water or a mapped structure at ${x},${z}`)
      if(y>.008)assert.ok(!zoneB.parking.some(s=>contains(x,z,s.points)),`high kerb inside a lot at ${x},${z}`)
      if(y>.5)posts++
    }
  }
  assert.ok(posts>20)
  freeGroup(g)
})
test('nearby views retain the same shoulder and drainage shape while the resident camera can cull the whole layer',()=>{
  const list=[view(-460,381),view(-516,432),view(-636,480),view(-900,528),napePreload(index,alt).resident]
  for(const [i,v] of list.entries()){
    const g=createReclaimedLanes(v,materials)
    assert.ok(g)
    const materialsUsed=new Set(),allocated=new Set()
    let tris=0,bytes=0,freed=0
    for(const m of g.children){
      materialsUsed.add(m.material);allocated.add(m.material);allocated.add(m.geometry)
      const a=m.geometry.attributes,index=m.geometry.index
      assert.equal(a.normal.count,a.position.count)
      assert.equal(a.color.count,a.position.count)
      assert.equal(a.uv.count,a.position.count)
      for(const attr of Object.values(a)){
        assert.ok(attr.array.every(Number.isFinite))
        bytes+=attr.array.byteLength
      }
      tris+=index.count/3;bytes+=index.array.byteLength
    }
    assert.equal(materialsUsed.size,1)
    assert.ok(tris>200&&tris<32000&&bytes<3.3e6&&g.children.length<=15,`tris=${tris}, bytes=${bytes}, draws=${g.children.length}`)
    for(const o of allocated)o.addEventListener('dispose',()=>freed++)
    const material=g.children[0].material
    let lost=0
    const disposed=()=>lost++
    texture.addEventListener('dispose',disposed)
    g.update(new Vector3(-460,1,380),0)
    const rough=material.roughness
    if(i<2||i===4)assert.ok(cast(g,...along(1306409531,2,.4,2))>.04)
    g.update(new Vector3(600,2,-200),1)
    assert.ok(g.children.every(m=>!m.visible))
    assert.ok(material.roughness<rough)
    g.update(new Vector3(-460,1,380),0)
    assert.equal(material.roughness,rough)
    freeGroup(g)
    assert.equal(freed,allocated.size)
    assert.equal(lost,0);texture.removeEventListener('dispose',disposed)
  }
})

test('all 39 surface service ways reserve a 3.18 m clear strip and all shoulders stay within the Zone B outline',()=>{
  const spans=city.roads.filter(r=>zoneB.roads.includes(r.id)&&!r.bridge)
  assert.equal(spans.length,39)
  const segments=spans.flatMap(r=>r.points.slice(1).map((b,i)=>({a:r.points[i],b})))
  const examined=new Set()
  for(const [cx,cz] of [[-460,381],[-636,480],[-900,528],[-741,355],[-310,290],[-688,634]]){
    const g=createReclaimedLanes(view(cx,cz),materials,zoneB)
    for(const m of g.children){
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
        const key=x+':'+y+':'+z
        if(examined.has(key))continue
        examined.add(key)
        assert.ok(contains(x,z,zoneB.grass.points),`outside mapped boundary ${key}`)
        assert.ok(!zoneB.water.some(p=>contains(x,z,p.points)))
        assert.ok(!zoneB.buildings.some(p=>contains(x,z,p.points)))
        if(y>0)assert.ok(!zoneB.parking.some(p=>contains(x,z,p.points)))
        for(const {a,b} of segments){
          if(x>Math.max(a[0],b[0])+2||x<Math.min(a[0],b[0])-2||z>Math.max(a[1],b[1])+2||z<Math.min(a[1],b[1])-2)continue
          const clear=projectToSegment(x,z,a,b).distance
          assert.ok(clear>=(y>.049?1.89:1.59),`blocked lane ${key}`)
        }
      }
    }
    freeGroup(g)
  }
  assert.ok(examined.size>10000)
})
