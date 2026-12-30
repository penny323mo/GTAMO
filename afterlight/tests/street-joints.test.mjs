import test from 'node:test'
import assert from 'node:assert/strict'
import {streetJoints,streetsAround,roundJoint} from '../src/render/fork-edges.ts'

const road=(id,width,nodes,points)=>({id,width,nodes,points})
const quad=(...p)=>new Float32Array(p)

test('ways meeting end to end get a round joint no wider than the narrower one',()=>{
  const joints=streetJoints([road(1,13,[1,2],[[0,0],[20,0]]),road(2,7,[2,3],[[20,0],[30,12]])])
  assert.deepEqual(joints,[{at:[20,0],radius:3.5}])
})

test('a side street ending on a through road fills only its own width or less',()=>{
  const main=road(1,7,[1,2,3],[[-20,0],[0,0],[20,0]])
  assert.deepEqual(streetJoints([main,road(2,4,[2,4],[[0,0],[0,20]])]),[{at:[0,0],radius:3.5}])
  assert.deepEqual(streetJoints([main]),[],'a bend within one way is already joined by its strip')
})

test('the joint covers the wedge that two square ends leave on the outside of a bend',()=>{
  // 45 degree turn, both 7 m wide: the outer wedge lies straight out from the node.
  const out=[3.2*Math.sin(Math.PI/8),-3.2*Math.cos(Math.PI/8)],ring=roundJoint([0,0],3.5)
  let inside=true
  for(let i=0;i<ring.length;i++){
    const [a,b]=[ring[i],ring[(i+1)%ring.length]]
    if((b[0]-a[0])*(out[1]-a[1])-(b[1]-a[1])*(out[0]-a[0])<0)inside=false
  }
  assert.ok(inside)
})

test('kerbs also keep clear of the street beyond a short link',()=>{
  const a=road(1,7,[1,2],[[0,0],[9,0]]),link=road(2,7,[2,3],[[9,0],[11,0]]),b=road(3,7,[3,4],[[11,0],[11,20]])
  const strips=new Map([[a,quad(1)],[link,quad(2)],[b,quad(3)]]),around=streetsAround(strips)
  assert.ok(around.get(a).has(strips.get(link))&&around.get(a).has(strips.get(b)))
  assert.ok(!around.get(a).has(strips.get(a)))
})
