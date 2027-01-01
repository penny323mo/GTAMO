import test from 'node:test'
import assert from 'node:assert/strict'
import {leafCrown,treeModel} from '../src/roma/furnish-trees.ts'
test('a crown against a wall has a rounded back, not one upright plane of pressed leaves',()=>{
 for(const variant of [0,1,2,3])for(const close of [false,true]){
  const g=leafCrown(treeModel(variant,variant===3).boughs,variant===3,close,41+variant),p=g.getAttribute('position'),b=g.boundingBox
  let pressed=0;for(let i=0;i<p.count;i++)if(p.getZ(i)<-.4)pressed++
  assert.ok(pressed<p.count*.004,`${variant} ${close}: ${pressed} of ${p.count} pressed flat`)
  assert.ok(b.min.z>-.64);assert.ok(b.max.z>2.4&&b.max.x-b.min.x>4.4,'still a full crown')
 }
})
