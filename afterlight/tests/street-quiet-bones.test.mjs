import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Group,Mesh} from 'three'
import {quietBones} from '../src/actors/figures.ts'
test('a skeleton is left out of the picture until somebody holds something',()=>{
  const root=new Group(),hips=new Bone(),arm=new Bone(),hand=new Bone();root.add(hips);hips.add(arm);arm.add(hand)
  quietBones(hips,[hips,arm,hand])
  let n=0;root.traverseVisible(()=>n++);assert.equal(n,1)
  const phone=new Mesh();hand.add(phone);n=0;root.traverseVisible(()=>n++);assert.equal(n,5)
  hand.remove(phone);assert.equal(hips.visible,false)
  // Matrices still follow the body, hidden or not.
  root.position.x=3;hand.position.y=1;root.updateMatrixWorld();assert.equal(hand.matrixWorld.elements[12],3);assert.equal(hand.matrixWorld.elements[13],1)
})
test('a body that rests for this picture keeps its matrices',()=>{
  const root=new Group(),hips=new Bone(),held={still:false};root.add(hips);quietBones(hips,[hips],held)
  root.position.x=1;root.updateMatrixWorld();held.still=true;root.position.x=2;root.updateMatrixWorld();assert.equal(hips.matrixWorld.elements[12],1)
  held.still=false;root.updateMatrixWorld(true);assert.equal(hips.matrixWorld.elements[12],2)
})
