import test from 'node:test'
import assert from 'node:assert/strict'
import {streetHUD} from '../src/ui/street-play.ts'

test('an occupied door cannot invite input until the driver is free',t=>{
 const nodes={},buttons={}
 const blank=()=>({dataset:{},classList:{toggle(key,value){this[key]=value}},setAttribute(){}})
 const get=key=>nodes[key]??=blank()
 get('touch').querySelector=q=>buttons[q]??=blank()
 for(const [name,value] of Object.entries({document:{getElementById:get},matchMedia:()=>({matches:true})})){
  const old=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{value,configurable:true})
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
 }
 for(const [prompt,action,doorMotion,drive] of [
   ['上車','board',undefined,false],['入座中','none','boarding',true],
   ['落車','exit',undefined,true],['落車中','none','exiting',false],
   ['上車','board',undefined,false],['','none',undefined,false]]){
  streetHUD({hp:100,maxHp:100,prompt,action,doorMotion},drive?{speed:0,damage:0}:undefined)
  const b=buttons['.use']
  assert.equal(b.dataset.label,prompt||'互動')
  assert.equal(!!b.disabled,!!doorMotion,prompt)
  assert.equal(b.classList.ready,!!prompt&&!doorMotion,prompt)
 }
})
