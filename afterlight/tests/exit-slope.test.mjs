import test from 'node:test'
import assert from 'node:assert/strict'
import {scene} from './exit-slope-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
await Physics.init()

for(const rise of [0,.035,.075,.103,-.075])for(const yaw of [0,.42,Math.PI/2]){
  test('driver and the landed soles follow the same bridge plane at '+rise+' yaw '+yaw,t=>{
    const x=scene({rise,yaw,height:1.81})
    t.after(x.close)
    let worst=0,first=0,last=x.before,move=0,during=0
    const ground=p=>8+(p.z-800)*rise
    const sole=s=>Math.min(...x.controls[s].outsole().map(p=>p.y-ground(p)))
    assert.ok(x.exit)
    for(let k=1;k<=98;k++){
      x.step()
      const a=x.draw(k/60)
      const delta=Math.max(...a.pos.map((v,i)=>v.distanceTo(last[i])))
      if(k===1)first=delta
      if(k<=93)during=Math.min(during,sole('R'),sole('L'))
      move=Math.max(move,delta)
      worst=Math.min(worst,sole('R'),sole('L'))
      last=a.pos
    }
    t.diagnostic(JSON.stringify({rise,yaw,first,worst,move,during}))
    assert.ok(first<.001,'driver moved in the first simulation tick')
    assert.ok(worst>-.006&&move<.125,'sole or joint path discontinuity')
  })
}
