import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {Controls} from '../src/ui/input.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'

await Physics.init()
const dt=1/60,pi=Math.PI
function street(t,view=0,keys){
 const world=new Physics(),scene=new Group(),life=new StreetLife(scene,[]),p=new Walker(world,0,0)
 const {rig}=actor(baseHeight),play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
 const people=[],pressed=new Set(),g=play.encounters
 keys??={yaw:view,pitch:.08,forward:0,right:0,down:()=>false,take:k=>pressed.delete(k)}
 keys.yaw=p.yaw=view
 function at(id,angle,gap=1.13){
   const n={id,x:gap*Math.sin(view+angle),z:gap*Math.cos(view+angle),y:0,variant:1,yaw:view+angle+pi,visible:true,activity:'walk'}
   people.push(n)
   return n
 }
 let time=0
 function step(key,seconds=dt){
   if(key)pressed.add(key)
   play.input(keys)
   const locked=play.locked
   p.step({yaw:keys.yaw,forward:locked?0:keys.forward,right:locked?0:keys.right},seconds)
   play.advance(seconds,undefined,people)
   time+=seconds
 }
 function pose(){
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
   rig.pose({speed:p.speed,time,action:p.action,reacting:g.directedYaw!==undefined})
   play.pose(dt,rig.root)
   rig.root.updateMatrixWorld(true)
   return rig.root.rotation.y
 }
 t.after(()=>{play.dispose();life.dispose();rig.dispose();world.dispose()})
 return {play,p,g,world,keys,people,at,step,pose,rig}
}

