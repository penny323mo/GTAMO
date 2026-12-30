import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounters} from '../src/life/encounters.ts'

// Exact step at which input, damage and traffic regain a real target.
function knockdown(extendedRise=true,overrides={}){
  const events=[],p={x:0,y:0,z:0,yaw:0},n={id:7,variant:6,x:0,y:0,z:1.12,yaw:Math.PI,
    visible:true,activity:'browse',browseRemaining:2,...overrides}
  let tick=0
  const g=createEncounters({physics:{sight:()=>100},extendedRise,onDamage:d=>events.push([tick,d.kind,d.amount,d.down])})
  function step(input={},who=n){
    tick++;g.step(1/60,p,[who],input)
    return g.npcPose(who.id)
  }
  for(let i=0;i<=103;i++)step({kick:i===0||i===43||i===86})
  assert.deepEqual(events,[[18,'kick',22,false],[61,'kick',22,false],[104,'kick',16,true]])
  return {g,n,p,events,step,draw:()=>g.npcDrawPose(n)}
}

test('the extra half second is visible only and redraws never consume it',()=>{
  const {g,n,p,step,draw}=knockdown()
  for(let age=0;age<=200;age++){
    if(age)step()
    const view=draw()
    assert.equal(g.holds(n.id),age<170)
    assert.equal(!!g.nearest(p,[n]),age>=170)
    assert.equal(g.npcPose(n.id)?.action,age<170?'down':undefined)
    if(age>=200){assert.equal(view,undefined);continue}
    assert.equal(view.action,'down')
    assert.equal(view.activeEnd,110/200)
    assert.equal(view.phase,age/200)
    assert.equal(view.stagePhase,age<110?age/110:(age-110)/90)
    assert.strictEqual(draw(),view)
  }
})

test('a short browse, a passing resident and an escaping driver retain the original handoff',()=>{
  for(const [enabled,options] of [[false,{}],[true,{browseRemaining:.9}],
    [true,{activity:'walk'}],[true,{activity:'avoid',browseRemaining:0}]]){
    const {g,n,step,draw}=knockdown(enabled,options)
    for(let age=0;age<=180;age++){
      if(age)step()
      assert.strictEqual(draw(),g.npcPose(n.id))
      if(age<170)assert.equal(draw().activeEnd,110/170)
      else assert.equal(draw(),undefined)
    }
  }
})

test('at the handoff, talk, attacks, throws and healing use the same simulation as the control',()=>{
  for(const [input,age] of [['talk',170],['punch',169],['punch',170],['kick',170],['punch',182],
    ['throw',169],['throw',170],['throw',189],['talk',195],['talk',210]]){
    const a=knockdown(false),b=knockdown(true)
    for(let i=1;i<=232;i++){
      for(const {g,n,step} of [a,b]){
        if(i===age&&input==='throw')g.onHit({id:n.id,item:'can',kind:'can',x:0,y:1,z:n.z,impulse:14,speed:4})
        step(i===age?{[input]:true}:{})
      }
      assert.deepEqual(b.g.hud,a.g.hud)
      assert.deepEqual(b.g.playerPose,a.g.playerPose)
      assert.deepEqual(b.g.npcPose(b.n.id),a.g.npcPose(a.n.id))
      assert.equal(b.g.holds(b.n.id),a.g.holds(a.n.id))
      assert.deepEqual(b.events,a.events)
      if(i===age&&age>=170&&input==='talk')assert.equal(b.draw().action,'talk')
      if(i===age&&age>=170&&input==='throw')assert.equal(b.draw().action,'hit')
    }
    if(input==='punch'||input==='kick'||input==='throw'){
      assert.equal(b.events.filter(e=>e[1]!=='reply').length,age<170?3:4)
      if(age>=170)assert.equal(b.events[3][0],104+age+(input==='throw'?0:input==='kick'?17:10))
    }
  }
})

test('a route change, a recycled street slot or cancellation cannot resume an old recovery',()=>{
  for(const reason of ['walk','recycle','hide','cancel','reset']){
    const {g,n,step,draw}=knockdown()
    for(let i=1;i<=173;i++)step()
    assert.equal(draw().action,'down')
    if(reason==='walk'){n.activity='walk';step();n.activity='browse'}
    if(reason==='recycle'){const other={...n};step({},other);assert.equal(g.npcDrawPose(other),undefined)}
    if(reason==='hide'){n.visible=false;step();n.visible=true}
    if(reason==='cancel')g.cancel()
    if(reason==='reset')g.reset()
    assert.equal(draw(),undefined)
    step()
    assert.equal(draw(),undefined)
  }
})
