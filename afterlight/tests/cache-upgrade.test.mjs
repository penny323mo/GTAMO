import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const template=readFileSync('tools/service-worker.js','utf8')
const scope='https://game.test/GTAMO-play/play/',prefix='macao-afterlight:/GTAMO-play/play/:'
const old='a'.repeat(20),next='b'.repeat(20)
const digest=s=>createHash('sha256').update(s).digest('hex')
const binary='assets/long.glb',css='assets/index-a_z-137a.css',index='index.html',version='version.json'
function fixture(options={}){
  const handlers={},calls=[],reads=[],changed=[],deleted=[]
  const from={[binary]:'player',[css]:'style',[index]:'old menu','ribbon.wasm':'old road'}
  const to={...from,[index]:'new menu','ribbon.wasm':'new road'}
  const hashes=files=>Object.fromEntries(Object.entries(files).map(([k,v])=>[k,digest(v)]))
  from[version]=JSON.stringify({game:'GTAmo',build:old,files:hashes(from)})
  to[version]=JSON.stringify({game:'GTAmo',build:next,files:hashes(to)})
  const mime=k=>k===css?'text/css; charset=utf-8':k.endsWith('.wasm')?'application/wasm':'application/octet-stream'
  const response=(key,data,init={})=>{
    const r=new Response(data,{headers:{'Content-Type':mime(key)},...init})
    Object.defineProperty(r,'url',{value:scope+key})
    Object.defineProperty(r,'type',{value:'basic'})
    return r
  }
  const previous={match:async url=>{
    const key=url.slice(scope.length)
    reads.push(key)
    const ref=(data=from[key],init)=>response(key,data,init)
    return key===binary&&options.oldResponse?options.oldResponse(ref):ref()
  },put(){assert.fail('writes to live cache')}}
  const receiving={put:async(url,r)=>changed.push([url.slice(scope.length),await r.text()])}
  const caches={
    has:async name=>name===prefix+old,
    open:async name=>{assert.ok([prefix+old,prefix+next].includes(name));return name===prefix+old?previous:receiving},
    delete:async name=>deleted.push(name)
  }
  const active={state:'activated',scriptURL:new URL('sw.js',scope).href,
    postMessage(kind,[port]){
      const record={build:old,digest:digest(from[version])}
      port.postMessage(kind==='installed-release'?options.identity??record:{build:old,cache:prefix+old})
      port.close()
    }}
  if(options.foreign)active.scriptURL+='?other'
  const self={location:new URL(scope+'sw.js'),registration:{scope,active},addEventListener:(k,f)=>handlers[k]=f}
  const fetch=async (url,opts)=>{
    const key=url.slice(scope.length)
    calls.push(key)
    assert.equal(opts.redirect,'error')
    return response(key,options.broken===key?'wrong':to[key])
  }
  vm.runInNewContext(template,{self,caches,fetch,MessageChannel,setTimeout,clearTimeout,URL,crypto,Response,
    FILES:hashes(to),BUILD:next})
  return {install:()=>new Promise(resolve=>handlers.install({waitUntil:resolve})),calls,reads,deleted,changed,to}
}
test('same-scope update reuses only identical assets and downloads the document and manifest',async()=>{
  const f=fixture()
  await f.install()
  assert.deepEqual(f.calls.sort(),[index,version,'ribbon.wasm'].sort())
  assert.deepEqual(f.reads.sort(),[binary,css,version].sort())
  assert.deepEqual(Object.fromEntries(f.changed),f.to)
  assert.deepEqual(f.deleted,[])
})
for(const [label,oldResponse] of Object.entries({
  evicted:()=>undefined,corrupt:ref=>ref('broken'),partial:ref=>ref('player',{status:206}),
  unavailable:()=>{throw Error('storage gone')}
}))test('update repairs an individual '+label+' file without discarding sound siblings',async()=>{
  const f=fixture({oldResponse})
  await f.install()
  assert.ok(f.calls.includes(binary))
  assert.ok(!f.calls.includes(css))
  assert.deepEqual(Object.fromEntries(f.changed),f.to)
})
test('a wrong manifest proof or unrelated active worker grants no reuse',async()=>{
  for(const options of [{identity:{build:old,digest:'0'.repeat(64)}},{foreign:true}]){
    const f=fixture(options)
    await f.install()
    assert.deepEqual(f.calls.sort(),Object.keys(f.to).sort())
    assert.ok(f.reads.every(k=>k===version))
    assert.deepEqual(Object.fromEntries(f.changed),f.to)
  }
})
test('an altered network repair cannot replace the running release',async()=>{
  const f=fixture({broken:binary,oldResponse:ref=>ref('broken')})
  await assert.rejects(f.install(),/Wrong asset/)
  assert.deepEqual(f.deleted,[prefix+next])
  assert.ok(!f.changed.some(([name])=>name===binary))
})
