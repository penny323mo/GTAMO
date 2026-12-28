import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounters} from '../src/life/encounters.ts'

function street(){
  const p={x:0,y:0,z:0,yaw:0}
  const n={id:31,x:0,y:0,z:1.12,yaw:Math.PI,visible:true,activity:'walk'}
  const people=[n],hits=[]
  const g=createEncounters({physics:{sight:()=>Infinity}})
  function frame(i,keys={},yaw=0){
    g.step(1/60,p,people,{...keys,yaw})
    if(g.impactFrame&&g.hud.impact?.frames===38&&g.hud.impact.kind==='strike')
      hits.push([i,g.hud.impact.id,g.hud.targetHp])
  }
  return {p,n,people,g,hits,frame}
}

test('only fresh punches from the actual hit through recovery can queue one more punch',()=>{
  for(const at of [1,3,6,8,9,10,11,12,13,14,15,20,29]){
    const {frame,hits}=street()
    for(let i=0;i<=46;i++)frame(i,{punch:i===0||i===at})
    assert.deepEqual(hits,at<10?[[10,31,46]]:[[10,31,46],[40,31,32]],'tap at '+at)
  }
})

test('a target steps outside and returns one tick late, so the earlier miss must not be carried',()=>{
  for(const at of [10,11]){
    const {frame,hits,n}=street()
    for(let i=0;i<=46;i++){
      n.z=i===10?1.61:1.12
      frame(i,{punch:i===0||i===at})
    }
    assert.deepEqual(hits,at===10?[[11,31,46]]:[[11,31,46],[40,31,32]])
  }
})

test('extra taps in the same punch, and holding the pad, do not queue a third punch',()=>{
  for(const taps of [[0,10,12,14,19,29],[0,10,12,14],[0,10]]){
    const {frame,hits,g}=street()
    for(let i=0;i<76;i++)frame(i,{punch:taps.includes(i)||taps.length===2&&i>=10})
    assert.deepEqual(hits,[[10,31,46],[40,31,32]])
    assert.notEqual(g.playerPose?.action,'strike')
  }
  const {frame,hits}=street()
  for(let i=0;i<46;i++)frame(i,{punch:true})
  assert.deepEqual(hits,[[10,31,46]])
})

test('an early or recovery punch stays with the actual person when a closer bystander arrives',()=>{
  for(const at of [10,12,19])for(const invalid of ['nearer','hidden','reused','left','cross','board','height','range','turned']){
    const {g,n,people,hits,frame}=street()
    const next={...n,id:invalid==='reused'?n.id:701,z:.81}
    for(let i=0;i<=46;i++){
      if(i===24){
        people.push(next)
        if(invalid==='hidden')n.visible=false
        if(invalid==='reused'||invalid==='left')people.shift()
        if(invalid==='cross'||invalid==='board')n.activity=invalid
        if(invalid==='height')n.y=.83
        if(invalid==='range')n.z=1.7
      }
      frame(i,{punch:i===0||i===at},invalid==='turned'&&i>24?Math.PI:0)
    }
    assert.deepEqual(hits,invalid==='nearer'?[[10,31,46],[40,31,32]]:[[10,31,46]],[at,invalid].join(' '))
    assert.equal(g.holds(next.id),false)
  }
})

test('a separate new command can deliberately select another target',()=>{
  const {n,people,frame,hits}=street()
  for(let i=0;i<=42;i++){
    if(i===21)people.push({...n,id:44,z:.93})
    frame(i,{punch:i===0||i===11||i===30})
  }
  assert.deepEqual(hits,[[10,31,46],[40,44,46]])
})

test('cancel, travel reset and a projectile interrupt remove anticipated punches',()=>{
  for(const at of [10,19])for(const cancel of ['cancel','reset','throw']){
    const {g,frame,hits,n}=street()
    for(let i=0;i<=46;i++){
      if(i===24){
        if(cancel==='throw')g.onHit({...n,item:'can',kind:'can',speed:4,impulse:4})
        else g[cancel]()
      }
      frame(i,{punch:i===0||i===at})
    }
    assert.deepEqual(hits,[[10,31,46]],cancel+' at '+at)
    assert.notEqual(g.playerPose?.action,'strike')
  }
})

test('an active kick, simultaneous controls and a kick edge during contact never queue a punch',()=>{
  for(const edge of [{kick:true},{punch:true,kick:true},{punch:true,dodge:true},{punch:true,guard:true}]){
    const {frame,hits,g}=street()
    for(let i=0;i<=45;i++)frame(i,i===0?{punch:true}:i===11?edge:{})
    assert.deepEqual(hits,[[10,31,46]])
    assert.equal(g.hud.targetHp,46)
  }
  const {frame,hits,g}=street()
  for(let i=0;i<=54;i++)frame(i,{kick:i===0,punch:i===19})
  assert.deepEqual(hits,[])
  assert.equal(g.hud.targetHp,38)
})