for(const [key,move,windup,hp] of [['KeyF','strike',10,46],['KeyG','kick',17,38]]){
 for(const [label,angle,forward,right] of [
   ['behind',pi,-1,0],['left',pi/2,0,-1],['right',-pi/2,0,1],['ahead',0,1,0]
 ])test(move+' '+label+' points at the selected body at first contact, retaining the input view',t=>{
   const view=2.86,f=street(t,view),{step,pose,g,p,keys}=f
   const n=f.at(8,angle,move==='kick'?1.45:1.13),closer=f.at(4,angle+pi,.76)
   const b=createPerson({variant:n.variant,lod:'high'}),react=createNpcEncounterPose(b)
   t.after(()=>b.dispose())
   step();pose()
   keys.forward=forward;keys.right=right
   let prior=p.yaw
   for(let i=0;i<=windup;i++){
     step(i===0?key:undefined)
     keys.forward=keys.right=0
     const yaw=pose(),q=g.playerPose
     assert.equal(q.action,move)
     assert.equal(g.hud.targetId,n.id)
     assert.equal(g.hud.targetHp,i===windup?hp:60)
     assert.equal(g.impactFrame,i===windup)
     assert.equal(g.holds(closer.id),false)
     assert.equal(keys.yaw,view)
     assert.ok(Math.abs(wrap(yaw-prior))<=pi/windup+1e-6,'instant snap at tick '+i)
     prior=yaw
     b.root.position.set(n.x,n.y,n.z);b.root.rotation.y=g.turns.other(n)??n.yaw
     b.pose({time:(i+1)*dt,speed:0,action:'idle'});react.apply(dt,g.npcPose(n.id))
     b.root.updateMatrixWorld(true)
     if(i!==windup)continue
     assert.ok(Math.abs(wrap(yaw-view-angle))<.001)
     const probe=strikeProbe(f.rig,b,q,g.npcPose(n.id))
     const hit=move==='kick'?probe.kick:probe.surface
     t.diagnostic(JSON.stringify({move,label,yaw,tick:i,gap:hit?.gap,vertices:hit?.vertices}))
     assert.ok(hit?.vertices>=180&&Number.isFinite(hit.gap)&&hit.gap<.045,'rendered fist or shoe missed')
   }
   // The neutral walker must not turn back to the lens on recovery.
   for(let i=windup+1;i<45;i++){step();assert.ok(Math.abs(wrap(pose()-view-angle))<.001)}
 })
 test(move+' misses behind instead of snapping to a visible person in front after stick release',t=>{
   const {g,keys,step,pose,at}=street(t)
   at(3,0);step();keys.forward=-1;step(key)
   keys.forward=0;keys.yaw=1.1
   for(let i=1;i<=windup+4;i++)step()
   assert.equal(g.hud.impact,undefined)
   assert.ok(Math.abs(wrap(pose()-pi))<1e-6)
   assert.equal(keys.yaw,1.1)
 })
 test(move+' does not let a closer off-axis resident steal the stick target',t=>{
   const {keys,g,at,step}=street(t)
   at(3,pi-.82,.74);at(2,pi+.07);step();keys.forward=-1;step(key)
   for(let i=1;i<=windup;i++)step()
   assert.equal(g.hud.impact?.id,2)
 })
 test(move+' in a half tick keeps the direction, even if released before the next simulation tick',t=>{
   const {at,step,keys,g}=street(t)
   at(1,0,.88);at(2,pi);step()
   keys.forward=-1;step(key,dt/2);keys.forward=0;step(undefined,dt/2)
   for(let i=1;i<=windup;i++)step()
   assert.equal(g.hud.impact?.id,2)
 })
 test(move+' leaves neutral assistance intact through small thumb tremor',t=>{
   const {at,keys,step,g}=street(t)
   at(5,.9,1.13);at(6,pi,1.2);step();keys.forward=-.04;keys.right=.03;step(key)
   for(let i=1;i<=windup;i++)step()
   assert.equal(g.hud.impact?.id,5)
 })
}
for(const [key,atTick,hitTick] of [['KeyF',10,40],['KeyF',23,40],['KeyG',23,47]]){
 test(key+' changes opponent during a combo at tick '+atTick+' on a deliberate reverse-stick tap',t=>{
   const {g,step,keys,at}=street(t)
   at(5,0);at(7,pi);step()
   const hits=[]
   for(let i=0;i<=hitTick;i++){
     keys.forward=i===atTick?-1:0
     step(i===0?'KeyF':i===atTick?key:undefined)
     if(g.impactFrame)hits.push([i,g.hud.impact?.id,g.hud.impact?.chain])
   }
   assert.deepEqual(hits,[[10,5,1],[hitTick,7,1]])
 })
}
for(const invalid of ['departed','same ID recycled','wall','out of reach','crossing']){
 test('a buffered reverse punch loses its actual target after '+invalid,t=>{
   const {step,at,people,keys,world,g}=street(t)
   at(5,0);const target=at(7,pi);step()
   const hits=[]
   for(let i=0;i<=44;i++){
     keys.forward=i===16?-1:0
     if(i===22){
       if(invalid==='departed'||invalid==='same ID recycled')people.pop()
       if(invalid==='wall')world.replace([{x:0,z:-.5,width:1.7,depth:.09,height:2,yaw:0}])
       if(invalid==='out of reach')target.z=-1.9
       if(invalid==='crossing')target.activity='cross'
       at(invalid==='same ID recycled'?7:9,pi,.87)
     }
     step(i===0||i===16?'KeyF':undefined)
     if(g.impactFrame)hits.push(g.hud.impact?.id)
   }
   assert.deepEqual(hits,[5])
 })
}

function touch(t){
 const prior=new Map(),w=new EventTarget(),d=new EventTarget()
 function bind(key,value){
   prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key))
   Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
 }
 const control=key=>Object.assign(new EventTarget(),{style:{},dataset:{key},classList:{add(){},remove(){}},
   setPointerCapture(){},hasPointerCapture:()=>false,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})})
 const buttons=[control('KeyF'),control('KeyG')],els={pad:control(),world:control(),stick:control()}
 Object.assign(d,{getElementById:k=>els[k],querySelectorAll:sel=>sel==='[data-key]'?buttons:[],querySelector:()=>null})
 bind('window',w);bind('document',d);bind('innerWidth',594);bind('innerHeight',368)
 const keys=new Controls()
 t.after(()=>{keys.dispose();for(const [k,v] of prior)if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]})
 function fire(node,kind,pointerId,clientY,clientX=50){
   node.dispatchEvent(Object.assign(new Event('pointer'+kind),{pointerId,clientX,clientY}))
 }
 return {keys,pad:(kind,x,y)=>fire(els.pad,kind,2,y,x),down:()=>fire(els.pad,'down',2,91),tap:i=>{fire(buttons[i],'down',5,0);fire(w,'up',5)},
   release:()=>fire(w,'up',2),turn:()=>fire(els.pad,'move',2,9)}
}
for(const action of [0,1])for(const gesture of ['lift','reverse','reset']){
 test('two fingers, '+(action?'kick':'punch')+', thumb '+gesture+' before the RAF',t=>{
   const input=touch(t),{at,step,g}=street(t,-.53,input.keys)
   at(3,0,.89);at(7,pi);step()
   input.down();assert.equal(input.keys.forward,-1);input.tap(action)
   if(gesture==='reset')input.keys.reset()
   else if(gesture==='lift')input.release()
   else input.turn()
   for(let k=0;k<20;k++)step()
   assert.equal(g.hud.impact?.id,gesture==='reset'?undefined:7)
 })
}

