import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Controls} from '../src/ui/input.ts'
import {Motor} from '../src/sim/motor.ts'

import {duo} from '../tools/hero/duo-sizes.mjs'

function surface(t,sideFor=()=>innerWidth>=640?128:113){
 const initial=new Map()
 function bind(name,value){
   if(!initial.has(name))initial.set(name,Object.getOwnPropertyDescriptor(globalThis,name))
   Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})
 }
 const screen=new EventTarget(),doc=new EventTarget()
 const stick={style:{}}
 const pad=Object.assign(new EventTarget(),{
   setPointerCapture(){},getBoundingClientRect(){
     const side=sideFor()
     return {width:side,height:side,left:20,top:innerHeight-side-24}
   },
 })
 const canvas=new EventTarget()
 Object.assign(doc,{getElementById:k=>({world:canvas,pad,stick})[k],querySelectorAll:()=>[]})
 bind('window',screen);bind('document',doc)
 const change=({width,height})=>{
   bind('innerWidth',width);bind('innerHeight',height)
   screen.dispatchEvent(new Event('resize'))
 }
 const move=(type,x,y)=>pad.dispatchEvent(Object.assign(new Event(type),{clientX:x,clientY:y,pointerId:4}))

 t.after(()=>{
   for(const [name,desc] of initial)if(desc)Object.defineProperty(globalThis,name,desc);else delete globalThis[name]
 })
 change({width:594,height:368})
 const input=new Controls()
 t.after(()=>input.dispose())
 return {input,change,move,stop:()=>screen.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:4}))}
}

test('one integer CSS pixel to either side of a quantized neutral point has equal authority',t=>{
 const {input,move,stop}=surface(t)
 for(const cx of [76,77])for(const cy of [287,288]){
   move('pointerdown',cx,cy)
   const scale=113*.345
   for(const sign of [-1,1]){
     move('pointermove',cx+sign,cy)
     assert.equal(input.forward,0)
     assert.ok(Math.abs(input.right*scale-sign)<1e-12,'asymmetric steering at '+[cx,cy,sign])
     move('pointermove',cx,cy-sign)
     assert.equal(input.right,0)
     assert.ok(Math.abs(input.forward*scale-sign)<1e-12,'asymmetric throttle at '+[cx,cy,sign])
   }
   move('pointermove',cx,cy)
   assert.equal(input.forward,0)
   assert.equal(input.right,0)
   stop()
 }
})

test('horizontal steering at the quantized WebKit centre coasts instead of feeding the engine',t=>{
 const {input,move}=surface(t)
 move('pointerdown',76,287)
 move('pointermove',84,287)
 const car=new Motor({move:(_,step)=>({...step,normalLoss:0})},'car',0,0,0)
 car.seated=true;car.speed=13.8
 for(let i=0;i<60;i++)car.step({forward:input.forward,right:input.right},1/60)
 assert.ok(car.speed<12,'one second of steering without throttle produced '+car.speed+' m/s')
 assert.equal(input.forward,0)
 assert.ok(input.right>.16&&input.right<.22)
})

test('subpixel error cannot steer or accelerate, full throw and one-pixel adjustments survive',t=>{
 const {input,move,stop,change}=surface(t)
 for(const width of [594,768]){
   change({width,height:368})
   const radius=(width>=640?128:113)/2,cx=20+radius,cy=368-radius-24
   for(const delta of [-.98,-.5,0,.5,.98]){
     move('pointerdown',cx+delta,cy+delta)
     assert.equal(input.forward,0)
     assert.equal(input.right,0)
     move('pointermove',cx+delta,cy-60)
     assert.equal(input.forward,1)
     assert.equal(input.right,0)
     move('pointermove',cx-60,cy+delta)
     assert.equal(input.forward,0)
     assert.equal(input.right,-1)
     move('pointermove',cx+1,cy-1)
     assert.ok(input.forward>0&&input.right>0)
     stop()
     assert.equal(input.forward,0)
     assert.equal(input.right,0)
   }
 }
})

test('every Duo viewport keeps the real CSS pad neutral through resize and release',t=>{
 const sideFor=()=>innerWidth>=640&&innerHeight>=550?128:113
 const {input,move,stop,change}=surface(t,sideFor)
 assert.equal(duo.length,10)
 for(const size of duo){
   change(size)
   const side=sideFor(),scale=side*.345
   for(const round of [Math.floor,Math.ceil]){
     const x=round(20+side/2),y=round(size.height-side/2-24)
     move('pointerdown',x,y)
     assert.equal(input.right,0,size.id)
     assert.equal(input.forward,0,size.id)
     for(const sign of [1,-1]){
       move('pointermove',x+sign,y)
       assert.ok(Math.abs(input.right*scale-sign)<1e-12,size.id)
       assert.equal(input.forward,0)
       move('pointermove',x,y-sign)
       assert.ok(Math.abs(input.forward*scale-sign)<1e-12,size.id)
       assert.equal(input.right,0)
     }
     stop()
     assert.equal(input.right,0,size.id)
     assert.equal(input.forward,0,size.id)
   }
 }
})
