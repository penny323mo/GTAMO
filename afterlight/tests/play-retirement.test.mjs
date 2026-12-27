// Public worker lifecycle, cache and browser-client boundaries. These test
// contracts also apply when the controller restarts between navigations.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const source=readFileSync('tools/service-worker.js','utf8')
const scope='https://example.test/play/',prefix='macao-afterlight:/play/:'
const a='a'.repeat(20),b='b'.repeat(20),c='c'.repeat(20),d='d'.repeat(20)
const hash=v=>createHash('sha256').update(v).digest('hex')
const key=id=>scope+'.view/'+hash(id)
function fixture(){
  const db=new Map(),reg={scope},handlers={},windowAt=id=>({id,type:'window',url:scope})
  const clients=[windowAt('running')],time={now:1000}
  const caches={
    has:async name=>db.has(name),keys:async()=>[...db.keys()],delete:async name=>db.delete(name),
    open:async name=>{
      if(!db.has(name))db.set(name,new Map())
      const cache=db.get(name)
      return {match:async key=>cache.get(key.url??key)?.clone(),
        keys:async()=>[...cache.keys()].map(url=>new Request(url)),
        delete:async key=>cache.delete(key.url??key),
        put:async(key,r)=>cache.set(key.url??key,r.clone())}
    }
  }
  function install(build){
    const bodies={'index.html':'menu '+build,'assets/map.js':'map '+build,'macao.json.gz':'city '+build}
    const files=Object.fromEntries(Object.entries(bodies).map(([f,v])=>[f,hash(v)]))
    bodies['version.json']=JSON.stringify({game:'GTAmo',build,files})
    const digest=hash(bodies['version.json'])
    db.set(prefix+build,new Map(Object.entries(bodies).map(([f,body])=>[scope+f,new Response(body)])))
    reg.waiting={state:'installed',scriptURL:scope+'sw.js',postMessage(message,[port]){
      assert.equal(message,'installed-release')
      port.postMessage({build,digest});port.close()
    }}
    return {...files,'version.json':digest}
  }
  const fields=install(a)
  reg.waiting=null
  const self={location:new URL(scope+'sw.js'),registration:reg,
    clients:{matchAll:async()=>clients,claim:()=>assert.fail('blanket takeover')},
    skipWaiting:()=>assert.fail('blind promotion'),addEventListener:(k,fn)=>handlers[k]=fn}
  function load(){
    vm.runInNewContext(source,{BUILD:a,FILES:fields,caches,self,Date:{now:()=>time.now},
      URL,Response,crypto,fetch:async url=>db.get(prefix+a).get(url).clone(),
      FetchEvent:{prototype:{resultingClientId:''}},MessageChannel,setTimeout,clearTimeout})
  }
  load()
  async function dispatch(kind,fields){
    let result
    const jobs=[]
    handlers[kind]({...fields,respondWith:p=>result=p,waitUntil:p=>jobs.push(p)})
    await Promise.all(jobs)
    return result
  }
  const request=(id,file,clientId='',destination='document')=>dispatch('fetch',{
    clientId,resultingClientId:id,request:{url:scope+file,method:'GET',headers:new Headers(),
      mode:destination==='document'?'navigate':'cors',destination}})
  return {db,reg,clients,time,self,dispatch,load,install,windowAt,page:id=>request(id,''),
    spawn:id=>request('worker-'+id,'assets/map.js',id,'worker'),
    city:id=>request('','macao.json.gz',id,'')}
}
test('a page and its hidden map worker pin the same release until both clients have gone',async()=>{
  const f=fixture()
  f.install(b)
  f.clients.push(f.windowAt('second'))
  assert.equal(await (await f.page('second')).text(),'menu '+b)
  await f.spawn('second')
  const records=f.db.get(prefix+'views:'+a)
  assert.ok(records.has(key('worker-second')))
  f.install(c)
  f.time.now+=60000
  f.load()
  assert.equal(await (await f.page('third')).text(),'menu '+c)
  assert.equal(await (await f.city('worker-second')).text(),'city '+b)
  assert.ok(records.has(key('worker-second')))
  // On engines which expose the worker, it is also an independent lease.
  f.clients.splice(1,1,{id:'worker-second',type:'worker',url:scope+'assets/map.js'})
  await f.page('fourth')
  assert.ok(f.db.has(prefix+b))
  assert.equal(await (await f.city('worker-second')).text(),'city '+b)
  f.clients.pop()
  await f.page('fifth')
  assert.equal(f.db.has(prefix+b),false)
  assert.equal(records.has(key('worker-second')),false)
  assert.equal(records.has(key('second')),false)
  assert.ok(f.db.has(prefix+a)&&f.db.has(prefix+c))
})
test('reserved navigations, active installs, unrelated caches and unknown enumeration stay protected',async()=>{
  const f=fixture()
  f.install(b)
  await f.page('pending')
  f.install(c)
  await f.page('new')
  assert.ok(f.db.has(prefix+b))
  f.time.now+=60000
  f.db.set(prefix+d,new Map())
  f.db.set(prefix+'settings',new Map())
  const unrelated='macao-afterlight:/play/'+b+'/:'+b
  f.db.set(unrelated,new Map())
  f.reg.installing={state:'installing'}
  await f.page('installing')
  assert.ok(f.db.has(prefix+b)&&f.db.has(prefix+d))
  f.reg.installing=null
  const list=f.self.clients.matchAll
  f.self.clients.matchAll=async()=>{throw Error('browser unavailable')}
  await f.page('uncertain')
  assert.ok(f.db.has(prefix+b)&&f.db.has(prefix+d))
  f.self.clients.matchAll=list
  await f.page('settled')
  assert.ok(!f.db.has(prefix+b)&&!f.db.has(prefix+d))
  assert.ok(f.db.has(prefix+'settings')&&f.db.has(unrelated))
  assert.ok(f.db.has(prefix+a)&&f.db.has(prefix+c))
})
test('even the known old build ID cannot promote a candidate without the original sealed manifest',async()=>{
  const f=fixture(),initial='0bd974cdab614c5e7797'
  f.install(initial)
  f.reg.waiting=null
  let asked=false,promoted=false
  f.self.skipWaiting=()=>{promoted=true}
  f.reg.active={state:'activated',scriptURL:scope+'sw.js',postMessage:(name,[port])=>{
    asked=true
    assert.equal(name,'version')
    port.postMessage({build:initial,cache:prefix+initial});port.close()
  }}
  await f.dispatch('install',{})
  assert.equal(asked,true)
  assert.equal(promoted,false)
  assert.ok(f.db.has(prefix+initial))
  assert.ok(f.db.has(prefix+a))
  assert.equal(f.db.has(prefix+'views:'+a),false)
})
