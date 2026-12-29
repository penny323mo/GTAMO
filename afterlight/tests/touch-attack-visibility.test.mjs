import test from 'node:test'
import assert from 'node:assert/strict'
import {streetHUD} from '../src/ui/street-play.ts'

function scene(t){
 const keys=['attack','kick','guard','evade','use','jump','run','pull','hail']
 const create=()=>({dataset:{},classList:{toggle(){}},setAttribute(){}})
 const buttons=Object.fromEntries(keys.map(k=>[k,create()]))
 const nodes={play:create(),keyboard:{},touch:{querySelector:key=>buttons[key.slice(1)]},condition:{},context:{},gear:{},speed:{},bodywork:{},driving:{}}
 for(const [key,value] of Object.entries({document:{getElementById:key=>nodes[key]},matchMedia:()=>({matches:true})})){
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>{if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]})
 }
 return (props={},vehicle)=>{
  streetHUD({hp:100,maxHp:100,action:'none',fight:false,...props},vehicle)
  for(const k of keys.slice(0,4))assert.equal(buttons[k].hidden,!!(vehicle||props.doorMotion||props.takeover||props.held||props.pose==='throw'),k+' '+JSON.stringify(props))
 }
}
test('a missed strike cannot turn the next touch into a camera orbit',t=>{
 const update=scene(t)
 update({fight:true,pose:'strike'});update({});update({canPull:true});update({fight:true});update({})
})
test('combat contacts return after an exclusive interaction without waiting for a new nearby person',t=>{
 const update=scene(t)
 update({held:'can'});update({pose:'throw'});update({})
 update({takeover:{phase:'approach'}});update({})
 update({doorMotion:'boarding'});update({}, {damage:0,speed:0})
 update({doorMotion:'exiting'});update({})
})
