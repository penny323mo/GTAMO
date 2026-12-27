// WebKit may reject an in-flight GLB after beforeunload but before pagehide.
// Only watch while loading. Never prevent navigation, mute ordinary failures,
// or strand a document whose navigation was cancelled or restored from BFCache.
export function watchStartup(start:Promise<void>,report:(e:unknown)=>void,page:Window=window){
  const lifetime=new AbortController(),{signal}=lifetime
  let leaving:number|undefined,suspended=false,retry:(()=>void)|undefined
  function reset(){
    if(leaving!==undefined)page.clearTimeout(leaving)
    leaving=undefined
  }
  function finish(){
    reset();lifetime.abort();retry=undefined
  }
  function resume(){
    reset();suspended=false;retry?.()
  }
  page.addEventListener('beforeunload',()=>{
    reset()
    leaving=page.setTimeout(resume,1800)
  },{signal})
  page.addEventListener('pagehide',e=>{
    if(!e.persisted){finish();return}
    reset();suspended=true
  },{signal})
  page.addEventListener('pageshow',e=>{if(e.persisted)resume()},{signal})
  void start.then(finish,e=>{
    if(signal.aborted)return
    const interrupted=e instanceof TypeError&&['Load failed','Failed to fetch'].includes(e.message)||
      e instanceof DOMException&&e.name==='AbortError'
    const show=()=>{finish();report(e)}
    if(interrupted&&(suspended||leaving!==undefined))retry=show
    else show()
  })
}
