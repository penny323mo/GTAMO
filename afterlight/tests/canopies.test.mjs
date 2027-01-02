import test from 'node:test'
import assert from 'node:assert/strict'
import {receive} from '../src/render/finish.ts'
import {canopies,posts} from '../src/city/canopies.ts'
import {isCanopy,postId} from '../src/world/open-roofs.ts'
import {standingInSquares} from '../src/render/zone.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'

// Clockwise in plan, as the block hands them over.
const ring=[[0,0],[0,5],[40,5],[40,0]]
test('a covered walk has posts inside its edge and none in the street that crosses it',()=>{
  const free=posts(ring);assert.ok(free.length>=10,String(free.length));assert.ok(free.every(([x,z])=>x>0&&x<40&&z>0&&z<5))
  const cut=posts(ring,[{points:[[20,-30],[20,30]],width:7}]);assert.ok(cut.length<free.length&&cut.every(([x])=>Math.abs(x-20)>=4))
})
test('a roof over a tower is no canopy, and one over a street gets its posts elsewhere',()=>{
  assert.ok(!isCanopy({id:1,kind:'roof',points:ring,height:54}));assert.ok(!isCanopy({id:1,kind:'yes',points:ring,height:4}));assert.ok(isCanopy({id:1,kind:'roof',points:ring,height:56,base:51}))
  assert.equal(canopies([{id:3,kind:'roof',points:ring,ring,height:6,base:5,top:6,lifted:true}],[]).solids.length,0)
})
test('people walk under it: nothing but posts is solid, and the roof faces up',()=>{
  const b={id:957013296,kind:'roof',points:ring,height:null,base:0,levels:null},block=createFootprintBlock([b],[],undefined,undefined,true)
  assert.ok(block.colliders.length>10&&block.colliders.every(c=>Math.max(c.width,c.depth)<.4))
  let up=0;block.traverse(m=>{if(!m.name.startsWith('Canopies · glass'))return;const n=m.geometry.attributes.normal;for(let i=0;i<n.count;i++)if(n.getY(i)>.9)up++;m.geometry.computeBoundingBox();assert.ok(Math.abs(m.geometry.boundingBox.max.y-4.2)<.01)});assert.ok(up>=4)
  // Residents walk round the posts.
  assert.ok(block.colliders.every(c=>c.id===postId)&&standingInSquares(block.colliders).length===block.colliders.length)
  block.dispose()
})

test('the finishing pass leaves the frame under a glass roof without the ragged shadow of its own panes',()=>{
  const b={id:957013296,kind:'roof',points:ring,height:null,base:0,levels:null},block=createFootprintBlock([b],[],undefined,undefined,true)
  receive(block);let frames=0
  block.traverse(m=>{if(m.name.startsWith('Canopies · frame')){frames++;assert.equal(m.receiveShadow,false)}})
  assert.ok(frames);block.dispose()
})