for(const key of ['KeyF','KeyG']){
 test('leaving a side conversation with '+key+' behind starts from the displayed pose',t=>{
   const {at,keys,step,g,pose}=street(t)
   at(8,.94,.9);at(3,pi,1.16);step();pose();step('KeyE')
   assert.equal(g.playerPose.action,'talk')
   let old=pose()
   assert.ok(Math.abs(old-.94)<1e-5)
   keys.forward=-1
   for(let tick=0;tick<=17;tick++){
     step(tick===0?key:undefined);keys.forward=0
     const yaw=pose()
     assert.equal(g.hud.targetId,3)
     assert.ok(Math.abs(wrap(yaw-old))<.315,'discontinuous turn when conversation ends at '+tick)
     old=yaw
   }
   assert.equal(g.hud.impact?.id,3)
   assert.equal(keys.yaw,0)
 })
 test('the pending '+key+' behind cannot hit after a solid wall closes, or through its recycled slot',t=>{
   for(const reason of ['door','recycled']){
     const {people,at,g,keys,step,world}=street(t)
     at(1,0);at(6,pi);step();keys.forward=-1;step(key)
     assert.equal(g.hud.targetId,6)
     if(reason==='door')world.replace([{x:0,z:-.5,width:1.7,depth:.09,height:2,yaw:0}])
     else people[1]={...people[1]}
     for(let i=0;i<24;i++){step();assert.equal(g.hud.impact,undefined)}
   }
 })
}
test('a reverse attack can leave a live counter window instead of countering the person in front',t=>{
 const {keys,at,g,step}=street(t)
 at(1,0,1.04);at(2,pi);step();step('KeyF')
 keys.down=key=>key==='KeyQ'
 for(let k=0;k<95&&!g.hud.canCounter;k++)step()
 assert.ok(g.hud.canCounter)
 keys.down=()=>false;keys.forward=-1
 step('KeyF')
 assert.equal(g.playerPose.action,'strike')
 assert.equal(g.hud.targetId,2)
 for(let i=0;i<10;i++)step()
 assert.equal(g.hud.impact?.id,2)
 assert.equal(g.hud.impact?.damage,14)
 assert.equal(g.hud.hp,100)
})
test('rear kick orientation survives a 120 Hz short key press followed by a front punch before the fixed step',t=>{
 const {keys,at,g,step}=street(t)
 at(1,0);at(2,pi);step()
 keys.forward=-1;step('KeyG',dt/2)
 keys.forward=1;step('KeyF',dt/2)
 assert.equal(g.playerPose.action,'kick')
 assert.equal(g.hud.targetId,2)
 for(let i=0;i<17;i++)step()
 assert.equal(g.hud.impact?.id,2)
})

