import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const worker=readFileSync('tools/service-worker.js','utf8'),scope='https://example.com/GTAMO-play/play/'
const main='assets/index--kUdyecW.js',sheet='assets/index-CFS0xt-v.css',wasm='assets/rapier_wasm3d_bg-AcK081_R.wasm'
const content=file=>'exact body for '+file
const mime=file=>file.endsWith('.wasm')?'application/wasm':file.endsWith('.js')?'text/javascript; charset=utf-8':'text/css'
const sha=text=>createHash('sha256').update(text).digest('hex')
function fixture(names,reply,{quota=false,live=false}={}){
  const events={},log=[],cache=new Map(),removed=[]
  const self={registration:{scope},location:new URL(scope+'sw.js'),addEventListener:(kind,listener)=>events[kind]=listener}
  const FILES=Object.fromEntries(names.map(n=>[n,sha(content(n))]))
  const caches={has:async()=>live,delete:async key=>removed.push(key),open:async()=>({
    put:async(url,response)=>{if(quota)throw Error('quota');cache.set(url.slice(scope.length),await response.text())}
  })}
  async function fetch(url,opts){
    assert.equal(opts.credentials,'same-origin')
    assert.equal(opts.redirect,'error')
    assert.ok(url.startsWith(scope))
    const file=url.slice(scope.length)
    log.push([file,opts.cache])
    const response=()=>new Response(content(file),{headers:{'Content-Type':mime(file)}})
    return reply?reply(file,opts.cache,response):response()
  }
  const context=vm.createContext({URL,Response,self,caches,fetch,FILES,BUILD:'a'.repeat(20),crypto})
  vm.runInContext(worker,context)
  const install=()=>new Promise(resolve=>events.install({waitUntil:resolve}))
  return {log,cache,removed,install,runtime:file=>vm.runInContext('fetchChecked('+JSON.stringify(scope+file)+')',context)}
}
test('first install can reuse the sealed JS, CSS and physics responses without a second network fetch',async()=>{
  const names=[main,sheet,wasm],f=fixture(names)
  await f.install()
  assert.deepEqual(f.log,names.map(n=>[n,'force-cache']))
  for(const name of names)assert.equal(f.cache.get(name),content(name))
})
test('mutable URLs, manifest, models, other workers and runtime repairs retain no-store',async()=>{
  const fixed=['version.json','index.html','assets/long.glb','ribbon.wasm','assets/worker-AcK081_R.js','assets/index-.js']
  const f=fixture(fixed)
  await f.install()
  assert.deepEqual(f.log,fixed.map(file=>[file,'no-store']))
  const g=fixture([main])
  assert.equal(await (await g.runtime(main)).text(),content(main))
  assert.deepEqual(g.log,[[main,'no-store']])
})
for(const [label,broken] of Object.entries({
  stale:()=>new Response('wrong',{headers:{'content-type':mime(main)}}),
  partial:()=>new Response(content(main),{status:206,headers:{'content-type':mime(main)}}),
  missing:()=>new Response('unavailable',{status:404}),
  opaque:()=>Response.error(),
  mime:()=>new Response(content(main),{headers:{'content-type':'text/html'}}),
  vary:()=>new Response(content(main),{headers:{'content-type':mime(main),'vary':'*'}}),
  interrupted:()=>{throw TypeError('Load failed')}
}))test('invalid HTTP cache result retries through the original verification once: '+label,async()=>{
  const f=fixture([main],(_,mode,ok)=>mode==='force-cache'?broken():ok())
  await f.install()
  assert.deepEqual(f.log,[[main,'force-cache'],[main,'no-store']])
  assert.equal(f.cache.get(main),content(main))
})
test('bad bytes cannot enter a new install and failed reinstall never deletes the live cache',async()=>{
  for(const live of [false,true]){
    const f=fixture([main],()=>new Response('stale',{headers:{'content-type':mime(main)}}),{live})
    await assert.rejects(f.install(),/Wrong asset/)
    assert.equal(f.cache.size,0)
    assert.equal(f.log.length,2)
    assert.equal(f.removed.length,live?0:1)
  }
})
test('cache quota errors never trigger a redundant network download',async()=>{
  const f=fixture([sheet],undefined,{quota:true})
  await assert.rejects(f.install(),/quota/)
  assert.deepEqual(f.log,[[sheet,'force-cache']])
  assert.equal(f.removed.length,1)
})
