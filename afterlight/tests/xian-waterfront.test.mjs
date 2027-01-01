import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {surface} from '../src/world/street.ts'
import {walkFloor} from '../src/world/walks.ts'
import {setup} from './hail-world.mjs'

const w=setup(),{zone,physics,view,player}=w
const eye=new Vector3(161.5,1.71,28.52)
zone.update(eye,0,0)
zone.updateMatrixWorld(true)
after(()=>w.close())
const floor=(x,z)=>surface(view.district,view.altitude,x,z,0)
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.6)
function hit(mesh,x,z){
 ray.ray.origin.set(x,.3,z)
 return ray.intersectObject(mesh,false)[0]?.point.y
}
function get(name){
 const m=zone.getObjectByName(name)
 assert.ok(m?.isMesh&&m.visible,'missing '+name)
 return m
}
test('417921689 crosses the pool in both directions, without filling the water on either side',()=>{
 assert.equal(floor(155.6,73.59).kind,'land','bridge midpoint must be supported')
 const deck=get('冼星海 · 417921689')
 for(let i=0;i<=135;i++){
  const x=152.52+i*.05,z=73.61-.05*i/135
  const g=floor(x,z)
  assert.equal(g.kind,'land')
  assert.equal(g.y,walkFloor(x,z))
  assert.equal(g.y,zone.street.footGround(x,z))
  assert.ok(Math.abs(hit(deck,x,z)-g.y)<.002,'deck/profile mismatch '+x)
  assert.ok(physics.isClear(x,g.y,z),'blocked '+x)
  for(const sign of [-1,1])if(x>153&&x<158.7){
    assert.equal(floor(x,z+sign*1.6).kind,'sea')
    assert.equal(walkFloor(x,z+sign*1.6),undefined)
    assert.ok(!physics.isClear(x,g.y,z+sign*1.2),'missing side rail '+x)
  }
 }
 for(const dir of [-1,1]){
   player.place(dir<0?160.1:151.5,73.59)
   let ticks=0
   while((dir<0?player.x>151.5:player.x<160.1)&&ticks++<340){
     const prev=player.y
     w.walk(dir*Math.PI/2,1,dir===1)
     assert.ok(Math.abs(player.y-prev)<.04,'abrupt transition at '+player.x)
   }
   assert.ok(ticks<340,'impassable crossing')
 }
})
test('the original bridge, marked crossing, tunnel mouth and two vehicle lanes remain open',()=>{
 assert.equal(floor(155.6,-1.46).kind,'land')
 assert.equal(walkFloor(155.6,-1.46),.037)
 for(let x=141.3;x<=159.3;x+=.1)assert.ok(physics.isClear(x,0,-1.46,1.06),'blocked museum access '+x)
 for(let x=137.95;x<=149;x+=.1)assert.ok(physics.isClear(x,0,65.79),'blocked crossing '+x)
 for(let x=138.1;x<145.3;x+=.1)assert.ok(physics.isClear(x,0,93.4),'blocked driveway '+x)
 for(let z=-24;z<=87;z+=.5){
   for(const offset of [-1.69,1.69]){
     const x=137.68+.0042*z+offset
     assert.equal(floor(x,z).kind,'road')
     assert.ok(physics.isClear(x,0,z,1.15),'occupied lane at '+[x,z])
   }
 }
})
test('kerb-side pavers cover the empty slab, leave the lane free and meet the pool at the right grade',()=>{
 const p=get('冼星海 · herringbone')
 assert.ok(p.receiveShadow&&p.material.map?.isTexture&&p.material.bumpMap?.isTexture)
 for(const z of [-19,12,28.52,41,65.79,73.59,85]){
   assert.equal(hit(p,140.98,z),undefined)
   for(const x of [143.9,145.8,148,149.3]){
     const y=hit(p,x,z)
     assert.ok(y>.002&&y<.09,'missing or high paving '+[x,z,y])
     assert.ok(Math.abs(y-walkFloor(x,z))<.004,'shoe support '+[x,z,y])
   }
   assert.equal(hit(p,153.4,z),undefined)
 }
 assert.ok(physics.isClear(146,0,28.52))
 assert.ok(!physics.isClear(141.8,0,30),'chain barrier has no collision')
 assert.ok(physics.isClear(161.5,0,28.52))
})
test('pools have live water below the coping instead of museum window material and no submerged planters',()=>{
 const water=get('冼星海 · reflection pools'),plant=get('文化廣場 · planters')
 const map=water.material.map
 assert.ok(map?.isTexture&&water.material.bumpMap?.isTexture)
 // From a known moment: the clock of the test run may stand at any.
 zone.getObjectByName('NAPE · public promenades').update(eye,1,.5,0)
 const current=map.offset.clone()
 for(const z of [-20,-8,4,28.52,43,61,75.4]){
   for(const x of [154,155.6,157]){
     const y=hit(water,x,z)
     assert.ok(y>-.016&&y<.012,'water level '+[x,z,y])
     assert.equal(hit(plant,x,z),undefined)
     assert.equal(floor(x,z).kind,'sea')
     ray.ray.origin.set(x,.3,z)
     assert.ok(!ray.intersectObject(zone,true).some(h=>h.object.name==='roma:museum:window'))
   }
 }
 assert.equal(hit(water,155.6,-1.46),undefined)
 const promenade=zone.getObjectByName('NAPE · public promenades')
 promenade.update(eye,1,.5,4.5)
 assert.ok(map.offset.distanceTo(current)>.001)
 assert.equal(water.material.map,map)
})
test('the two inset returns clear tree grates and the east shoulder meets the existing limestone walk',()=>{
 const bay=get('冼星海 · inset'),bank=get('冼星海 · museum bank')
 assert.ok(bay.material.bumpMap&&bank.material.bumpMap)
 assert.equal(bank.material,get('NAPE · limestone wave').material)
 for(const [x,z] of [[142.44,7.77],[142.33,-17.48],[143,-11.75],[142.29,1.04]]){
   for(const dx of [-.36,0,.36])for(const dz of [-.36,0,.36])
     assert.equal(hit(bay,x+dx,z+dz),undefined,'asphalt occupies a tree or lamp pit')
 }
 for(const z of [-7.35,5.1])assert.ok(hit(bay,141.65,z)>0)
 for(const z of [14.26,28.52,60,70.4]){
   assert.ok(Math.abs(hit(bank,160.1,z)-walkFloor(160.1,z))<.002)
   assert.equal(hit(bank,158.1,z),undefined)
 }
})
test('night lighting reaches the pavers and nozzle row without leaving an opaque decal or a daytime glow',()=>{
 const p=zone.getObjectByName('NAPE · public promenades')
 p.update(eye,0,0,0)
 const wash=zone.getObjectByName('冼星海 · night spill')
 assert.ok(wash?.isMesh&&!wash.visible)
 p.update(eye,.98,.65,1)
 assert.ok(wash.visible&&wash.material.transparent&&!wash.material.depthWrite)
 assert.ok(hit(wash,143.7,21.33)>0)
 assert.ok(hit(wash,153.11,4.65)>-.004)
 assert.equal(hit(wash,137.95,21.33),undefined)
 p.update(new Vector3(-700,1,210),1,1,2)
 assert.equal(wash.visible,false)
})