// Roma, second opponent. The first punch lands while the passer crosses
// the screen. By the time the player releases the button, the same person
// is beside the player, telegraphing a return punch, 1.22 m away.
function fightToSide(t){
 const ctx=street(t,pi/2),{at,step,p,g,keys}=ctx
 const other=at(713,0)
 Object.assign(other,{x:.204,z:-1.219,speed:1.56})
 const held=new Set()
 keys.down=code=>held.has(code)
 step()
 step('KeyF')
 for(let i=0;i<10;i++){other.x-=.026;step()}
 other.speed=0
 assert.equal(g.hud.impact?.id,other.id)
 assert.equal(g.hud.targetHp,46)
 for(let i=11;i<=34;i++)step()
 assert.equal(g.npcPose(other.id)?.stage,'windup')
 assert.ok(!g.playerPose)
 assert.equal(p.speed,0)
 return {...ctx,other,held}
}
test('resting after a crossing jab faces the current threat for a late guard and immediate counter',t=>{
 const {keys,g,step,held,other,pose}=fightToSide(t)
 const target=Math.atan2(other.x,other.z)
 const drawn=pose()
 assert.ok(Math.abs(wrap(drawn-target))<.12,'should not turn away from the active opponent '+drawn)
 held.add('KeyQ')
 // First contact at 10, 17 ticks of stun, then all 22 ticks of the reply windup.
 for(let i=35;i<49;i++){
  step()
  assert.equal(g.npcPose(other.id)?.stage,'windup')
  assert.equal(g.hud.canCounter,false,'no counter before actual contact at '+i)
 }
 step()
 assert.equal(g.npcPose(other.id)?.stage,'active')
 assert.equal(g.hud.hp,100)
 assert.ok(g.hud.canCounter)
 held.clear();step('KeyF')
 for(let i=0;i<6;i++)step()
 assert.equal(g.hud.impact?.kind,'counter')
 assert.equal(g.hud.targetHp,16)
 assert.equal(keys.yaw,pi/2)
})
for(const change of ['camera','wall','stick','replacement','walk'])test('retained side threat releases on '+change,t=>{
 const {keys,g,step,held,world,other,people}=fightToSide(t)
 if(change==='camera')keys.yaw=0
 if(change==='wall')world.replace([{x:0,z:-.65,width:2,depth:.12,y:0,height:3,yaw:0}])
 if(change==='stick')keys.forward=1
 if(change==='walk'){keys.forward=.67;step();keys.forward=0}
 if(change==='replacement')people[0]={...other}
 if(change==='stick')step('KeyG')
 else{held.add('KeyQ');step()}
 const pose=g.playerPose
 assert.ok(pose&&Math.abs(wrap(pose.yaw-keys.yaw))<.1)
 for(let i=0;i<20;i++)step()
 assert.notEqual(g.hud.impact?.kind,'kick')
 assert.ok(!g.hud.canCounter)
})

for(const k of [12,19,23,29])test('a neutral follow-up from behind at '+k+' ticks keeps the landed opponent, not camera forward',t=>{
 const {at,keys,step,g}=street(t)
 at(7,pi,1.17)
 at(6,0,1.12)
 step()
 const hits=[]
 for(let i=0;i<=70;i++){
   keys.forward=i===0?-1:0
   step([0,k,k+30].includes(i)?'KeyF':undefined)
   if(g.impactFrame)hits.push([i,g.hud.impact?.id,g.hud.impact?.chain])
 }
 assert.deepEqual(hits,[[10,7,1],[40,7,2],[70,7,3]])
})

for(const [index,name,hit] of [[0,'punch',10],[1,'kick',17]]){
  for(const delay of [0,33,92]){
    test(name+' retains a released approach for '+delay+'ms when the resident is still on that line',t=>{
      let stamp=300
      t.mock.method(performance,'now',()=>stamp)
      const input=touch(t),{at,step,g}=street(t,-.53,input.keys)
      at(3,0,.89);at(7,pi,index?1.34:1.17);step()
      input.down();step();input.release()
      stamp+=delay
      input.tap(index);step()
      for(let j=0;j<hit;j++)step()
      assert.equal(g.hud.impact?.id,7)
    })
  }
  for(const why of ['wait','blur','look','new stick','absent','cross','wall','out of reach','cancel']){
    test(name+' drops the released approach on '+why,t=>{
      let stamp=300
      t.mock.method(performance,'now',()=>stamp)
      const input=touch(t),{at,step,g,people,world}=street(t,0,input.keys)
      at(3,0,1.15)
      const n=at(7,pi,1.21)
      step();input.down();step()
      if(why==='cancel')window.dispatchEvent(Object.assign(new Event('pointercancel'),{pointerId:2}))
      else input.release()
      stamp+=why==='wait'?221:30
      if(why==='blur')window.dispatchEvent(new Event('blur'))
      if(why==='look')input.keys.yaw+=.21
      if(why==='new stick'){input.down();input.turn()}
      if(why==='absent')people.pop()
      if(why==='cross')n.activity='cross'
      if(why==='wall')world.replace([{x:0,z:-.58,width:2,depth:.09,height:3,yaw:0}])
      if(why==='out of reach')n.z=-3.5
      input.tap(index);step()
      for(let j=0;j<hit;j++)step()
      assert.equal(g.hud.impact?.id,3)
    })
  }
}

