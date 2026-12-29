import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {followRelease} from '../src/ui/offline-update.ts'

const wait=()=>new Promise(ok=>setImmediate(ok))
const old='a'.repeat(20),next='b'.repeat(20)
const site=new URL('https://play.test/GTAMO-play/'),live=new URL('play/',site)
const latest=new URL('latest/',site).href
function opened({url=latest,previous,load=()=>old}={}){
 const events={},targets=[],probes=[],status={},menu={getAttribute:()=>'false'}
 let mutate
 const location={href:url,replace:x=>targets.push(x)}
 const navigator={onLine:true}
 const document={body:{dataset:{}},visibilityState:'visible',querySelector:()=>null,
  getElementById:id=>({loading:{classList:{contains:()=>true}},titleMenu:menu,titleFresh:status})[id],
  addEventListener:(k,f)=>events[k]=f}
 const ctx={window:{addEventListener:(k,f)=>events[k]=f,setTimeout:()=>1},
  navigator,document,location,clearTimeout,URL,MutationObserver:class{constructor(f){mutate=f}observe(){}},
  sessionStorage:{getItem:()=>previous,setItem:(k,v)=>previous=v,removeItem:()=>previous=undefined}}
 runInNewContext(followRelease.toString(),ctx)
 ctx.followRelease(undefined,live,old,{},async root=>{probes.push(root.href);return load()})
 return {events,targets,probes,status,menu,document,navigator,location,mutate}
}
test('a restored latest tab checks the mutable play manifest and re-enters the verifier once',async()=>{
 let active=old
 const tab=opened({load:()=>active})
 await wait()
 assert.deepEqual(tab.targets,[])
 active=next
 tab.events.pageshow({persisted:true})
 await wait()
 assert.deepEqual(tab.probes,[live.href,live.href])
 assert.deepEqual(tab.targets,[latest])
 tab.events.online();await wait()
 assert.deepEqual(tab.targets,[latest])
})
test('a real pin, an auth callback, a stalled deploy or a disconnected menu cannot loop',async()=>{
 for(const url of [live.href+old+'/',latest+'?start=roma',latest+'#login']){
  const t=opened({url,load:()=>next})
  await wait()
  assert.deepEqual(t.probes,[])
 }
 const held=opened({previous:next,load:()=>next})
 const failed=opened({load:()=>{throw Error('offline')}})
 await wait()
 assert.deepEqual(held.targets,[]);assert.equal(held.status.textContent,'待更新')
 assert.deepEqual(failed.targets,[]);assert.equal(failed.status.textContent,'待核對')
})
test('late responses do not evict an active game, picker, setting, callback or offline tab',async()=>{
 for(const leave of [
  t=>t.document.body.dataset.ready='yes',t=>t.menu.hidden=true,t=>t.document.querySelector=()=>({}),
  t=>t.document.visibilityState='hidden',t=>t.navigator.onLine=false,t=>t.location.href=latest+'#token'
 ]){
  let finish
  const tab=opened({load:()=>new Promise(ok=>finish=ok)})
  leave(tab);finish(next);await wait()
  assert.deepEqual(tab.targets,[])
 }
})
test('a pending request invalidated by a hidden page cannot bypass a new current receipt',async()=>{
 let finish,first=true
 const tab=opened({load:()=>{if(!first)return old;first=false;return new Promise(ok=>finish=ok)}})
 tab.document.visibilityState='hidden';tab.events.visibilitychange()
 tab.document.visibilityState='visible';tab.events.visibilitychange()
 await wait()
 finish(next);await wait()
 assert.equal(tab.probes.length,2);assert.deepEqual(tab.targets,[])
})

test('a failed latest navigation waits for a fresh foreground visit before retrying',async()=>{
 const tab=opened({previous:next,load:()=>next})
 await wait()
 tab.events.online();await wait()
 assert.deepEqual(tab.targets,[])
 tab.document.visibilityState='hidden';tab.events.visibilitychange()
 tab.document.visibilityState='visible';tab.events.visibilitychange()
 await wait()
 assert.deepEqual(tab.targets,[latest])
})
