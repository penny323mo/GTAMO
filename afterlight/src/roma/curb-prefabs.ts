import {variant} from './curb-access.ts'
import {buildForm,type Form} from './curb-forms.ts'
import type {ParkedPlacement} from './parked.ts'

const key=({kind,style}:Form)=>kind+'.'+style

/** At most three kinds × two styles for this fleet. Warm them in a single
 * short-lived worker. A missing or late worker never gates a boarding input. */
export function driveForms(placements:readonly ParkedPlacement[]){
 const ready=new Map<string,ReturnType<typeof buildForm>>()
 const pending=new Map<string,Form>()
 for(const p of placements){
   const form={kind:p.kind,style:variant(p)}
   pending.set(key(form),form)
 }
 let worker:Worker|undefined
 function stop(){worker?.terminate();worker=undefined;pending.clear()}
 if(pending.size&&typeof Worker!=='undefined')try{
   worker=new Worker(new URL('./curb-worker.ts',import.meta.url),{type:'module'})
   worker.onmessage=({data})=>{
     const name=key(data.form)
     if(!pending.delete(name))return
     if(!ready.has(name))ready.set(name,data.parts)
     if(!pending.size)stop()
   }
   worker.onerror=event=>{event.preventDefault();stop()}
   worker.onmessageerror=stop
   for(const form of pending.values())worker.postMessage(form)
 }catch{stop()}
 return {
   get(form:Form){
     const name=key(form)
     let parts=ready.get(name)
     if(!parts){parts=buildForm(form);ready.set(name,parts)}
     return parts
   },
   dispose(){stop();ready.clear()},
 }
}
