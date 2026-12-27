// Simulate the exact worker template and browser client IDs. Browser coverage:
// tools/hero/offline-roll-forward.mjs uses two real sealed builds, no fixture state.
import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {followRelease} from '../src/ui/offline-update.ts'
const source=readFileSync('tools/service-worker.js','utf8')
const hash=value=>createHash('sha256').update(value).digest('hex')
const scope='https://game.test/GTAMO-play/play/',prefix='macao-afterlight:/GTAMO-play/play/:'
const old='a'.repeat(20),next='b'.repeat(20),last='c'.repeat(20)
function fixture(){
  const db=new Map(),releases=new Map(),registration={scope}
  const caches={
    has:async name=>db.has(name),keys:async()=>[...db.keys()],delete:async name=>db.delete(name),
    open:async name=>{
      if(!db.has(name))db.set(name,new Map())
      const map=db.get(name)
      return {match:async url=>map.has(url)?new Response(map.get(url)):undefined,
        put:async(url,r)=>map.set(url,await r.text())}
    }
  }
  function publish(build){
    const data={'index.html':'html '+build,'assets/worker.js':'worker '+build,'assets/lead.glb':'model '+build,
      'macao.json.gz':'city '+build,['assets/index-'+build+'.js']:'game '+build}
    const files=Object.fromEntries(Object.entries(data).map(([file,text])=>[file,hash(text)]))
    data['version.json']=JSON.stringify({game:'GTAmo',build,files})
    const digest=hash(data['version.json'])
    releases.set(build,{...files,'version.json':digest})
    db.set(prefix+build,new Map(Object.entries(data).map(([file,body])=>[scope+file,body])))
    registration.waiting={state:'installed',scriptURL:scope+'sw.js',postMessage:(message,[port])=>{
      assert.equal(message,'installed-release');port.postMessage({build,digest});port.close()
    }}
  }
  function load(build=old){
    const listeners={}
    const self={location:new URL(scope+'sw.js'),registration,
      clients:{claim:()=>assert.fail('must not claim existing games')},
      skipWaiting:()=>assert.fail('must not replace active worker'),
      addEventListener:(name,fn)=>listeners[name]=fn}
    const network=async()=>{throw Error('network unavailable')}
    vm.runInNewContext(source,{BUILD:build,FILES:releases.get(build),caches,self,URL,Response,crypto,fetch:network,
      FetchEvent:{prototype:{resultingClientId:''}},MessageChannel,setTimeout,clearTimeout})
    async function handle(listener,event){
      const promises=[]
      listeners[listener]({...event,waitUntil:p=>promises.push(p)})
      await Promise.all(promises)
    }
    async function post(id,data='menu-update',url=scope){
      let response
      await handle('message',{data,source:{id,url,type:'window'},ports:[{postMessage:value=>response=value}]})
      return response
    }
    async function fetch(clientId,file,child='',destination=''){
      let result
      listeners.fetch({clientId,resultingClientId:child,
        request:{url:scope+file,method:'GET',headers:new Headers(),mode:destination==='document'?'navigate':'cors',destination},
        respondWith:value=>result=value})
      return result
    }
    const page=(id,path='')=>fetch('',path,id,'document')
    return {page,fetch,post,install:()=>handle('install',{}),activate:()=>handle('activate',{})}
  }
  publish(old);publish(next)
  return {db,load,publish,registration}
}
test('a new window and its dedicated worker stay on one version across suspension and a third install',async()=>{
  const {load,db,publish}=fixture(),sw=load()
  assert.equal(await sw.post('live'),next)
  assert.equal(await (await sw.page('second')).text(),'html '+next)
  assert.equal(await (await sw.fetch('second','assets/worker.js','map','worker')).text(),'worker '+next)
  publish(last)
  const restarted=load()
  assert.equal(await (await restarted.page('third')).text(),'html '+last)
  for(const [client,build] of [['live',old],['second',next],['map',next],['third',last]]){
    assert.equal((await restarted.post(client,'version')).build,build)
    assert.equal(await (await restarted.fetch(client,'macao.json.gz')).text(),'city '+build)
    assert.equal(await (await restarted.fetch(client,'assets/lead.glb')).text(),'model '+build)
    assert.equal(await (await restarted.fetch(client,'assets/index-'+build+'.js')).text(),'game '+build)
  }
  assert.equal((await restarted.fetch('live','assets/index-'+next+'.js')).type,'error')
  const assignments=db.get(prefix+'views:'+old)
  assert.equal(assignments.size,3)
  for(const [key,row] of assignments){
    assert.match(key.slice(scope.length),/^\.view\/[a-f0-9]{64}$/)
    assert.deepEqual(Object.keys(JSON.parse(row)).sort(),['build','digest'])
  }
})
test('an incomplete or corrupt installer cannot trigger either automatic reload or a fresh navigation',async()=>{
  for(const file of ['index.html','assets/lead.glb','version.json','macao.json.gz']){
    for(const corrupt of [false,true]){
      const {load,db}=fixture(),sw=load(),files=db.get(prefix+next)
      if(corrupt)files.set(scope+file,'wrong version')
      else files.delete(scope+file)
      assert.equal(await sw.post('live'),null,file)
      assert.equal(await (await sw.page('other')).text(),'html '+old,file)
      assert.equal(db.has(prefix+'views:'+old),false)
    }
  }
})
test('queries, authorisation callbacks, unidentified documents, foreign scopes and superseded workers do not opt in',async()=>{
  const {load,registration,publish}=fixture(),sw=load()
  assert.equal(await (await sw.page('shared','?start=ccm')).text(),'html '+old)
  assert.equal(await (await sw.page('pinned','?v='+next)).text(),'html '+old)
  assert.equal(await sw.page('callback','?code=login'),undefined)
  assert.equal(await sw.post('sender','menu-update',scope+'?token=example'),null)
  assert.equal(await (await sw.page('')).text(),'html '+old)
  registration.waiting.scriptURL=scope+'child/sw.js'
  assert.equal(await sw.post('live'),null)
  publish(next)
  const send=registration.waiting.postMessage
  registration.waiting.postMessage=(...args)=>{send(...args);publish(last)}
  assert.equal(await sw.post('live'),null)
  assert.equal(await sw.post('live'),last)
})
test('failed reinstall preserves a live cache, natural activation retires only this scope and its bindings',async()=>{
  const {db,load}=fixture(),sw=load()
  await sw.page('new')
  const path=prefix+next,cache=db.get(path)
  await assert.rejects(load(next).install(),/network unavailable/)
  assert.equal(db.get(path),cache)
  db.set('another-game',new Map())
  db.set(prefix+'settings',new Map())
  await load(next).activate()
  assert.deepEqual([...db.keys()].sort(),[path,'another-game',prefix+'settings'].sort())
})
test('a full quota cannot strand a new page on unbound assets',async()=>{
  const {load,db}=fixture(),sw=load()
  db.set(prefix+'views:'+old,{set(){throw Error('quota')},has(){return false}})
  assert.equal(await (await sw.page('second')).text(),'html '+old)
  assert.equal((await sw.post('second','version')).build,old)
})
test('the old controller does not lose bindings after many subsequent tabs',async()=>{
  const {load}=fixture(),sw=load()
  await sw.page('first')
  for(let i=0;i<48;i++)assert.equal((await sw.post('old-window-'+i,'version')).build,old)
  assert.equal((await sw.post('first','version')).build,next)
  assert.equal((await sw.fetch('first','assets/worker.js','','worker')).type,'error')
})

