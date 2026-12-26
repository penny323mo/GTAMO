import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const bytes=readFileSync('public/assets/long.glb')
const g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
test('the shipped runner has an articulated anime face, separate eye ink and a fitted nape',()=>{
 const shape=g.scenes[0].extras
 assert.equal(shape.direction,'afterlight-ink')
 assert.equal(shape.sourceDigest,'4af2194f90ba846f3b13c00b50b14262419062d2171d17de922bcce2f89979c7')
 for(const name of ['Skin','Iris','Sclera','Eyelashes','Brows','Glint','Mouth','Ears','Nape','BodySkin','Hair']){
   const m=g.meshes.find(m=>m.name===name)
   assert.ok(m,name)
   const p=m.primitives[0],v=g.accessors[p.attributes.POSITION]
   assert.ok(v.count>50)
   if(['Eyelashes','Sclera','Skin'].includes(name)){
     assert.deepEqual(m.extras.targetNames,['Blink'])
     const movement=g.accessors[p.targets[0].POSITION]
     assert.ok(movement.min[1]<-.006,'the line descends over the eye')
   }
   if(name==='Skin')assert.ok(v.min[1]>1.495&&v.max[1]>1.71)
   if(name==='BodySkin')assert.ok(v.max[1]<1.61)
 }
})
