import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {probeLiveBuild} from '../src/ui/release-probe.ts'

const build='c2'.repeat(10),live={game:'GTAmo',version:'0.2.0',build,files:{'index.html':'f'.repeat(64)}}
const root=new URL('https://play.test/GTAMO-play/play/')
test('a live check cannot read the playing window’s version.json cache',async()=>{
 const seen=new Set()
 const get=async(input,options)=>{
  const url=new URL(input)
  assert.equal(url.origin,root.origin)
  assert.equal(url.pathname,root.pathname+'version.json')
  assert.equal(options.cache,'no-store')
  assert.equal(options.redirect,'error')
  assert.ok(url.searchParams.has('live'))
  assert.equal(seen.has(url.href),false)
  seen.add(url.href)
  return Response.json(live)
 }
 for(let i=0;i<2;i++)assert.equal(await probeLiveBuild(root,get),build)
 assert.equal(seen.size,2)
})
test('wrong product, error pages, missing payloads and non-identifiers do not authorize a switch',async()=>{
 for(const bad of [{...live,game:'other'},{...live,files:{}},{...live,build:'../play/'},{...live,build:'c'.repeat(21)}])
  await assert.rejects(probeLiveBuild(root,async()=>Response.json(bad)))
 await assert.rejects(probeLiveBuild(root,async()=>Response.json(live,{status:503})))
 await assert.rejects(probeLiveBuild(root,async()=>new Response('<html>offline</html>')))
})
test('the update time is part of the sealed document on first paint, even without a worker',()=>{
 const html=readFileSync('index.html','utf8')
 assert.match(html,/<time id="titleUpdated" datetime="%VITE_UPDATE_ISO%"[^>]*>更新 %VITE_UPDATE_MACAO%<\/time>/)
 assert.ok(html.includes('id="titleVersion">v%VITE_GAME_VERSION%</small>'))
})

import {runInNewContext} from 'node:vm'
import {followRelease} from '../src/ui/offline-update.ts'
const wait=()=>new Promise(ok=>setImmediate(ok))
function fixture({address=root.href,respond,waiting=null,online=true}={}){
 const events={},clock=[],state={reload:0,updates:0,checks:0,asked:0},fresh={}
 const menu={hidden:false,getAttribute:()=>'false'},home={classList:{contains:()=>true}}
 const doc={body:{dataset:{}},getElementById:id=>({titleMenu:menu,loading:home,titleFresh:fresh})[id],
  visibilityState:'visible',addEventListener:(k,f)=>events[k]=f,querySelector:()=>null}
 const controller={postMessage:(name,ports)=>{state.asked++;ports[0].answer(waiting)}}
 const reg={scope:root.href,addEventListener:(k,f)=>events[k]=f,waiting:waiting?{state:'installed'}:null,
   update:async()=>{state.updates++}}
 const win={addEventListener:(k,f)=>events[k]=f,setTimeout:(f,ms)=>{clock.push({f,ms});return clock.length}}
 const nav={onLine:online,serviceWorker:{controller}}
 const ctx={location:{href:address,reload:()=>state.reload++},document:doc,navigator:nav,window:win,URL,clearTimeout,
  sessionStorage:{getItem(){},setItem(){}},MutationObserver:class{observe(){}},
  MessageChannel:class{port1={close(){}};port2={answer:v=>this.port1.onmessage({data:v})}}}
 runInNewContext(followRelease.toString(),ctx)
 ctx.followRelease(reg,root,'a'.repeat(20),{},async url=>{state.checks++;return respond?respond(url):build})
 return {menu,doc,events,state,fresh,nav,reg,clock}
}
test('a permanent menu looks up the live build immediately and on foreground, without a 90s wait',async()=>{
 const {events,state,menu,nav,fresh}=fixture()
 await wait()
 assert.equal(state.checks,1);assert.equal(state.updates,1)
 menu.hidden=true;events.pageshow();await wait();assert.equal(state.checks,1)
 menu.hidden=false;events.visibilitychange();await wait();assert.equal(state.checks,2)
 nav.onLine=false;events.offline();await wait()
 assert.match(fresh.textContent,/離線/)
 nav.onLine=true;events.online();await wait();assert.equal(state.checks,3)
})
test('stale B waiting while C is published must not send A to B',async()=>{
 const pending=fixture({waiting:'b'.repeat(20)})
 const ready=fixture({waiting:build})
 const current=fixture({waiting:'b'.repeat(20),respond:()=> 'a'.repeat(20)})
 await wait();await wait()
 assert.equal(pending.state.reload,0);assert.equal(pending.state.updates,1)
 assert.equal(ready.state.reload,1)
 assert.equal(current.state.reload,0)
})
test('pinned games, callbacks, aborted requests and interrupted menus fail safely',async()=>{
 for(const address of [root.href+'?start=roma',root.href+'#login',root.href+build+'/']){
  const {state}=fixture({address});await wait()
  assert.equal(state.checks,0);assert.equal(state.reload,0)
 }
 const failed=fixture({waiting:build,respond:()=>{throw Error('offline')}})
 const open=fixture({waiting:build});open.doc.body.dataset.ready='yes'
 await wait()
 assert.equal(failed.state.reload,0)
 assert.equal(open.state.reload,0)
})
