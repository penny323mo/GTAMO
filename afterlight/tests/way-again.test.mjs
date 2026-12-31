import test from 'node:test'
import assert from 'node:assert/strict'
import {Guide} from '../src/ui/way.ts'
test('a car standing where no way is found has it asked for again from other points, and then no more',()=>{
  const g=new Guide(),car={x:0,z:0,yaw:0},to=[300,300],asked=[]
  for(let t=0;t<20;t+=.1){const a=g.step(.1,car,to);if(a)asked.push(Math.round(a[0][1]))}
  assert.deepEqual(asked,[14,34,3,58])
  // Found from the second point: no further questions while it holds.
  const h=new Guide();h.step(.1,car,to);for(let t=0;t<1.6;t+=.1)h.step(.1,car,to)
  h.route=[[0,0],[0,100]];let more=0;for(let t=0;t<10;t+=.1)if(h.step(.1,car,to))more++
  assert.equal(more,0)
})