// Deliberately delay the installed worker while the player starts a game.
const menuCode=followRelease.toString()
function title(previous=null){
  let answer,reloads=0
  const home={classList:{contains:()=>true}},menu={getAttribute:()=>'false'}
  const document={getElementById:id=>id==='loading'?home:menu,visibilityState:'visible',addEventListener(){},
    body:{dataset:{}},querySelector:()=>null}
  const registration={waiting:{state:'installed'},scope,addEventListener(){}}
  const controller={postMessage:(name,[port])=>{assert.equal(name,'menu-update');answer=port.answer}}
  const location={href:scope,reload:()=>reloads++}
  const sessionStorage={getItem:()=>previous,setItem:(key,val)=>previous=val}
  const notice={hidden:false}
  const ctx={location,navigator:{serviceWorker:{controller}},sessionStorage,document,clearTimeout,URL,
    window:{addEventListener(){},setTimeout:()=>0},MutationObserver:class{observe(){}},
    MessageChannel:class{port1={close(){}};port2={answer:data=>this.port1.onmessage({data})}}}
  vm.runInNewContext(menuCode,ctx)
  ctx.followRelease(registration,new URL(scope),old,notice)
  const reply=async build=>{answer(build);await new Promise(ok=>setImmediate(ok));return reloads}
  return {reply,document,registration,menu,notice}
}
test('the user always wins a race with a late update response',async()=>{
  for(const act of [
    t=>t.document.body.dataset.ready='yes',t=>t.menu.hidden=true,t=>t.document.querySelector=()=>({open:true}),
    t=>t.document.visibilityState='hidden',t=>t.registration.waiting={state:'installed'}
  ]){
    const ui=title()
    act(ui)
    assert.equal(await ui.reply(next),0)
  }
  assert.equal(await title().reply(next),1)
  assert.equal(await title(next).reply(next),0,'never loop after a failed navigation')
  assert.equal(await title().reply('unverified'),0)
  const latest=title()
  assert.equal(await latest.reply(old),0)
  assert.equal(latest.notice.hidden,true)
})
