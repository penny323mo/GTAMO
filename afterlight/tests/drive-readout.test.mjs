import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as hud from '../src/ui/street-play.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {Motor} from '../src/sim/motor.ts'

function panel(t,full=false){
 const writes=[]
 const field=(id,value)=>({
   get textContent(){return value},
   set textContent(v){writes.push([id,v]);value=v}
 })
 const gear=field('gear','D'),speed=field('speed','1')
 const nodes={gear,speed}
 if(full){
   const button={dataset:{},classList:{toggle(){}},setAttribute(){}}
   gear.hidden=true
   Object.assign(nodes,{play:{dataset:{controls:'walk'},classList:{toggle(){}}},keyboard:{},
     driving:{hidden:true},touch:{querySelector:()=>button},
     condition:{},bodywork:{},context:{}})
 }
 for(const [name,value] of Object.entries({
   document:{getElementById:id=>nodes[id]},matchMedia:()=>({matches:true})
 })){
   const previous=Object.getOwnPropertyDescriptor(globalThis,name)
   Object.defineProperty(globalThis,name,{configurable:true,value})
   t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name]})
 }
 return {nodes,writes,read:()=>[gear.textContent,speed.textContent]}
}

test('the regular street HUD must not replace unchanged driving text',t=>{
 const {nodes,writes,read}=panel(t,true)
 const state={hp:100,maxHp:100},drive={speed:.25,damage:0}
 hud.streetHUD(state,drive)
 assert.equal(nodes.gear.hidden,false);assert.equal(nodes.driving.hidden,false)
 assert.deepEqual(writes,[])
 drive.speed=0
 hud.streetHUD(state,drive)
 assert.deepEqual(read(),['N','0'])
 hud.streetHUD(state,drive)
 assert.equal(writes.length,2)
 hud.streetHUD(state)
 assert.equal(nodes.driving.hidden,true)
})

test('a stopped frame replaces D 1 immediately, preserving the deadband and independent rounding',t=>{
 const {writes,read}=panel(t)
 for(const [speed,gear,kmh] of [[0,'N','0'],[-0,'N','0'],[-.015,'N','0'],[.015,'N','0'],
   [-.0151,'R','0'],[-.14,'R','1'],[-.15,'R','1'],[.15,'D','1'],[.0151,'D','0']]){
   const before=read(),count=writes.length
   hud.driveReadout(speed)
   assert.deepEqual(read(),[gear,kmh])
   assert.equal(writes.length-count,Number(before[0]!==gear)+Number(before[1]!==kmh))
 }
})

test('a bus shows neutral on the first stopped tick of both direction changes',t=>{
 const {read}=panel(t)
 const bus=new Motor({move:(_,step)=>({...step,normalLoss:0})},'bus',0,0,0)
 bus.seated=true
 const pedals=new Pedals(),dt=1/60
 const shifts=[]
 for(const held of ['ShiftLeft','Reverse','ShiftLeft']){
   const pad={right:0,forward:0,down:(...keys)=>keys.includes(held)}
   for(let tick=0;tick<90;tick++){
     bus.step(pedals.command(pad,bus.speed,dt),dt)
     hud.driveReadout(bus.speed)
     const [gear,kmh]=read()
     assert.equal(kmh,String(Math.round(Math.abs(bus.speed)*3.6)))
     if(bus.speed===0)assert.equal(gear,'N')
     if(gear!==shifts.at(-1))shifts.push(gear)
   }
 }
 assert.deepEqual(shifts,['D','N','R','N','D'])
})
