import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {watchStartup} from '../src/ui/startup.ts'

function attempt(){
 const page=new EventTarget(),errors=[],pending=Promise.withResolvers(),timers=new Map()
 let next=1
 page.setTimeout=(job,delay)=>{
   assert.ok(delay>0&&delay<=2000,'leave window must expire')
   timers.set(next,job);return next++
 }
 page.clearTimeout=id=>timers.delete(id)
 function event(type,persisted=false){
   const e=Object.assign(new Event(type,{cancelable:true}),{persisted})
   assert.equal(page.dispatchEvent(e),true,'navigation must never be prevented')
 }
 function expire(){
   const jobs=Array.from(timers.values())
   timers.clear()
   for(const job of jobs)job()
 }
 function complete(){
   assert.equal(timers.size,0)
   for(const event of ['beforeunload','pagehide','pageshow'])assert.equal(getEventListeners(page,event).length,0,event)
 }
 watchStartup(pending.promise,e=>errors.push(e),page)
 return {errors,pending,event,expire,complete}
}
const tick=()=>Promise.resolve()

test('navigation may cancel both model responses before the old document receives pagehide',async()=>{
 const {errors,pending,event,expire,complete}=attempt()
 event('beforeunload')
 pending.reject(new TypeError('Load failed'))
 await tick()
 assert.deepEqual(errors,[])
 event('pagehide')
 expire()
 assert.deepEqual(errors,[])
 complete()
})
test('a connection loss in the visible document still reports the original error immediately',async()=>{
 for(const e of [new TypeError('Load failed'),new TypeError('Failed to fetch'),new DOMException('cancelled','AbortError'),Error('bad glTF')]){
   const {errors,pending,complete}=attempt()
   pending.reject(e);await tick()
   assert.deepEqual(errors,[e]);complete()
 }
})
test('a GLB parse or game logic error is never treated as a cancelled request',async()=>{
 for(const e of [Error('bad glTF'),new TypeError('missing mesh'),Error('Load failed')]){
   const {pending,event,errors,complete}=attempt()
   event('beforeunload')
   pending.reject(e);await tick()
   assert.deepEqual(errors,[e]);complete()
 }
})
test('if the page stays live, a cancelled navigation surfaces the deferred failure exactly once',async()=>{
 const {errors,pending,event,expire,complete}=attempt(),e=new TypeError('Load failed')
 event('beforeunload');event('beforeunload')
 pending.reject(e);await tick()
 assert.deepEqual(errors,[])
 expire();expire();event('pagehide')
 assert.deepEqual(errors,[e]);complete()
})
test('a suspended start that failed must offer retry when its page returns from BFCache',async()=>{
 for(const order of ['before','after']){
   const {pending,event,errors,expire,complete}=attempt()
   event('beforeunload')
   if(order==='before')event('pagehide',true)
   const e=new DOMException('cancelled','AbortError')
   pending.reject(e);await tick()
   if(order==='after')event('pagehide',true)
   expire()
   assert.deepEqual(errors,[])
   event('pageshow',true);event('pageshow',true)
   assert.deepEqual(errors,[e]);complete()
 }
})
test('a completed start detaches every temporary listener and leaves the next visit alone',async()=>{
 const {errors,pending,event,expire,complete}=attempt()
 event('beforeunload');pending.resolve();await tick();complete()
 event('pagehide');expire();assert.deepEqual(errors,[])
})
test('navigation markers expire and cannot mute a later outage',async()=>{
 const {errors,pending,event,expire,complete}=attempt()
 event('beforeunload');expire()
 const e=new TypeError('Load failed')
 pending.reject(e);await tick()
 assert.deepEqual(errors,[e]);complete()
})
test('a late fetch rejection after permanent release cannot render into the departed page',async()=>{
 const {errors,pending,event,complete}=attempt()
 event('pagehide');complete()
 pending.reject(new TypeError('Load failed'));await tick()
 assert.deepEqual(errors,[]);complete()
})
