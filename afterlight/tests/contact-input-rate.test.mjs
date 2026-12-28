import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounters} from '../src/life/encounters.ts'
import {presentSteps} from '../src/sim/presentation.ts'

const combo=[
  [10,91,46,14,'R'],[40,91,32,14,'L'],[70,91,18,14,'R-hook'],
  [100,91,4,14,'L'],[130,91,0,4,'R']
]

function replay(hz,present,mode,delay){
  const player={x:0,y:0,z:0,yaw:0}
  const target={id:91,x:.05,y:0,z:1.14,yaw:Math.PI,visible:true,activity:'walk'}
  const other={...target,id:mode==='reused'?target.id:92,z:.73}
  const people=[target],hits=[]
  let wall=false,yaw=0
  const game=createEncounters({physics:{sight:()=>wall?0:Infinity}})
  const span=1/hz,dt=present?1/60:span
  let backlog=0,ticks=0,next=0,change=Infinity,punch=false,previous
  function step(){
    game.step(dt,player,people,{punch,yaw})
    punch=false
    ticks+=dt*60
    return game.impactFrame
  }
  for(let frame=0;frame<3*hz;frame++){
    if(frame===change){
      if(mode==='nearer')people.unshift(other)
      if(mode==='reused'||mode==='left')people[0]=other
      if(mode==='wall')wall=true
      if(mode==='turn')yaw=Math.PI
    }
    if(frame===next)punch=true
    if(present)backlog=presentSteps(backlog+span,dt,step,undefined,span,span)
    else step()

    // A direct 30 Hz call finishes one tick beyond impact. The street
    // presenter must stop on the hit before consuming the remaining time.
    const hit=game.hud.impact
    if(!hit||hit===previous)continue
    previous=hit
    const pose=game.playerPose,offset=!present&&hz===30?1:0
    if(present)assert.ok(game.impactFrame)
    assert.equal(hit.kind,'strike')
    assert.equal(hit.chain,hits.length+1)
    assert.equal(pose.stage,'active')
    assert.equal(pose.stagePhase,offset/5)
    const hand=pose.offhand?'L':pose.bodyHook?'R-hook':'R'
    hits.push([ticks-1-offset,hit.id,game.hud.targetHp,hit.damage,hand])
    if(hits.length===1)change=frame+hz/10
    // A tap between draws reaches the next input sample, even if that
    // draw has no simulation step yet (120 Hz).
    if(hits.length<5)next=frame+Math.ceil(delay*hz/1000)
  }
  assert.equal(game.holds(other.id),false)
  if(hits.length===5){
    assert.equal(game.hud.hp,100)
    assert.equal(game.npcPose(target.id)?.action,'down')
  }
  return hits
}

for(const hz of [30,60,120])for(const present of [false,true]){
  for(const mode of ['solo','nearer','reused','left','wall','turn']){
    test(`contact taps at ${hz} Hz, ${present?'presentSteps':'direct'}, ${mode}`,()=>{
      const expected=mode==='solo'||mode==='nearer'?combo:combo.slice(0,1)
      for(let ms=20;ms<=45;ms++)assert.deepEqual(replay(hz,present,mode,ms),expected,ms+' ms')
    })
  }
}
