// Build-specific worker. Do not take over a running older game.
const root=self.registration.scope
const prefix='macao-afterlight:'+new URL(root).pathname+':'
const current=prefix+BUILD
const paths=new Map(Object.keys(FILES).map(file=>[new URL(file,root).href,file]))
const sha256=async response=>{
  const sum=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
  return Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('')
}
async function fetchChecked(url){
  const response=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'})
  if(!response.ok || response.type==='opaque' || !paths.has(url))throw Error('Cannot cache '+url)
  if(await sha256(response.clone())!==FILES[paths.get(url)])throw Error('Wrong asset '+paths.get(url))
  return response
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(current)
  try{
    // Bound the number of concurrent buffers for mobile Safari.
    const entries=[...paths.keys()]
    for(let i=0;i<entries.length;i+=2)await Promise.all(entries.slice(i,i+2).map(async url=>{
      const result=await fetchChecked(url)
      await cache.put(url,result)
    }))
  }catch(error){await caches.delete(current);throw error}
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys()){
    if(k.startsWith(prefix)&&k!==current && /^[0-9a-f]{20}$/.test(k.slice(prefix.length)))await caches.delete(k)
  }
  // A first activation can coincide with an older, unclaimed response.
  // Attach only on request from the document, never on activation alone.
})()))
function gameWindow(url){
  return url.origin===self.location.origin &&
    (url.pathname===new URL(root).pathname||url.pathname===new URL('index.html',root).pathname) &&
    !['code','access_token','token','error','token_hash'].some(k=>url.searchParams.has(k))
}
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||req.headers.has('Authorization')||req.headers.has('Range'))return
  const url=new URL(req.url)
  if(url.origin!==self.location.origin)return
  let asset=url.href
  if(req.mode==='navigate' && gameWindow(url))asset=new URL('index.html',root).href
  if(!paths.has(asset))return
  event.respondWith((async()=>{
    const cache=await caches.open(current)
    const cached=await cache.match(asset)
    if(cached)return cached
    const result=await fetchChecked(asset)
    await cache.put(asset,result.clone())
    return result
  })())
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
  if(event.data==='version')event.ports[0]?.postMessage({build:BUILD,cache:current})
  if(event.data?.type!=='recover-control'||event.source?.type!=='window'||!event.source.id)return
  // A parent scope, third-party page or another release must not request takeover.
  const file=paths.get(event.data.script)
  if(!file||!/^assets\/index-[\w-]+\.js$/.test(file)||!gameWindow(new URL(event.source.url)))return
  event.waitUntil(recover(event.source,event.data))
})
