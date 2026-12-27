import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounters} from '../src/life/encounters.ts'
import {presentSteps} from '../src/sim/presentation.ts'
const dt=1/60

// A WebKit recording advanced directly from tick 206 (last windup) to 214
// (already retracting). Feed the exact gap as well as irregular frame batches.
for(const batches of [[1],[2],[1,1,3,1,8,2,4],[10,8,1,9],[9]]){
  test('present each real impact before catching up, no lost time '+batches.join(','),()=>{
    const g=createEncounters({physics:{sight:()=>100}})
    const p={x:0,y:0,z:0,yaw:Math.PI/2}
    const n={id:99,x:1.12,y:0,z:0,yaw:-Math.PI/2,visible:true}
    let tick=0,backlog=0,time=0,last=0
    const presented=[]
    const step=()=>{
      g.step(dt,p,[n],{punch:tick===0||tick%30===19})
      tick++
      return g.impactFrame
    }
    for(let frame=0;time<166||backlog>=dt;frame++){
      const span=time>=166?0:Math.min(166-time,batches[frame%batches.length])
      time+=span
      backlog=presentSteps(backlog+span*dt,dt,step)
      const current=g.hud.impact?.chain??0
      if(current>last){
        assert.equal(g.playerPose.stage,'active')
        assert.equal(g.playerPose.stagePhase,0)
        assert.equal(g.npcPose(99).stagePhase,0)
        presented.push(tick-1)
        last=current
      }
      assert.ok(Math.abs(tick*dt+backlog-time*dt)<1e-9)
      assert.ok(frame<220,'unbounded catch-up')
    }
    assert.deepEqual(presented,[10,40,70,100,130])
    assert.ok(backlog<dt&&tick>=165)
  })
}
