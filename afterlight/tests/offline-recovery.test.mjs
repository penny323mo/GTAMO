// Run the production worker with a real, recognised migration marker. The
// archive it protected has since disappeared, while the active build remains.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import vm from 'node:vm'
const source=readFileSync('tools/service-worker.js','utf8')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const initial={build:'a670592f53a88009eddd',digest:'05fe74809f91667610af6b1029a699f935b69de76f9c33329507cf7808e0e1be'}
const build='b'.repeat(20)
function fixture(path){
 const scope='https://game.test'+path,prefix='macao-afterlight:'+path+':',marker=scope+'.view/initial'
 const entries={'index.html':'current menu','assets/map.js':'map worker','macao.json.gz':'current city'}
 const files=Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,sha(v)]))
 entries['version.json']=JSON.stringify({game:'GTAmo',build,files})
 const current=new Map(Object.entries(entries).map(([k,v])=>[scope+k,v]))
 const sessions=new Map([[marker,JSON.stringify(initial)]])
 const db=new Map([[prefix+build,current],[prefix+'views:'+build,sessions]])
 const cache={match:async key=>sessions.has(key)?new Response(sessions.get(key)):undefined,
  put:async(key,value)=>sessions.set(key,await value.text())}
 const caches={has:async name=>db.has(name),open:async name=>db.get(name)===sessions?cache:{
  match:async key=>db.get(name)?.has(key)?new Response(db.get(name).get(key)):undefined}}
 function load(){
  const handlers={}
  const self={location:new URL(scope+'sw.js'),registration:{scope},addEventListener:(k,fn)=>handlers[k]=fn}
  vm.runInNewContext(source,{self,caches,BUILD:build,FILES:{...files,'version.json':sha(entries['version.json'])},URL,Response,crypto})
  function request(url,clientId,resultingClientId='',destination=''){
   let response
   handlers.fetch({clientId,resultingClientId,request:{url:scope+url,method:'GET',headers:new Headers(),
     mode:destination==='document'?'navigate':'cors',destination},respondWith:p=>response=p})
   return response
  }
  async function version(id){
   let reply,job
   handlers.message({data:'version',source:{id},ports:[{postMessage:value=>reply=value}],waitUntil:p=>job=p})
   await job
   return reply
  }
  return {request,version,page:(id,url='')=>request(url,'',id,'document')}
 }
 return {load,scope,marker,cache,current,sessions,key:id=>scope+'.view/'+sha(id)}
}
for(const path of ['/','/GTAMO-play/']){
 test(path+' a fresh navigation and its map worker recover without upgrading unknown clients',async()=>{
  const f=fixture(path),sw=f.load()
  assert.equal(await (await sw.page('new')).text(),'current menu')
  assert.equal(JSON.parse(f.sessions.get(f.key('new'))).build,build)
  assert.equal((await f.load().version('new')).build,build)
  assert.equal(await f.load().version('old'),null)
  assert.equal(await (await f.load().request('assets/map.js','new','map','worker')).text(),'map worker')
  assert.equal(await (await f.load().request('macao.json.gz','map')).text(),'current city')
  assert.equal(await (await sw.page('next','index.html')).text(),'current menu')
  for(const result of [sw.page(''),sw.page('shared','?start=ccm'),sw.request('macao.json.gz','old')])
   assert.equal((await result).type,'error')
  assert.equal(f.sessions.get(f.marker),JSON.stringify(initial))
  assert.equal(f.sessions.size,4)
 })
 test(path+' an absent archive never authorises an incomplete build or an unbound new page',async()=>{
  const f=fixture(path),sw=f.load(),url=f.scope+'macao.json.gz'
  for(const bytes of [null,'corrupt']){
   if(bytes===null)f.current.delete(url)
   else f.current.set(url,bytes)
   assert.equal((await sw.page('blocked')).type,'error')
   assert.equal(f.sessions.size,1)
  }
  f.current.set(url,'current city')
  const put=f.cache.put
  f.cache.put=async()=>{throw Error('quota')}
  assert.equal((await sw.page('blocked')).type,'error')
  assert.equal(f.sessions.size,1)
  f.cache.put=put
  assert.equal(await (await sw.page('retry')).text(),'current menu')
 })
 test(path+' a lost binding cannot expose the active menu',async()=>{
  const f=fixture(path),sw=f.load()
  f.cache.put=async()=>{}
  assert.equal((await sw.page('unbound')).type,'error')
  assert.equal(await sw.version('unbound'),null)
  assert.equal(f.sessions.size,1)
 })
 test(path+' reject untrusted migration metadata and retry after the marker is repaired',async()=>{
  const f=fixture(path),sw=f.load()
  f.sessions.set(f.marker,JSON.stringify({...initial,digest:'0'.repeat(64)}))
  await assert.rejects(sw.page('blocked'),/Invalid migration/)
  assert.equal(f.sessions.size,1)
  f.sessions.set(f.marker,JSON.stringify(initial))
  assert.equal(await (await sw.page('retry')).text(),'current menu')
 })
}
