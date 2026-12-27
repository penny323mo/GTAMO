import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

for(const [kind,target] of [['kick','torso'],['reply','shirt'],['guard','arms']]){
  test('contact capture measures '+kind+' against the posed '+target+' and rejects a displaced opponent',t=>{
    const {rig:a}=actor(baseHeight),b=createPerson({variant:1})
    const effect=createEncounterPose(a),npc=createNpcEncounterPose(b)
    t.after(()=>{a.dispose();b.dispose()})
    const g=createEncounters({physics:{sight:()=>100},kickScale:()=>a.root.scale.y})
    const p={x:0,y:.105,z:0,yaw:0},n={id:1,x:0,y:.105,z:kind==='kick'?1.75:1.15,yaw:Math.PI,visible:true}
    for(let i=0;i<60;i++){
      g.step(1/60,p,[n],{kick:i===0&&kind==='kick',punch:i===0&&kind!=='kick',guard:kind==='guard'&&i>=18})
      const cmd=g.playerPose,other=g.npcPose(n.id)
      a.root.position.set(p.x,p.y,p.z);a.root.rotation.y=g.turns.hero??p.yaw
      b.root.position.set(n.x,n.y,n.z);b.root.rotation.y=g.turns.other(n)??n.yaw
      const state={time:i/60,action:'idle',speed:0}
      a.pose(state);b.pose(state);effect.apply(1/60,cmd);npc.apply(1/60,other)
      a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
      if(!g.impactFrame||i!== (kind==='kick'?17:49))continue
      const key=kind==='kick'?'kick':'reply'
      const result=strikeProbe(a,b,cmd,other)?.[key]
      assert.equal(result?.target,target)
      assert.ok(result.vertices>=180&&Number.isFinite(result.gap)&&result.gap<.045,JSON.stringify(result))
      b.root.position.z+=.85;b.root.updateMatrixWorld(true)
      assert.equal(strikeProbe(a,b,cmd,other)?.[key]?.gap,null)
      return
    }
    assert.fail('Unreached impact')
  })
}
