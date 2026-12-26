import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {Box3,Group,Raycaster,Vector3} from 'three'
import {sightlineIds, createSightline} from '../src/roma/sightline.ts'

const root=process.env.GTAMO_SOURCE_ROOT ?? fileURLToPath(new URL('../',import.meta.url))
const city=JSON.parse(gunzipSync(readFileSync(resolve(root,'public/macao.json.gz'))))
const here=(x=0,z=0)=>city.buildings.filter(b=>{
  const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1])
  return Math.max(...xs)>=x-220 && Math.min(...xs)<=x+220 && Math.max(...zs)>=z-220 && Math.min(...zs)<=z+220
})
const view=(buildings=here())=>{
  const g=createSightline(buildings)
  g.update(new Vector3(0,1.65,0),0,0)
  g.updateMatrixWorld(true)
  return g
}
const path=(root,name)=>{const o=root.getObjectByName(name);assert.ok(o,name);return o}
const hits=(root,from,to)=>{
  const start=new Vector3(...from),direction=new Vector3(...to).sub(start),distance=direction.length()
  return new Raycaster(start,direction.normalize(),.01,distance+.1).intersectObject(root,true)
}
const blocks=(b,x,z,y=1.62)=>{
  const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  return y>=(b.base??0)&&y<=(b.base??0)+(b.height??32)&&Math.abs(c*dx-s*dz)<b.width/2&&Math.abs(s*dx+c*dz)<b.depth/2
}

test('target inventory matches canonical projected buildings and excludes adjacent authors',()=>{
  assert.equal(city.meta.sha256,'6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175')
  assert.deepEqual(city.roads.find(b=>b.id===170528195).points.at(-1),[137.68,0])
  assert.equal(new Set(sightlineIds).size,sightlineIds.length)
  for(const id of sightlineIds)assert.ok(city.buildings.some(b=>b.id===id))
  for(const id of [192179909,328757047,328757044,192179943,328757027,192179954,334133641,667429625,164195448,1201888817,192179934])assert.ok(sightlineIds.includes(id))
  for(const id of [328757029,328757034,328757031,192179960,328757037,192179930])assert.ok(!sightlineIds.includes(id))
  for(const sample of [[],here().filter(b=>!sightlineIds.includes(b.id))]){
    const g=view(sample)
    assert.ok(g instanceof Group);assert.equal(g.children.length,0);assert.equal(g.colliders.length,0);g.dispose()
  }
})

test('foreground is a projecting three-storey hall, with a real through-passage and unobstructed roadway',()=>{
  const g=view(), hall=path(g,'roma:museum')
  const box=new Box3().setFromObject(hall)
  assert.ok(box.max.y>=20.7&&box.max.y<=20.9)
  assert.ok(box.min.z< -71 && box.max.z>64 && box.min.x>148 && box.max.x<196)
  for(let x=-90;x<=149;x+=.75)for(const z of [-2.9,0,2.9])assert.ok(!g.colliders.some(b=>blocks(b,x,z)))
  for(let x=151;x<=198;x+=.25)assert.ok(!g.colliders.some(b=>blocks(b,x,-1.48)))
  assert.ok(g.colliders.some(b=>blocks(b,166,-35)))
  assert.ok(!hits(hall,[147,1.62,-1.48],[197,1.62,-1.48]).length)
  assert.ok(hits(hall,[147,9,-1.48],[197,9,-1.48]).length)
  const returnDepth=hits(hall,[150,2.7,-35],[193,2.7,-35])[0].point.x-hits(hall,[150,10,-35],[193,10,-35])[0].point.x
  assert.ok(returnDepth>1.5)
  g.dispose()
})

test('same physical Sands crown clears the museum in the west, disappears behind it at the east crossing',()=>{
  for(const [center,camera,clear] of [[0,9.17,true],[83,123.41,false],[123.41,123.41,false]]){
    const sample=here(center),g=view(sample)
    if(center===0)assert.ok(!sample.some(b=>b.id===667429625))
    const tower=path(g,'roma:sands'),hall=path(g,'roma:museum')
    const crown=new Box3().setFromObject(path(tower,'sands:lantern'))
    const target=crown.getCenter(new Vector3()).toArray()
    assert.ok(target[0]>295&&target[0]<347 && target[2]>-34&&target[2]<18 && target[1]>48&&target[1]<90)
    const start=[camera,1.65,0]
    assert.ok(hits(tower,start,target).length)
    assert.equal(hits(hall,start,target).length===0,clear)
    g.dispose()
  }
})

test('westbound view has pale-pink left, olive right, and a gap onto the curved bronze tower',()=>{
  const g=view(),pink=path(g,'roma:tong-nam-ah'),olive=path(g,'roma:kin-heng-long'),bronze=path(g,'roma:encore')
  for(const [side,z,h] of [[pink,19,55.1],[olive,-23,55.1]]){
    const foot=hits(side,[0,2,z],[-90,2,z])[0],upper=hits(side,[0,h-.9,z],[-90,h-.9,z])[0]
    assert.ok(foot&&upper);assert.ok(foot.point.x< -11&&foot.point.x> -20);assert.ok(upper.point.x> -20)
    assert.ok(g.colliders.some(b=>blocks(b,foot.point.x-.2,z)))
    assert.equal(hits(side,[0,8,0],[-138,8,0]).length,0)
    assert.equal(hits(side,[0,h+1,z],[-80,h+1,z]).length,0)
  }
  const warm=hits(bronze,[0,1.65,0],[-533,122,0])[0]
  assert.ok(warm&&warm.point.x< -496&&warm.point.x> -534)
  g.dispose()
})

test('real depth, bounded geometry and instance counts, dynamic night and wet materials, idempotent teardown',()=>{
  const source=here(),before=JSON.stringify(source),g=view([...source,...source]),meshes=[],mats=new Set(),geoms=new Set()
  g.traverse(o=>{
    if(!o.isMesh)return
    meshes.push(o);mats.add(o.material);geoms.add(o.geometry)
    assert.ok(o.material.depthTest&&o.material.depthWrite)
    assert.ok(!o.material.map || o.material.map.isCanvasTexture)
    assert.ok(o.geometry.getAttribute('normal'));assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite))
    if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
  })
  assert.equal(JSON.stringify(source),before)
  assert.ok(meshes.length<96&&meshes.length>5)
  const instances=meshes.reduce((n,m)=>n+(m.isInstancedMesh?m.count:1),0)
  assert.ok(instances>700&&instances<17000)
  const day=[...mats].map(m=>[m.emissiveIntensity,m.roughness])
  g.update(new Vector3(123,1.6,0),1,1)
  assert.ok([...mats].some((m,i)=>m.emissiveIntensity>day[i][0]+.05))
  assert.ok([...mats].some((m,i)=>m.roughness<day[i][1]-.04))
  assert.ok(g.colliders.every(b=>Number.isFinite(b.x+b.z+b.yaw+b.width+b.depth)&&b.width>0&&b.depth>0))
  let freed=0
  for(const r of [...mats,...geoms,...meshes.filter(m=>m.isInstancedMesh)])r.addEventListener('dispose',()=>{freed++})
  const expected=mats.size+geoms.size+meshes.filter(m=>m.isInstancedMesh).length
  g.dispose();g.dispose()
  assert.equal(freed,expected);assert.equal(g.children.length,0);assert.equal(g.colliders.length,0)
})
