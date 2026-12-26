import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Controls} from '../src/ui/input.ts'
import {duo} from '../tools/hero/duo-sizes.mjs'

test('an active thumb keeps its origin through all five Safari toolbar changes',()=>{
 const initial=new Map()
 function bind(name,value){
   if(!initial.has(name))initial.set(name,Object.getOwnPropertyDescriptor(globalThis,name))
   Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})
 }
 const screen=new EventTarget(),doc=new EventTarget()
 const stick={style:{}}
 const pad=Object.assign(new EventTarget(),{
   setPointerCapture(){},getBoundingClientRect(){
     const side=innerWidth>=640?128:113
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
 try{
   for(let i=0;i<duo.length;i+=2)for(const direction of [1,0]){
     change(duo[i+direction])
     const ctl=new Controls(),r=pad.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2-43
     try{
       move('pointerdown',x,y)
       const forward=ctl.forward
       change(duo[i+1-direction]);move('pointermove',x,y)
       assert.equal(ctl.forward,forward,duo[i].id+' stationary thumb')
       move('pointermove',x+14,y)
       assert.ok(ctl.forward>.9&&ctl.right>.22&&ctl.right<.36)
       screen.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:4}))
       assert.equal(ctl.forward,0)
       const next=pad.getBoundingClientRect()
       move('pointerdown',next.left+next.width/2,next.top+next.height/2)
       assert.equal(ctl.forward,0);assert.equal(ctl.right,0)
     }finally{ctl.dispose()}
   }
 }finally{
   for(const [name,desc] of initial)if(desc)Object.defineProperty(globalThis,name,desc);else delete globalThis[name]
 }
})
