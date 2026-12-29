import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {residentTread} from './resident-tread.mjs'

// At the end of the Rua de Roma footway, the third kick interrupts a
// browsing pause. Both shoes are already on the ground when the route
// takes back the heading. Check the drawn soles through the entire turn.
function replay(hz,sign,delay=0,followUp=false){
 const id=1414925908,dt=1/60,life=new StreetLife(new Group(),[],[],{floorTake:true,response:'brace'})
 const n=new Resident({kind:'walk',id,x:38.89,z:-11.5,ux:1,uz:0,length:25.5,min:0,max:0,roma:true})
 const game=createEncounters({physics:{sight:()=>100}}),camera=new PerspectiveCamera(59,1.6,.05,100)
 const hero={x:39.69,y:n.y,z:n.z+1.23*sign,speed:0,yaw:Math.atan2(-.8,-1.23*sign)}
 life.traffic={people:[n],cars:[]};life.encounters=game
 camera.position.set(n.plan.x+1.2,2,n.z+5);camera.lookAt(n.plan.x,.95,n.z);camera.updateMatrixWorld(true)
 let tread,old,peak=0,slide=0,unsupported=0,walk,turn=0,step=0
 const hits=[],raised=[0,0]
 try{
  for(let tick=1;tick<=(followUp?1040:1160);tick++){
   const k=tick-delay
   // Close the extra kick distance before trying a punch.
   if(followUp&&k>=1007&&k<1019)hero.z-=.02*sign
   if(game.holds(id)){n.speed=0;n.action='idle'}
   else n.advance(dt,tick*dt,hero,[],[],[])
   game.step(dt,hero,[n],{yaw:hero.yaw,kick:k===660||k===746||k===832,punch:followUp&&k===1019})
   if(game.impactFrame&&game.hud.impact)hits.push([k,game.hud.targetHp])
   if(k>=849&&k<1019)assert.equal(game.npcPose(id)?.action,'down')
   if(k===1019)assert.ok(!game.holds(id)&&n.action==='idle'&&n.activity==='browse')
   if(k>=1019&&n.action==='walk')walk??=tick
   if(k<610||hz===30&&k%2)continue
   life.draw(camera,tick*dt,0)
   const actor=life.residentModel(id)
   if(k<1017)continue
   tread??=residentTread(actor)
   const shoes=tread(n.y)
   const axis=actor.joints['thigh.L'].getWorldPosition(new Vector3()).sub(actor.joints['thigh.R'].getWorldPosition(new Vector3()))
   const angle=Math.atan2(-axis.z,axis.x)
   if(hz===120){
    life.draw(camera,tick*dt,0)
    assert.ok(tread(n.y).every(f=>f.travel<1e-7))
   }
   if(k>1075)continue
   step=Math.max(step,...shoes.map(f=>f.travel))
   if(old!==undefined)turn=Math.max(turn,Math.abs(angle-old)*Math.min(hz,60))
   old=angle
   if(k<1019)continue
   if(shoes.every(f=>f.air))unsupported++
   peak=Math.max(peak,...shoes.map(f=>f.slip))
   slide+=Math.min(...shoes.map(f=>f.slip))
   for(const [i,f] of shoes.entries())if(f.air)raised[i]++
   if(k>=1074)assert.ok(Math.abs(angle-n.yaw)<.035)
  }
  assert.deepEqual(hits,[[677,38],[763,16],[849,0],...(followUp?[[1029,16]]:[])])
  assert.equal(walk,followUp?undefined:1154)
  return {hz,sign,peak,slide,unsupported,raised,turn,step}
 }finally{life.dispose()}
}
for(const hz of [30,60,120])test('a resident gets up and steps back towards the paused route at '+hz+' Hz',t=>{
 for(const sign of [1,-1]){
  const row=replay(hz,sign)
  t.diagnostic(JSON.stringify(row))
  assert.ok(row.slide<.005,'both soles slid together '+JSON.stringify(row))
  assert.ok(row.peak*Math.min(hz,60)<.9)
  assert.ok(row.raised.every(n=>n>1))
  assert.equal(row.unsupported,0)
  assert.ok(row.turn<6)
 }
})

test('a short remaining pause stays on the normal walking handoff',()=>{
 const row=replay(60,1,127)
 assert.ok(row.turn<11&&row.step<.13,JSON.stringify(row))
})

test('an immediate follow-up can still land while the resident turns',()=>{
 const row=replay(60,1,0,true)
 assert.ok(row.step<.13&&row.unsupported===0,JSON.stringify(row))
})
