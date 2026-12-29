// version.json without a query deliberately belongs to this window's
// offline snapshot. A unique key bypasses both that route and HTTP caches.
export async function probeLiveBuild(root:URL,get:typeof fetch=fetch){
  const url=new URL('version.json',root)
  url.searchParams.set('live',crypto.randomUUID())
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),4500)
  try{
    const r=await get(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:abort.signal})
    if(!r.ok||r.redirected)throw Error('No live release')
    const v=await r.json()
    if(v?.game!=='GTAmo'||typeof v.build!=='string'||!/^[a-f0-9]{20}$/.test(v.build)||
       !/^[0-9a-f]{64}$/.test(v.files?.['index.html']))throw Error('Invalid live release')
    return v.build as string
  }finally{clearTimeout(timer)}
}
