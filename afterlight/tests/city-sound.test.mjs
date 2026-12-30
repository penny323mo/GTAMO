import test from 'node:test'
import assert from 'node:assert/strict'
import {engineNote,footfall} from '../src/sound/city-sound.ts'

test('an engine climbs through its gears and never hunts at a steady speed',()=>{
  for(const [kind,top] of [['car',30],['bike',26],['bus',18]]){
    let gear=0,shifts=0,last=0
    for(let v=0;v<=top;v+=.05){
      const n=engineNote(kind,v,gear,.8)
      if(n.gear!==gear)shifts++
      gear=n.gear;last=n.hz
      assert.ok(n.hz>15&&n.hz<170,`${kind} ${v} ${n.hz}`)
    }
    assert.ok(shifts>=3,kind);assert.ok(last>engineNote(kind,0,0).hz)
    for(let v=0;v<=top;v+=.37){
      const a=engineNote(kind,v,gear),b=engineNote(kind,v,a.gear),c=engineNote(kind,v,b.gear)
      assert.equal(b.gear,c.gear)
    }
  }
})
test('each stride sounds twice, once for each foot, also across the seam',()=>{
  const feet=[]
  for(let i=0,p=.5;i<300;i++){const q=(p+.01)%1,f=footfall(p,q);if(f!==undefined)feet.push(f);p=q}
  assert.equal(feet.length,6)
  for(let i=1;i<feet.length;i++)assert.notEqual(feet[i],feet[i-1])
})
