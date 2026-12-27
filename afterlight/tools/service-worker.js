// Build-specific worker. Do not take over a running older game.
const root=self.registration.scope
const prefix='macao-afterlight:'+new URL(root).pathname+':'
const current=prefix+BUILD
const paths=new Map(Object.keys(FILES).map(file=>[new URL(file,root).href,file]))
const sha256=async response=>{
  const sum=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
  return Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('')
}
async function fetchChecked(url,view=resident){
  const response=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'})
  if(!response.ok || response.type==='opaque' || !view.paths.has(url))throw Error('Cannot cache '+url)
  if(await sha256(response.clone())!==view.files[view.paths.get(url)])throw Error('Wrong asset '+view.paths.get(url))
  return response
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const existing=await caches.has(current)
  const cache=await caches.open(current)
  try{
    // Bound the number of concurrent buffers for mobile Safari.
    const entries=[...paths.keys()]
    for(let i=0;i<entries.length;i+=2)await Promise.all(entries.slice(i,i+2).map(async url=>{
      const result=await fetchChecked(url)
      await cache.put(url,result)
    }))
  }catch(error){if(!existing)await caches.delete(current);throw error}
  // If the older game's proof is unavailable, keep normal waiting semantics.
  await verifiedHandoff().catch(()=>{})
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const base=await defaultView()
  for(const k of await caches.keys()){
    if(base!==resident&&(k===base.cache||k===sessions))continue
    if(k.startsWith(prefix)&&k!==current && /^(?:views:)?[0-9a-f]{20}$/.test(k.slice(prefix.length)))await caches.delete(k)
  }
  // A first activation can coincide with an older, unclaimed response.
  // Attach only on request from the document, never on activation alone.
})()))
function gameWindow(url){
  return url.origin===self.location.origin &&
    (url.pathname===new URL(root).pathname||url.pathname===new URL('index.html',root).pathname) &&
    !['code','access_token','token','error','token_hash'].some(k=>url.searchParams.has(k))
}
// The active worker deliberately stays active while a match is running.
// An installed successor can lend its *complete* cache to a new navigation.
// Bind the resulting window (and its map worker) before returning any bytes.
// A hashed browser client ID survives worker suspension without recording URLs,
// user data or messages. Retire the binding cache on natural activation.
const frontDoor=new URL(root).pathname.endsWith('/play/')
const sessions=prefix+'views:'+BUILD
const resident={build:BUILD,cache:current,files:FILES,paths}
const assigned=new Map()
// Only these published releases predate successor negotiation. A cached
// build name alone is never enough to start a handoff or trust a manifest.
// Unknown clients include documents in flight and their dedicated workers.
const legacy=new Map([
  ['0bd974cdab614c5e7797','06989d7b265f17204723f949e45a97b781d98a5e73548851ecf27906589d9a1c'],
  ['1cc4534e0ebbc8f0b998','d7eb330199cb91da91abf08659d74acbaab27269f066f0d162d4b288ca665d72'],
  ['9a58ccf24d9d153228f1','b893d379e13b96563a45fde599e1047058ed4fd340e270efc808e30aef110f57'],
  ['b1695632022f45f315ab','10217e6a48c065cf1d083008dcb4bf85b578dfcefb19a7cd0f8b1b49cb104437']
])
const marker=new URL('.view/initial',root).href
let prior
async function defaultView(){
  if(!frontDoor)return resident
  if(!prior)prior=(async()=>{
    if(!await caches.has(sessions))return resident
    const row=await (await caches.open(sessions)).match(marker)
    if(!row)return resident
    const data=await row.json()
    if(!legacy.has(data.build)||legacy.get(data.build)!==data.digest)throw Error('Invalid migration')
    return readRelease(data)
  })()
  return prior
}
async function verifiedHandoff(){
  const {active,waiting}=self.registration
  // An earlier installer may be stranded behind the same old controller.
  // It has never served a window, and the browser will supersede it.
  if(waiting&&(waiting.state!=='installed'||waiting.scriptURL!==new URL('sw.js',root).href))return
  if(!['/play/','/GTAMO-play/play/'].includes(new URL(root).pathname)||
    !active||active.state!=='activated'||
    active.scriptURL!==new URL('sw.js',root).href||
    typeof FetchEvent==='undefined'||!('resultingClientId' in FetchEvent.prototype))return
  const ask=await new Promise(resolve=>{
    const ch=new MessageChannel()
    const end=value=>{clearTimeout(deadline);ch.port1.close();resolve(value)}
    const deadline=setTimeout(()=>end(null),4000)
    ch.port1.onmessage=e=>end(e.data)
    active.postMessage('version',[ch.port2])
  })
  if(!legacy.has(ask?.build)||ask.cache!==prefix+ask.build)return
  const initial={build:ask.build,digest:legacy.get(ask.build)}
  const previous=await readRelease(initial)
  await verifyCache(previous)
  await verifyCache(resident)
  // No promotion for a pinned build, a deep link, a callback or an
  // unrelated registration. Queries remain on the default (old) view.
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  if(!clients.some(c=>c.url===root||c.url===new URL('index.html',root).href))return
  const cache=await caches.open(sessions)
  await cache.put(marker,new Response(JSON.stringify(initial)))
  try{
    const proof=await cache.match(marker)
    if(!proof||await proof.text()!==JSON.stringify(initial)||self.registration.active!==active||
      active.state!=='activated'||self.registration.waiting!==waiting)throw Error('Handoff changed')
    // A single, content-addressed migration. Existing sessions never reload,
    // no clients are claimed and every new document is bound before delivery.
    prior=Promise.resolve(previous)
    assigned.clear()
    await self.skipWaiting()
  }catch{
    prior=undefined
    await cache.delete(marker)
  }
}
// Disk bindings outlive worker suspension. Bound the memory copy even if a
// long-lived game keeps the old controller active for many navigations.
function remember(id,view){
  if(assigned.size>=32)assigned.delete(assigned.keys().next().value)
  assigned.set(id,view)
  return view
}
const identity=view=>({build:view.build,cache:view.cache})
const keyFor=async id=>new URL('.view/'+await sha256(new Response(id)),root).href
let epoch=0,writers=0
async function bind(id,view,owner){
  if(!id||view===await defaultView())return
  epoch++;writers++
  try{
    const cache=await caches.open(sessions)
    const data={build:view.build,digest:view.files['version.json']}
    const headers={'X-Reserved':String(Date.now())}
    // Some engines only enumerate the top-level client. A dedicated map
    // worker is still protected for the whole life of its owning window.
    if(owner)headers['X-Owner']=(await keyFor(owner)).slice(-64)
    await cache.put(await keyFor(id),new Response(JSON.stringify(data),{headers}))
    remember(id,view)
  }finally{writers--}
}
async function readRelease({build,digest}){
  if(!/^[a-f0-9]{20}$/.test(build)||!/^[a-f0-9]{64}$/.test(digest))throw Error('Invalid build identity')
  const name=prefix+build
  if(!await caches.has(name))throw Error('Missing release')
  const cache=await caches.open(name)
  const response=await cache.match(new URL('version.json',root).href)
  if(!response?.ok||await sha256(response.clone())!==digest)throw Error('Changed release manifest')
  const release=await response.json()
  const approved=release.game==='GTAmo'||(release.game==='Macao Afterlight'&&legacy.get(build)===digest)
  if(release.build!==build||!approved||!release.files?.['index.html'])throw Error('Invalid release manifest')
  const files={...release.files,'version.json':digest}
  const mapping=new Map()
  for(const [file,hash] of Object.entries(files)){
    if(!/^(?:assets\/)?[\w-][\w.-]*$/.test(file)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid asset')
    mapping.set(new URL(file,root).href,file)
  }
  return {build,cache:name,files,paths:mapping}
}
async function viewFor(id){
  if(!frontDoor)return resident
  if(!id)return defaultView()
  if(assigned.has(id))return assigned.get(id)
  const base=await defaultView()
  if(!await caches.has(sessions))return remember(id,base)
  const record=await (await caches.open(sessions)).match(await keyFor(id))
  return remember(id,record?await readRelease(await record.json()):base)
}
async function validateNext(worker){
  const data=await new Promise((resolve,reject)=>{
    const ch=new MessageChannel()
    const timer=setTimeout(()=>{ch.port1.close();reject(Error('Worker unavailable'))},5000)
    ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)}
    worker.postMessage('installed-release',[ch.port2])
  })
  const view=await readRelease(data)
  await verifyCache(view)
  if(worker!==self.registration.waiting||worker.state!=='installed')throw Error('Superseded update')
  verified={worker,cache:view.cache}
  return view
}
async function verifyCache(view){
  const cache=await caches.open(view.cache)
  // The install is atomic. Recheck for eviction or corruption before routing
  // a new document, not just a matching script filename or a ready flag.
  const entries=[...view.paths]
  for(let i=0;i<entries.length;i+=2)await Promise.all(entries.slice(i,i+2).map(async([url,file])=>{
    const r=await cache.match(url)
    if(!r?.ok||await sha256(r)!==view.files[file])throw Error('Incomplete update')
  }))
}
let checking
function successor(){
  const worker=self.registration.waiting
  if(!frontDoor||!worker||worker.state!=='installed'||worker.scriptURL!==new URL('sw.js',root).href)return
  if(checking?.worker===worker)return checking.ready
  const ready=validateNext(worker).catch(()=>undefined).finally(()=>{
    if(checking?.worker===worker)checking=undefined
  })
  checking={worker,ready}
  return ready
}
async function respond(event,asset,landing){
  const base=await defaultView()
  let view=base
  if(landing){
    if(!new URL(event.request.url).search&&event.resultingClientId){
      const next=await successor()??resident
      if(next!==base){
        try{
          await bind(event.resultingClientId,next)
          view=next
        }catch{/* A full quota must not split a new document from its assets. */}
      }
    }
  }else{
    view=await viewFor(event.clientId)
    if(event.request.destination==='worker'&&view!==base){
      if(!event.resultingClientId)return Response.error()
      await bind(event.resultingClientId,view,event.clientId)
    }
  }
  if(!view.paths.has(asset))return Response.error()
  const cache=await caches.open(view.cache)
  const cached=await cache.match(asset)
  if(cached)return cached
  const result=await fetchChecked(asset,view)
  await cache.put(asset,result.clone())
  return result
}
// Collection runs only from the controlling worker's successful navigations.
// An absent or changing registry is never grounds for deleting cached data.
let collecting,verified
async function retire(){
  const reg=self.registration,waiting=reg.waiting,revision=epoch
  const stable=()=>!reg.installing&&reg.waiting===waiting&&!writers&&epoch===revision
  if(!stable()||waiting&&verified?.worker!==waiting)return
  const keep=new Set([current,(await defaultView()).cache])
  if(waiting)keep.add(verified.cache)
  const names=await caches.keys()
  const records=names.includes(sessions)?await caches.open(sessions):null
  const keys=records?await records.keys():[]
  const clients=await self.clients.matchAll({type:'all',includeUncontrolled:true})
  if(!stable()||!clients.some(c=>c.type==='window'&&gameWindow(new URL(c.url))))return
  const live=new Set(await Promise.all(clients.filter(c=>c.url.startsWith(root)).map(c=>keyFor(c.id))))
  const remove=[]
  for(const key of keys){
    if(key.url===marker)continue
    if(!key.url.startsWith(root+'.view/')||!/^[a-f0-9]{64}$/.test(key.url.slice((root+'.view/').length)))return
    const row=await records.match(key)
    if(!row?.ok)return
    const {build}=await row.json()
    if(!/^[a-f0-9]{20}$/.test(build))return
    const born=Number(row.headers.get('X-Reserved'))
    // A navigation and its worker can have an ID before clients.matchAll
    // includes them. Never evict an undecided or recently reserved client.
    if(!Number.isFinite(born)||born<=0||Date.now()-born<10000||
        live.has(key.url)||live.has(root+'.view/'+row.headers.get('X-Owner')))keep.add(prefix+build)
    else remove.push(key)
  }
  for(const key of remove){
    if(!stable())return
    await records.delete(key)
  }
  for(const name of names){
    if(!stable())return
    if(name.startsWith(prefix)&&/^[a-f0-9]{20}$/.test(name.slice(prefix.length))&&!keep.has(name))
      await caches.delete(name)
  }
}
function sweep(){
  if(!collecting)collecting=retire().catch(()=>{}).finally(()=>{collecting=undefined})
  return collecting
}
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||req.headers.has('Authorization')||req.headers.has('Range'))return
  const url=new URL(req.url)
  if(url.origin!==self.location.origin)return
  const landing=req.mode==='navigate'&&gameWindow(url)
  const asset=landing?new URL('index.html',root).href:url.href
  // New content-hashed chunks may not exist in the active worker's manifest.
  const chunk=frontDoor&&asset.startsWith(root)&&/^assets\/[\w-][\w.-]*$/.test(asset.slice(root.length))
  if(!paths.has(asset)&&!chunk)return
  const response=respond(event,asset,landing)
  event.respondWith(response)
  if(frontDoor&&landing)event.waitUntil?.(response.then(sweep,()=>{}))
})
// claim() applies to the whole registration. A late navigation must not
// take another version, a callback, or an unrelated window along with it.
// Keep only short-lived client IDs. Never persist URLs or message data.
const requests=new Map()
async function recover(sender,{stamp,children}){
  if(typeof stamp!=='string'||!/^[a-f0-9]{64}$/.test(stamp))return
  const cached=await (await caches.open(current)).match(new URL('index.html',root).href)
  if(!cached||!(await cached.text()).includes('<meta name="afterlight-release" content="'+stamp+'">'))return
  // claim() cannot take a window belonging to a more specific registration.
  // Only accept active, nested game scopes enumerated by the requesting page.
  const nested=Array.isArray(children)?children.filter(url=>typeof url==='string'&&url.startsWith(root)&&
     /^(?:play\/|(?:play\/)?[a-f0-9]{20}\/)$/.test(url.slice(root.length))):[]
  const now=Date.now()
  for(const [id,until] of requests)if(until<=now)requests.delete(id)
  requests.set(sender.id,now+6000)
  const controlled=new Set((await self.clients.matchAll({type:'window'})).map(c=>c.id))
  if(controlled.has(sender.id))return
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  let present=false
  for(const client of windows){
    if(!client.url.startsWith(root)||controlled.has(client.id))continue
    if(nested.some(prefix=>client.url.startsWith(prefix)))continue
    if(!gameWindow(new URL(client.url))||!(requests.get(client.id)>Date.now()))return
    if(client.id===sender.id)present=true
  }
  if(present)await self.clients.claim()
}
self.addEventListener('message',event=>{
  const answer=value=>event.ports[0]?.postMessage(value)
  if(event.data==='installed-release')return answer({build:BUILD,digest:FILES['version.json']})
  if(event.data==='version'){
    if(!frontDoor||!event.source?.id)return answer(identity(resident))
    return event.waitUntil(viewFor(event.source.id).then(view=>answer(identity(view))))
  }
  if(event.data==='menu-update'&&frontDoor&&event.source?.type==='window'&&event.source.id){
    const page=new URL(event.source.url)
    if(!gameWindow(page)||page.search||typeof FetchEvent==='undefined'||!('resultingClientId' in FetchEvent.prototype))return answer(null)
    return event.waitUntil(Promise.resolve(successor())
      .then(next=>answer(next?.build??null)).catch(()=>answer(null)))
  }
  if(event.data?.type!=='recover-control'||event.source?.type!=='window'||!event.source.id)return
  // A parent scope, third-party page or another release must not request takeover.
  const file=paths.get(event.data.script)
  if(!file||!/^assets\/index-[\w-]+\.js$/.test(file)||!gameWindow(new URL(event.source.url)))return
  event.waitUntil(recover(event.source,event.data))
})