// Rua de Roma, reverse-stick challenge. At strike onset the pedestrian
// is moving at 1.56 m/s, the walker is still coasting the other way at
// about 1.26 m/s. Do not change either the .17 s impact or 1.38 m reach.
for(const view of [0,Math.PI/2,-1.73]){
 test('plant the rear foot before a reverse jab without drifting out of reach '+view,t=>{
   const {p,keys,g,at,step}=street(t,view)
   keys.forward=1
   for(let tick=0;tick<3;tick++)step()
   assert.ok(p.speed>1.25&&p.speed<1.35)
   const x=p.x,z=p.z,n=at(8,pi)
   keys.forward=-1
   for(let i=0;i<=10;i++){
     const d=1.090+.026*(i+1)
     n.x=x-Math.sin(view)*d;n.z=z-Math.cos(view)*d
     step(i===0?'KeyF':undefined)
     keys.forward=0
     assert.ok(Math.hypot(p.x-x,p.z-z)<.002,'slid away on frame '+i)
     assert.equal(g.impactFrame,i===10)
   }
   assert.equal(g.hud.targetId,n.id)
   assert.equal(g.hud.targetHp,46)
 })
}
test('a running target outside reach is not dragged closer or hit after the pivot',t=>{
 const {p,keys,g,at,step}=street(t)
 keys.forward=1
 for(let tick=0;tick<3;tick++)step()
 const n=at(8,pi),z=p.z
 keys.forward=-1
 for(let i=0;i<=16;i++){
   n.z=z-(1.104+.026*(i+1))
   step(i===0?'KeyF':undefined)
   keys.forward=0
   assert.equal(g.impactFrame,false)
   assert.equal(g.npcPose(n.id)?.action,undefined)
 }
})
test('an aligned attack preserves existing deceleration instead of locking both axes',t=>{
 const {p,keys,step}=street(t)
 keys.forward=1
 for(let tick=0;tick<3;tick++)step()
 const z=p.z
 step('KeyF')
 assert.ok(p.z-z>.013&&p.z-z<.016)
})

test('rear combo carries the same directed opponent through a neutral kick and punch',t=>{
 const {keys,at,step,g}=street(t)
 at(5,0,1.12);at(7,pi,1.17);step()
 const hits=[]
 for(let i=0;i<=83;i++){
   keys.forward=i===0?-1:0
   step(i===0||i===61?'KeyF':i===22?'KeyG':undefined)
   if(g.impactFrame)hits.push([i,g.hud.impact?.id,g.hud.targetHp])
 }
 assert.deepEqual(hits,[[10,7,46],[47,7,24],[83,7,10]])
})

// A thumb can release just ahead of the other finger, including during
// recovery. Track damage on its actual tick, not a lingering HUD marker.
for(const first of [0,1])for(const next of [0,1]){
 const delay=first?31:22,firstHit=first?17:10,nextHit=(first?43:30)+(next?17:10)
 for(const gesture of ['same tick','released','neutral','expired','cancelled']){
  test('rear combo '+(first?'kick':'punch')+' to '+(next?'kick':'punch')+' with '+gesture+' stick',t=>{
   let stamp=300
   t.mock.method(performance,'now',()=>stamp)
   const input=touch(t),{at,step,g,pose}=street(t,0,input.keys)
   const behind=gesture==='neutral'
   at(5,0,1.12);at(7,pi,1.17);step()
   const hits=[]
   for(let i=0;i<=nextHit;i++){
    stamp+=1000/60
    if(!i){
      if(behind)input.down()
      input.tap(first)
      if(behind)input.release()
    }
    if(i===delay-2&&gesture==='released'){input.down();input.release()}
    if(i===delay){
      if(!behind&&gesture!=='released'){
        input.down()
        if(gesture==='cancelled')window.dispatchEvent(Object.assign(new Event('pointercancel'),{pointerId:2}))
        else input.release()
        if(gesture==='expired')stamp+=160
      }
      input.tap(next)
    }
    step()
    const hit=g.hud.impact
    if(g.impactFrame&&hit?.frames===38)hits.push([i,hit.id,g.hud.targetHp,Math.round(Math.cos(pose()))])
   }
   const start=behind?7:5,end=behind||gesture==='released'||gesture==='same tick'?7:5
   const hp=60-(first?22:14)
   assert.deepEqual(hits,[[firstHit,start,hp,behind?-1:1],
    [nextHit,end,(end===start?hp:60)-(next?22:14),end===7?-1:1]])
  })
 }
}

