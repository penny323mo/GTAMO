import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounters} from '../src/life/encounters.ts'
const gap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))

test('side-on Roma encounter pivots into range without a one-frame turn or moving the physical route',()=>{
  const game=createEncounters({physics:{sight:()=>80}})
  const p={x:0,y:.105,z:0,yaw:Math.PI/2}
  const n={id:21,x:.68,y:.105,z:.87,yaw:-Math.PI/2,visible:true}
  let h=p.yaw,o=n.yaw
  for(let i=0;i<218;i++){
    n.x=.436+Math.max(0,10-i)*.023
    const yaw=Math.atan2(n.x,n.z)
    game.step(1/60,p,[n],{yaw,punch:i===0||i===19})
    const active=game.playerPose,b=game.npcPose(21)
    const lead=game.turns?.hero??active?.yaw??p.yaw
    const other=game.turns?.other(n)??b?.yaw??n.yaw
    assert.ok(gap(lead,h)<.192,'player snapped tick '+i+' '+gap(lead,h))
    assert.ok(gap(other,o)<.192,'resident snapped tick '+i+' '+gap(other,o))
    if(i===10||i===40){
      assert.ok(gap(lead,yaw)<.035&&gap(other,yaw-Math.PI)<.095,'misaligned at contact')
      assert.equal(b?.action,'hit')
    }
    if(i<10)assert.equal(game.holds(n.id),false,'pre-turn must not stop a pedestrian')
    assert.equal(n.yaw,-Math.PI/2);assert.equal(p.yaw,Math.PI/2)
    h=lead;o=other
  }
  game.cancel()
  assert.equal(game.turns.hero,undefined);assert.equal(game.turns.other(n),undefined)
})
