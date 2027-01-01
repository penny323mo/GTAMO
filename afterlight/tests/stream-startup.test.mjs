import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {Stream} from '../src/world/stream.ts'
import {launchAssets,watchStartup} from '../src/ui/startup.ts'

// Only the browser boundary is replaced. Deliver messages in any order,
// including callbacks already queued when the page is closed.
function start(t){
  const {Worker,document}=globalThis
  t.after(()=>{
    if(Worker)globalThis.Worker=Worker;else delete globalThis.Worker
    if(document)globalThis.document=document;else delete globalThis.document
  })
  let worker
  globalThis.document={baseURI:'https://example.test/GTAmo/'}
  globalThis.Worker=class {
    constructor(){worker=this}
    messages=[]
    terminations=0
    postMessage(message){this.messages.push(message)}
    terminate(){this.terminations++}
  }
  const stream=new Stream(true),errors=[]
  stream.onError=e=>errors.push(e)
  const opening=stream.open()
  return {stream,worker,opening,errors,deliver:data=>worker.onmessage?.({data})}
}

test('disposing a pending city rejects open promptly and detaches its worker exactly once',async t=>{
  const {stream,worker,opening,errors}=start(t)
  const queued=worker.onmessage
  stream.dispose();stream.dispose()
  const result=await Promise.race([opening.catch(e=>e),setImmediate('still pending')])
  assert.equal(result.name,'AbortError',String(result))
  assert.equal(worker.terminations,1)
  assert.equal(worker.onmessage,null)
  assert.equal(worker.onerror,null)
  queued({data:{event:'failure',message:'late error'}})
  assert.deepEqual(errors,[])
})

test('a startup failure rejects open once and does not also notify the running game',async t=>{
  const {stream,worker,opening,errors,deliver}=start(t)
  const crash=worker.onerror
  deliver({event:'failure',message:'地圖 503'})
  crash({message:'secondary failure'})
  stream.dispose()
  await assert.rejects(opening,{name:'Error',message:'地圖 503'})
  assert.deepEqual(errors,[])
  assert.equal(worker.terminations,1)
})

test('after ready, the current error owner receives the first worker failure once',async t=>{
  const {stream,worker,opening,errors,deliver}=start(t)
  const map={event:'ready',network:new Float32Array()}
  deliver(map)
  assert.equal(await opening,map)
  const reports=[],queued=worker.onmessage
  stream.onError=e=>reports.push(e.message)
  worker.onerror({message:'worker crashed'})
  queued({data:{event:'failure',message:'same crash reported twice'}})
  assert.deepEqual(reports,['worker crashed'])
  assert.deepEqual(errors,[])
  stream.dispose()
  assert.equal(worker.terminations,1)
})

test('street focus and routes keep independent latest requests and stop on disposal',async t=>{
  const {stream,worker,opening,deliver}=start(t)
  assert.deepEqual(worker.messages,[{event:'start',preloadStreet:true,url:'https://example.test/GTAmo/macao.json.gz'}])
  deliver({event:'ready'})
  await opening
  const views=[],paths=[],queued=worker.onmessage
  stream.onView=v=>views.push(v)
  stream.onPath=p=>paths.push(p)
  stream.focus(0,0)
  stream.focus(81,0)
  stream.direct([0,0],[8,2])
  stream.focus(82,0)
  stream.focus(190,0)
  stream.focus(190,0,true)
  stream.direct([82,0],[91,7])
  assert.deepEqual(worker.messages.slice(1),[
    {event:'view',id:1,x:0,z:0},
    {event:'route',id:1,from:[0,0],to:[8,2]},
    {event:'view',id:2,x:190,z:0},
    {event:'view',id:3,x:190,z:0},
    {event:'route',id:2,from:[82,0],to:[91,7]}
  ])
  const view={event:'view',id:3,x:190,z:0},path=[[82,0],[91,7]]
  deliver(view)
  deliver({event:'route',id:2,path})
  deliver({event:'view',id:2,x:0,z:0})
  deliver({event:'route',id:1,path:null})
  stream.direct([0,0],[9,1])
  deliver({event:'route',id:3,path:null})
  stream.dispose()
  queued({data:view})
  queued({data:{event:'route',id:3,path}})
  assert.deepEqual(views,[view])
  assert.deepEqual(paths,[path,null])
  stream.focus(1000,0)
  stream.direct([0,0],[9,1])
  assert.equal(worker.messages.length,7)
})