for(const invalid of ['replaced','wall','range','camera']){
 test('rear combo cannot transfer a neutral kick after '+invalid,t=>{
   const {keys,at,step,g,people,world}=street(t)
   at(5,0,1.12);const n=at(7,pi,1.17);step()
   const hits=[]
   for(let i=0;i<=47;i++){
     keys.forward=i===0?-1:0
     if(i===25){
       if(invalid==='replaced')people[1]={...n}
       if(invalid==='wall')world.replace([{x:0,z:-.58,width:2,depth:.09,height:3,yaw:0}])
       if(invalid==='range')n.z=-2.2
       if(invalid==='camera')keys.yaw=.44
     }
     step(i===0?'KeyF':i===22?'KeyG':undefined)
     if(g.impactFrame)hits.push([i,g.hud.impact?.id])
   }
   assert.deepEqual(hits,[[10,7]])
 })
}

// After the first hit the shoulder camera can orbit past the player's
// original aim. The next deliberate thumb press starts on that screen.
for(const action of [0,1])for(const turn of [2.81,-2.81]){
 test('screen-relative '+(action?'kick':'punch')+' after camera assist '+turn,t=>{
   const input=touch(t),{keys,at,step,g,pose}=street(t,2.9,input.keys)
   at(1,pi,.88);at(2,pi+turn,action?1.43:1.1);step();pose()
   keys.visibleYaw=wrap(keys.yaw+turn)
   input.down();input.tap(action);input.release()
   keys.visibleYaw=keys.yaw
   for(let i=0;i<20;i++){step();pose()}
   assert.equal(g.hud.impact?.id,2)
   assert.equal(g.hud.impact?.damage,action?22:14)
   assert.equal(keys.yaw,2.9)
 })
}
test('a held stick keeps its world direction as the assist swings; an intentional re-grip uses the rendered view',t=>{
 const input=touch(t),{keys}=input
 keys.yaw=.3;keys.visibleYaw=.3
 input.down()
 keys.visibleYaw=-2.5
 input.tap(0)
 assert.ok(Math.abs(wrap(keys.attackYaw-.3-pi))<1e-6)
 assert.equal(keys.take('KeyF'),true)
 input.release();input.down();input.tap(1)
 assert.ok(Math.abs(wrap(keys.attackYaw+2.5-pi))<1e-6)
 keys.reset()
 assert.equal(keys.attackYaw,undefined)
 assert.equal(keys.visibleYaw,undefined)
})

for(const action of [0,1])test('fast reversal across a missing centre sample uses the new visible bearing '+action,t=>{
 const input=touch(t),{keys,at,step,g}=street(t,0,input.keys)
 const turn=2.8
 at(1,0,.92);at(2,turn,action?1.42:1.1);step()
 keys.visibleYaw=0
 input.down()
 keys.visibleYaw=turn
 // One pointermove from full back to full forward. No lift or neutral event.
 input.turn();input.tap(action)
 assert.ok(Math.abs(wrap(keys.attackYaw-turn))<1e-5)
 input.release()
 for(let tick=0;tick<20;tick++)step()
 assert.equal(g.hud.impact?.id,2)
})

for(const [label,from,to,rebase] of [
 ['right-angle through centre',[54,50],[50,46],true],
 ['acute chord through centre',[53.2,50],[50.6,46.8],true],
 ['right-angle outside centre',[56,50],[50,44],false],
 ['nearby movement on the same ray',[54,50],[55,50],false],
 ['stationary thumb',[54,50],[54,50],false]
])test('coalesced swipe '+label,t=>{
 const {keys,pad,tap}=touch(t)
 keys.visibleYaw=keys.yaw=.5
 pad('down',...from)
 keys.visibleYaw=2.95
 pad('move',...to)
 tap(0)
 const aim=(rebase?2.95:.5)+Math.atan2(-keys.right,keys.forward)
 assert.ok(Math.abs(wrap(keys.attackYaw-aim))<1e-6)
})
