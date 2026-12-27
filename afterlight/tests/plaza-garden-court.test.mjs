import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {plazaWays} from '../src/roma/plaza-data.ts'
import {createPlaza} from '../src/roma/plaza.ts'

const park=createPlaza(),eye=new Vector3(-162,1.6,36.4)
park.update(eye,0,0,0);park.updateMatrixWorld(true)
after(()=>park.dispose())
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),.01,2)
const lookup=name=>park.getObjectByName('park · '+name)
function hit(mesh,x,z){
 ray.ray.origin.set(x,1.6,z)
 return ray.intersectObject(mesh,false)[0]
}

test('the four diagonal runs reach the open screens on laid brick and the centre is inset calçada',()=>{
 const brick=lookup('east garden brick'),stone=lookup('calçada')
 assert.ok(brick?.material.map?.isDataTexture&&brick.material.bumpMap)
 const [cx,cz]=plazaWays[405596066][1]
 for(const id of [405596066,405596067])for(const [x,z] of [plazaWays[id][0],plazaWays[id][2]]){
  for(let n=2;n<=17;n++){
   const u=n/36
   const floor=hit(brick,x+(cx-x)*u,z+(cz-z)*u)
   assert.ok(floor&&floor.point.y>=.002&&floor.point.y<.014,[id,x,z,n].join())
  }
 }
 for(const sign of [-1,1])for(const axis of [0,1]){
  const light=(u,v)=>{
   const k=hit(stone,cx+(axis?u:v),cz+(axis?v:u))
   assert.ok(k&&k.point.y>0&&k.point.y<.014)
   return stone.geometry.attributes.color.getY(k.face.a)
  }
  assert.ok(light(sign*2.36,.54)<.26,'missing inset square border')
  assert.ok(light(sign*.31,.54)>.39,'centre filled by an obsolete solid motif')
 }
 assert.ok(stone.material.aoMap?.isDataTexture,'missing shade beneath seats and planting')
})

test('planted stone returns frame the gate without blocking its posts, the two arcades or the main pavement',async()=>{
 const verge=lookup('garden verge')
 assert.ok(verge)
 for(const z of [34.5,38.3])for(const x of [-161.8,-162.6,-163.7]){
  const roof=hit(verge,x,z)
  assert.ok(roof&&roof.point.y>.46&&roof.point.y<1.2,'planted return '+[x,z])
 }
 const pair=park.colliders.filter(o=>o.x> -155.9&&o.x< -154.92&&Math.abs(o.z-36.38)<1.45&&o.height>.6)
 assert.equal(pair.length,2)
 assert.ok(pair.every(o=>Math.abs(o.z-36.38)>.62))
 await Physics.init()
 const sim=new Physics()
 try{
  sim.sizePerson(1.98,.37);sim.replace(park.colliders)
  for(let i=0;i<=325;i++)for(const shift of [-.19,0,.19]){
   const x=-154.88-i*.1,z=36.38+shift
   assert.ok(sim.isClear(x,0,z,.38),'gate centre blocked '+[x,z])
  }
  for(const o of pair)assert.equal(sim.isClear(o.x,0,o.z,.38),false)
  assert.equal(sim.isClear(-162,.005,34.5,.38),false)
 }finally{sim.dispose()}
})

test('the low bed undulates beneath separate close leaves and the garden yields its extra work at distance',()=>{
 const verge=lookup('garden verge'),brick=lookup('east garden brick'),foliage=lookup('garden leaves')
 assert.ok(verge&&brick&&foliage)
 const heights=Array.from({length:48},(_,i)=>hit(verge,-155.49,23+i*.18)?.point.y)
 assert.ok(heights.every(h=>h>.17&&h<.72))
 assert.ok(Math.max(...heights)-Math.min(...heights)>.041)
 let tris=0
 for(const m of [verge,brick,foliage]){
  assert.ok(m.visible)
  tris+=m.geometry.index.count/3
 }
 assert.ok(tris<39000,'dedicated garden faces '+tris)
 const dry=brick.material.roughness
 park.update(new Vector3(-480,3,22),.6,1,2)
 assert.ok(!foliage.visible&&!verge.visible)
 park.update(eye,.6,1,3)
 assert.ok(foliage.visible&&verge.visible&&brick.material.roughness<dry)
 park.update(eye,0,0,4)
})
