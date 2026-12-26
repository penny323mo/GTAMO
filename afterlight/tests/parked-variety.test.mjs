import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Color,Matrix4,Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaParking,romaBays} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

const bays=romaBays(romaCurb),parked=romaParking(romaCurb)
const seat=id=>parked.find(v=>v.seed===bays.find(b=>b.id===id).seed)
function inspect(p,d){
 const fleet=createParked([p])
 try{
   fleet.update(new Vector3(p.x,.7,p.z-d),0,0)
   const coat=fleet.children.find(m=>m.visible&&m.name.endsWith('.coat'))
   const matrix=new Matrix4(),color=new Color()
   coat.getMatrixAt(0,matrix);coat.getColorAt(0,color)
   return {height:coat.geometry.boundingBox.max.y,forward:matrix.elements[10],color,body:coat.name,
     collision:fleet.colliders[0],reflectivity:coat.material.clearcoat}
 }finally{fleet.dispose()}
}
test('the first two family vehicles retain distinct roofs, facing directions and paint through all three tiers',()=>{
 const a=seat('B2'),b=seat('B3')
 assert.equal(a.kind,'van');assert.equal(b.kind,'van')
 for(const d of [3.5,8.4,17.5]){
   const first=inspect(a,d),second=inspect(b,d)
   assert.ok(second.height-first.height>.13,JSON.stringify({d,first,second}))
   assert.ok(first.forward<-.9&&second.forward>.9)
   assert.ok(first.color.r-second.color.r>.32)
   assert.ok(first.reflectivity>.65&&second.reflectivity>.65)
   for(const [v,r] of [[a,first],[b,second]]){
     assert.deepEqual([r.collision.x,r.collision.z,r.collision.yaw],[v.x,v.z,v.yaw])
   }
 }
})
test('nearby rows include visible front and rear service detail without changing a bay',()=>{
 for(const row of ['B','C','E']){
   const choices=bays.filter(p=>p.id[0]===row&&!p.vacant).map(b=>seat(b.id))
   const signs=choices.map(p=>Math.sign(inspect(p,7.5).forward*Math.cos(p.yaw)))
   assert.ok(signs.includes(1)&&signs.includes(-1),row)
   for(let i=1;i<choices.length;i++){
     const a=inspect(choices[i-1],7.5),b=inspect(choices[i],7.5)
     assert.notEqual(a.color.getHex(),b.color.getHex())
     if(choices[i-1].kind===choices[i].kind)assert.ok(Math.sign(a.forward)!==Math.sign(b.forward)||a.body!==b.body,row)
   }
 }
})
test('registration ink stays in place through shell changes, then fades in the distance',()=>{
 for(const [id,distances] of [['B1',[3,6.29,6.31,12,14.98,15.02,18,22,26]],['B2',[3,6.29,6.31,12,14.98,15.02,18,22,26]],['A2',[2,3.94,3.96,7,9.97,10.01,12,13,16]]]){
   const p=seat(id),fleet=createParked([p]),marks=fleet.children.find(m=>m.name.endsWith('.marks'))
   let near,ref,brightness=1
   for(const [i,d] of distances.entries()){
     fleet.update(new Vector3(p.x,.7,p.z-d),0,0)
     if(i===distances.length-1){assert.equal(marks.count,0);continue}
     if(!i){near=marks.count;ref=marks.instanceMatrix.array.slice(0,near*16);assert.ok(near>20)}
     assert.equal(marks.count,near,id+' '+d)
     assert.deepEqual(marks.instanceMatrix.array.slice(0,near*16),ref)
     const ink=new Color()
     if(marks.instanceColor)marks.getColorAt(0,ink)
     assert.ok(ink.r<=brightness+.0001&&ink.r>0);brightness=ink.r
   }
   assert.ok(brightness<.16,'expected gradual falloff')
   fleet.dispose()
 }
})
