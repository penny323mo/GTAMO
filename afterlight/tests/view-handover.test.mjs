import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ViewHandover} from '../src/render/view-handover.ts'
test('the view glides from the car to the walker and never disturbs the walking solve',()=>{
  const c=new PerspectiveCamera(),h=new ViewHandover(),walk=new Vector3(.4,2.2,3.8)
  c.position.set(-1.3,3.2,7);h.begin(c);h.before(c);c.position.copy(walk)
  let last=new Vector3(-1.3,3.2,7),most=0
  for(let i=0;i<60;i++){
    h.after(c,1/60);most=Math.max(most,c.position.distanceTo(last));last.copy(c.position)
    if(i%3){h.before(c);assert.ok(c.position.distanceTo(walk)<1e-9)}
  }
  assert.ok(most<.2,'jumped '+most);assert.ok(last.distanceTo(walk)<1e-9)
})
