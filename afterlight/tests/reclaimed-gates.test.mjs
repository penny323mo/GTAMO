import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {Physics} from '../src/sim/physics.ts'
import {zoneB} from '../src/roma/zone-b-data.ts'
import {createReclaimedGates} from '../src/roma/reclaimed-gates.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const nodes=[...zoneB.gates,...zoneB.entrances]
const ways=nodes.map(n=>scenery.roads.find(r=>r.nodes.includes(n.id)))
const frames=nodes.map(({x,z},i)=>{
 // Independently measured from both adjacent OSM segments, pointing into the lot.
 const yaw=[1.3164388218671668,3.42048221182127,-1.064940796106674][i]
 const u=Math.sin(yaw),v=Math.cos(yaw)
 return {x,z,yaw,u,v,at:(a,b,y=0)=>new Vector3(x+a*v+b*u,y,z-a*u+b*v)}
})

test('only the two gate nodes receive a raised boom and the western entrance gets a pierced, legible P without arms',()=>{
 const g=createReclaimedGates(scenery),heights=[0,0,0]
 try{
  assert.deepEqual(ways.map(r=>r.id),[1306400401,1306413146,1306429013])
  g.updateMatrixWorld(true)
  let triangles=0,draws=0
  g.traverse(m=>{
   if(!m.isMesh)return
   assert.ok(m.material.isMeshStandardMaterial&&m.geometry.attributes.normal)
   triangles+=m.geometry.index.count/3;draws++
   const p=m.geometry.attributes.position,v=new Vector3()
   for(let j=0;j<p.count;j++){
    const {x,y,z}=v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld)
    const i=nodes.findIndex(n=>Math.hypot(x-n.x,z-n.z)<4.3)
    assert.ok(i>=0,'stray gate geometry '+[x,y,z])
    heights[i]=Math.max(heights[i],y)
    const r=ways[i]
    for(let k=1;k<r.points.length;k++)
     assert.ok(projectToSegment(x,z,r.points[k-1],r.points[k]).distance>r.width*.5+.25,'blocks service lane '+r.id)
   }
  })
  assert.ok(heights[0]>5.7&&heights[1]>5.7&&heights[2]>2.4&&heights[2]<3.4,heights.join())
  assert.ok(draws<=5&&triangles<9500,'draws / triangles '+[draws,triangles])
  const f=frames[2],face=g.getObjectByName('Zona B · reflective enamel')
  for(const side of [1,-1]){
   const hit=(x,y)=>new Raycaster(f.at(-2.95+side*x,side*2,2.58+y),
     new Vector3(-side*f.u,0,-side*f.v),0,2).intersectObject(face,false).length
   assert.ok(hit(-.118,-.126),'P stem missing')
   assert.equal(hit(.012,.105),0,'closed P counter')
   assert.equal(hit(.118,-.126),0,'mirrored P')
  }
 }finally{g.dispose()}
})

test('guard furniture blocks impacts without an invisible barrier across any mapped approach',async()=>{
 await Physics.init()
 const g=createReclaimedGates(scenery),physics=new Physics()
 try{
  assert.ok(g.colliders.length>=5&&g.colliders.length<=10)
  physics.replace(g.colliders)
  for(const o of g.colliders.filter(o=>!o.base))
    assert.ok(!physics.isClear(o.x,0,o.z,.31),'missing physical base')
  for(const {at,u,v,yaw} of frames){
   for(const d of [-1.4,0,1.4])for(let i=-12;i<=12;i++){
    const p=at(d,i*.33)
    assert.ok(physics.isClear(p.x,0,p.z,.38),'blocked pedestrian')
   }
   for(const s of [1,-1])for(const side of [-.3,.3]){
    const p=at(side,-s*8)
    const delta=physics.move(p,{x:s*u*16,y:0,z:s*v*16},undefined,{width:2.6,length:11.2,yaw:yaw+(s<0?Math.PI:0)})
    assert.ok(Math.hypot(delta.x-s*u*16,delta.z-s*v*16)<.005,'clearance for bus')
   }
  }
 }finally{g.dispose();physics.dispose()}
})

test('stale coordinates or missing OSM links never produce guessed fixtures, windows or colliders',()=>{
 const bad=ways.map(r=>({...r,points:r.points.map(([x,z])=>[x+9,z])}))
 for(const roads of [[],bad,ways.map(r=>({...r,tunnel:true})),ways.map(r=>({...r,width:9}))]){
  const g=createReclaimedGates({...scenery,roads})
  assert.equal(g.children.length,0);assert.equal(g.colliders.length,0)
  g.update(new Vector3(),.5,1);g.dispose()
 }
})

test('gate weather response and release are bounded across camera switches and repeat shutdown',()=>{
 const g=createReclaimedGates(scenery)
 const lamp=g.getObjectByName('Zona B · pilot lights'),metal=g.getObjectByName('Zona B · galvanised hardware')
 const counts=new Map()
 g.traverse(o=>{
  if(o.isMesh)for(const r of [o.geometry,o.material]){
   counts.set(r,0);r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1))
  }
 })
 const camera=new Vector3(-403,2,298)
 g.update(camera,0,0)
 const day=lamp.material.emissiveIntensity,dry=metal.material.roughness
 assert.ok(g.visible&&lamp.visible&&metal.castShadow)
 g.update(camera,1,1)
 assert.ok(lamp.material.emissiveIntensity>day&&metal.material.roughness<dry-.1)
 for(let i=0;i<120;i++){
  g.update(camera.set(-703,1.7,403),.5,1)
  assert.ok(g.visible&&!lamp.visible)
  g.update(camera.set(19,1.7,-5),.5,0)
  assert.ok(!g.visible)
 }
 g.dispose();g.dispose();g.update(camera,1,0)
 assert.ok([...counts.values()].every(n=>n===1)&&!g.children.length&&!g.colliders.length)
})
