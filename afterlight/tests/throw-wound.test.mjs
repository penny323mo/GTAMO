import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Triangle,Vector3} from 'three'
import {propModels} from '../src/life/throwable-model.ts'
import {ThrowImpact} from '../src/life/throw-impact.ts'
import {createPerson} from '../src/actors/person.ts'
import {BloodSpray} from '../src/render/blood-spray.ts'
import {ClothContact} from '../src/render/cloth-contact.ts'

// Measure against both *displayed* meshes in world space, independently
// of the projected broad-phase and the contact point returned by the game.
function distance(mesh,p){
 const faces=mesh.geometry.index.array,tri=new Triangle(),q=new Vector3()
 const vertices=Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>
   mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))
 let d=Infinity
 for(let i=0;i<faces.length;i+=3){
  tri.set(vertices[faces[i]],vertices[faces[i+1]],vertices[faces[i+2]])
  d=Math.min(d,tri.closestPointToPoint(p,q).distanceTo(p))
 }
 return d
}
function street(t,kind,angle,low=false,obstructed=false){
 const people=[{id:12,x:4,y:.105,z:-3}],n=people[0]
 const get=id=>id===n.id?actor:undefined
 const group=new Group(),actor=createPerson({variant:3}),skin=actor.joints.pelvis.parent
 const models=propModels(),cloth=new ClothContact(group,get)
 const sight={sight:(a,b)=>a.distanceTo(b),visitSolids:(_p,_h,visit)=>{if(obstructed)visit()}}
 const ground=()=>n.y,fx=new BloodSpray(group,actor,get,sight,ground,cloth,'surface')
 const impact=new ThrowImpact(sight,()=>skin,ground),id='test-'+kind
 const item={...models.create(kind,id,1),id,kind,state:low?'rolling':'air'}
 t.after(()=>{impact.reset();fx.dispose();actor.dispose();models.dispose()})
 group.add(actor.root,item.mesh)
 actor.root.position.copy(n);actor.root.rotation.y=angle+Math.PI
 actor.pose({time:.31,speed:0,action:'idle'})
 const dir=new Vector3(Math.sin(angle),0,Math.cos(angle))
 item.position=item.mesh.position
 item.velocity=dir.clone().multiplyScalar(low?3:9)
 item.position.copy(n).addScaledVector(dir,-.15-item.half.z)
 item.position.y+=low?item.half.y:1.28
 if(!low)item.mesh.rotation.set(.18,angle,-.21)
 group.updateMatrixWorld(true)
 const hit={...item.position,id:n.id,item:id,kind,speed:item.velocity.length(),impulse:20}
 const damage={...n,amount:13,kind:'throw',point:hit,dx:dir.x,dz:dir.z,down:false,toHero:false,bodyHook:false,offhand:false}
 impact.step(1/60,people);impact.queue(hit,item);impact.step(1/60,people)
 const receipt=impact.present()
 group.updateMatrixWorld(true)
 return {fx,impact,item,skin,receipt,damage}
}
for(const [kind,angle,low]of [['can',1.4],['crate',-.51],['bin',-1.12],['bin',.38,true],['crate',.86,true]]){
 test(kind+(low?' rolling':' airborne')+' issues a single mark at the same visible mesh contact',t=>{
  const {fx,impact,item,skin,receipt,damage}=street(t,kind,angle,low)
  assert.ok(receipt,'no resolved surface contact on the damage draw')
  assert.equal(receipt.id,damage.id)
  assert.equal(receipt.item,item.id)
  assert.equal(receipt.body,skin)
  assert.equal(impact.present(),undefined,'no second damage on a repaint')
  fx.emit(damage);fx.draw(0,receipt)
  assert.equal(fx.stats.hits,1)
  assert.equal(fx.stats.measuredThrows,1)
  assert.equal(fx.cloth.stats.hits,1)
  const p=new Vector3().fromArray(fx.stats.point)
  const d=distance(skin,p),e=distance(item.mesh,p)
  t.diagnostic(JSON.stringify({skin:d,object:e,correction:p.distanceTo(receipt.point),height:p.y}))
  assert.ok(d<.002&&e<.003,'the burst must be at the rim touching the skin')
  assert.ok(p.distanceTo(receipt.point)<.002)
  assert.deepEqual(fx.stats.point,fx.cloth.stats.point)
  fx.draw(1/60,receipt);assert.equal(fx.stats.hits,1)
  impact.reset();assert.equal(impact.present(),undefined)
 })
}
test('rejected geometry, stale item, wrong person and no damage cannot donate a contact',t=>{
 const wall=street(t,'crate',.1,false,true)
 assert.equal(wall.receipt,undefined)
 const {receipt,damage,fx}=street(t,'can',.2)
 assert.ok(receipt)
 fx.draw(0,receipt);assert.equal(fx.stats.hits,0)
 for(const other of [{id:33},{item:'someone-else'},{body:wall.skin},{point:new Vector3(NaN,0,1)}]){
  fx.emit(damage);fx.draw(0,{...receipt,...other})
  assert.equal(fx.stats.measuredThrows,0)
 }
 assert.equal(fx.stats.hits,4)
})
