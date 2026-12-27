import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentSteps} from '../src/sim/presentation.ts'

for(const pattern of [[1],[.5],[2],[1,4,9,2,1]]){
  test('pass every undrawn root to the rig once, groups '+pattern,t=>{
    const dt=1/60,motion=[],draw=[]
    let tick=0,backlog=0
    for(let i=0;tick<90;i++){
      const before=tick
      backlog=presentSteps(backlog+pattern[i%pattern.length]*dt,dt,()=>++tick===37,()=>motion.push(tick))
      if(before!==tick){
        draw.push(tick)
        motion.push(tick)
      }
      assert.ok(i<220)
    }
    assert.ok(draw.includes(37))
    assert.deepEqual(motion,Array.from({length:tick},(_,i)=>i+1))
  })
}
