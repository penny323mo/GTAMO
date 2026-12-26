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
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||req.headers.has('Authorization')||req.headers.has('Range'))return
  const url=new URL(req.url)
  if(url.origin!==self.location.origin)return
  let asset=url.href
  if(req.mode==='navigate' && (url.href.split('?')[0]===root || url.pathname===new URL('index.html',root).pathname)){
    if(['code','access_token','token','error','token_hash'].some(k=>url.searchParams.has(k)))return
    asset=new URL('index.html',root).href
  }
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
self.addEventListener('message',event=>{
  if(event.data==='version')event.ports[0]?.postMessage({build:BUILD,cache:current})
})
