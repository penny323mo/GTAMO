import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {Raycaster,Vector3,Group} from 'three'
import {isMarineRoad,marinePart,refineMarineRoads} from '../src/world/marine-roads.ts'
import {createStraits} from '../src/roma/straits-bridges.ts'
import {gradedRoads} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const all=refineMarineRoads(city.roads),alt=gradedRoads(all),roads=all.filter(isMarineRoad)
const parts={carvalho:[33,48],amizade:[54,60],saiVan:[82,90],macau:[48,53]}
const main=(bridge,id)=>bridge.getObjectByName(id+' / structure')
const count=g=>g.index.count/3
test('all four crossings are solid, finite, indexed, uniquely placed and within the permanent mesh budget',()=>{
  const original=JSON.stringify(roads)
  const straits=createStraits([...roads,...roads].reverse(),alt)
  let total=0,triangles=0,bytes=0
  for(const [id,[lo,hi]] of Object.entries(parts)){
    const m=main(straits,id)
    assert.ok(m?.isMesh,id)
    const g=m.geometry,p=g.attributes.position,b=g.boundingBox
    assert.ok(b.max.y>=lo&&b.max.y<=hi&&b.min.y< -1.7,id+' top '+b.max.y)
    assert.ok(b.max.z-b.min.z>1850)
    assert.ok(count(g)>1200&&p.count===g.attributes.color.count&&p.count===g.attributes.normal.count)
    assert.ok(p.array.every(Number.isFinite))
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.ok(g.index.array.every(i=>i<p.count));triangles+=count(g)
  }
  straits.traverse(m=>{if(m.isMesh){
    total+=count(m.geometry);bytes+=m.geometry.index.array.byteLength
    for(const a of Object.values(m.geometry.attributes))bytes+=a.array.byteLength
  }})
  assert.ok(bytes<19*1024*1024&&triangles<86000&&total<195000,JSON.stringify({bytes,triangles,total}))
  console.log('Structure budget',JSON.stringify({bytes,triangles,total}))
  assert.equal(JSON.stringify(roads),original)
  straits.dispose()
})
test('piers stay outside the mapped navigation gates and the deck is serviced from below',()=>{
  const straits=createStraits(roads,alt)
  straits.updateMatrixWorld(true)
  const points=[['carvalho',-1068.85,686,33.3],['amizade',1056.4,349,35.3],
    ['amizade',665.1,1336,35.3],['saiVan',-2288.2,735,37.4],['macau',1754.0,1378,35.5],['macau',1493.4,2010,35.5]]
  for(const [id,x,z,y] of points){
    const m=main(straits,id),ray=new Raycaster(new Vector3(x,-1.65,z),new Vector3(0,1,0),0,60)
    const hits=ray.intersectObject(m,false)
    assert.ok(hits.length>0,id+' has no underside')
    const h=hits[0].point.y
    assert.ok(h>=y-(id==='saiVan'?9.5:5)&&h<y-.02,id+' channel obstructed at '+h)
    console.log('Water to first solid',id,z,h+1.7)
  }
  straits.dispose()
})
test('clear driving envelopes on upper, lower, link and motorcycle approaches',()=>{
  const straits=createStraits(roads,alt),ray=new Raycaster(new Vector3(),new Vector3(0,1,0),0,4.1)
  straits.updateMatrixWorld(true)
  let checks=0,blocked=[]
  for(const r of roads){
    const m=main(straits,marinePart(r).bridge)
    for(let i=0;i<r.nodes.length;i++){
      const [x,z]=r.points[i],y=alt.get(r.nodes[i])
      ray.ray.origin.set(x,y+.1,z)
      const hits=ray.intersectObject(m,false)
      if(hits.length)blocked.push([r.id,i,x,y,z,hits[0].distance])
      checks++
    }
  }
  console.log('Headroom',checks,blocked.length,'blocked',new Set(blocked.map(e=>e[0])))
  assert.equal(blocked.length,0,JSON.stringify(blocked.slice(0,5)))
  straits.dispose()
})
test('independent distance haze, day, rain, night lamps, culling and single release of every buffer',()=>{
  const group=new Group(),root=createStraits(roads,alt)
  group.add(root)
  const near=new Vector3(-1070,35,685),far=new Vector3(1570,2,690)
  const m=main(root,'carvalho'),lamp=root.getObjectByName('carvalho / lights')
  root.update(near,0,0)
  const bright=m.material.color.r,dry=m.material.roughness
  assert.ok(m.visible&&!lamp.visible)
  root.update(far,0,0)
  assert.ok(m.visible&&m.material.color.r<bright&&m.material.emissiveIntensity>0)
  root.update(near,1,1)
  assert.ok(m.material.roughness<dry&&lamp.visible&&lamp.material.emissiveIntensity>0)
  let objects=0
  const resources=new Set()
  root.traverse(m=>{if(m.isMesh){resources.add(m.material);resources.add(m.geometry);objects++}})
  assert.ok(objects<80)
  let released=0
  for(const r of resources)r.addEventListener('dispose',()=>released++)
  root.dispose();root.dispose();root.update(near,0,0)
  assert.equal(released,resources.size)
  assert.equal(group.children.length,0);assert.equal(root.children.length,0)
  const empty=createStraits([],new Map())
  assert.equal(empty.children.length,0);empty.dispose()
})

test('off-centre vehicles clear both structural edges of each diverging ramp',()=>{
  const straits=createStraits(roads,alt),ray=new Raycaster(new Vector3(),new Vector3(0,1,0),0,4.1)
  straits.updateMatrixWorld(true)
  let checks=0
  for(const r of roads.filter(r=>marinePart(r)?.role==='links')){
    const m=main(straits,marinePart(r).bridge)
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[a,b]=r.points[i],length=Math.hypot(a-x,b-z)
      const lo=alt.get(r.nodes[i-1]),hi=alt.get(r.nodes[i]),n=Math.ceil(length/2.7)
      for(let j=0;j<=n;j++)for(const side of [-1.3,0,1.3]){
        ray.ray.origin.set(x+(a-x)*j/n+side*(b-z)/length,lo+(hi-lo)*j/n+.1,z+(b-z)*j/n-side*(a-x)/length)
        const hits=ray.intersectObject(m,false)
        assert.equal(hits.length,0,r.id+' @ '+ray.ray.origin.toArray())
        checks++
      }
    }
  }
  assert.ok(checks>1200);console.log('Ramp width checks',checks)
  straits.dispose()
})

test('registered channel lights stand at the surveyed OSM coordinates above water',()=>{
  const root=createStraits(roads,alt)
  root.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,14)
  for(const [id,x,z] of [['carvalho',-991.87,652.59],['amizade',703.52,1320.13],
    ['amizade',1117.5,253.27],['saiVan',-2263.07,814.14],['macau',1825.67,1297.09],['macau',1560.16,1906.36]]){
    ray.ray.origin.set(x,12,z)
    const hits=ray.intersectObject(main(root,id),false)
    assert.ok(hits.length&&hits[0].point.y>5.8&&hits[0].point.y<8.2,id+' '+x)
  }
  root.dispose()
})