test('a late open cannot restart a disposed worker or strand a caller',async t=>{
  const {stream,worker,opening,deliver}=start(t)
  deliver({event:'ready'})
  await opening
  stream.dispose()
  const result=await Promise.race([stream.open().catch(e=>e),setImmediate('still pending')])
  assert.equal(result.name,'AbortError',String(result))
  assert.equal(worker.messages.length,1)
  assert.equal(worker.onmessage,null)
})

// Run the real worker handler, cross a structured-clone boundary, then let the
// normal startup watcher decide whether this page should offer a retry.
let serial=0
async function cityRequest(t,fetch){
  const {stream,worker,opening,deliver}=start(t)
  const previous=globalThis.self,page=new EventTarget(),shown=[]
  t.after(()=>{if(previous)globalThis.self=previous;else delete globalThis.self})
  globalThis.self={postMessage:data=>deliver(structuredClone(data))}
  t.mock.method(globalThis,'fetch',fetch)
  await import('../src/world/worker.ts?startup='+ ++serial)
  Object.assign(page,{setTimeout:()=>1,clearTimeout:()=>{}})
  const assets=launchAssets()
  assets.keep(stream)
  stream.onError=assets.dispose
  watchStartup(assets.run(async()=>{await opening}),e=>shown.push(e),page)
  return {shown,
    fire(type,persisted=false){page.dispatchEvent(Object.assign(new Event(type),{persisted}))},
    async request(){
      await self.onmessage({data:structuredClone(worker.messages[0])})
      await setImmediate()
      assert.equal(worker.terminations,1)
    }
  }
}

test('a city fetch interrupted by navigation never shows retry on the departing page',async t=>{
  const page=await cityRequest(t,async()=>{throw new TypeError('Load failed')})
  page.fire('beforeunload')
  await page.request()
  assert.deepEqual(page.shown,[])
  page.fire('pagehide')
  assert.deepEqual(page.shown,[])
})

test('a city response aborted in BFCache offers retry exactly once on return',async t=>{
  const page=await cityRequest(t,async()=>({
    ok:true,async arrayBuffer(){throw new DOMException('body cancelled','AbortError')}
  }))
  page.fire('pagehide',true)
  await page.request()
  assert.deepEqual(page.shown,[])
  page.fire('pageshow',true)
  page.fire('pageshow',true)
  assert.equal(page.shown.length,1)
  assert.ok(page.shown[0] instanceof DOMException)
  assert.equal(page.shown[0].name,'AbortError')
  assert.equal(page.shown[0].message,'body cancelled')
})

test('a visible page reports a genuine city network outage immediately',async t=>{
  const page=await cityRequest(t,async()=>{throw new TypeError('Failed to fetch')})
  await page.request()
  assert.equal(page.shown.length,1)
  assert.ok(page.shown[0] instanceof TypeError)
  assert.equal(page.shown[0].message,'Failed to fetch')
})

test('an HTTP failure keeps the city status even while leaving',async t=>{
  const page=await cityRequest(t,async()=>new Response(null,{status:503}))
  page.fire('beforeunload')
  await page.request()
  assert.equal(page.shown.length,1)
  assert.match(page.shown[0].message,/地圖 503/)
})

test('a decoding error with the same words as a network interruption is never deferred',async t=>{
  const page=await cityRequest(t,async()=>new Response('{}'))
  t.mock.method(Response.prototype,'json',async()=>{throw new TypeError('Load failed')})
  page.fire('beforeunload')
  await page.request()
  assert.equal(page.shown.length,1)
  assert.equal(page.shown[0].message,'TypeError: Load failed')
})
