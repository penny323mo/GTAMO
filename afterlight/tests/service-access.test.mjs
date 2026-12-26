import {test} from 'node:test'
import assert from 'node:assert/strict'
import {updateService} from '../src/ui/service.ts'

test('a held quote only changes its accessible label on actual changes',t=>{
 const nodes=new Map(),labels=[]
 t.after(()=>{delete globalThis.document})
 globalThis.document={getElementById(id){
   if(!nodes.has(id))nodes.set(id,{
     style:{},classList:{toggle(){}},toggleAttribute(){},
     getAttribute(key){return this[key]},
     setAttribute(key,value){this[key]=value;if(key==='aria-label')labels.push(value)}
   })
   return nodes.get(id)
 }}
 const state={ready:true,canTow:false,inBay:true,price:42,status:'ready',stop:'roma',save:'loaded',cash:300}
 const motor={x:78.9,z:-6.85,damage:.25}
 for(const confirming of [false,true,false])for(let i=0;i<40;i++)updateService({...state,confirming},motor,0,true)
 assert.equal(labels.length,3)
 assert.deepEqual(labels,['查看維修 · MOP 42','確認維修 · MOP 42','查看維修 · MOP 42'])
})
