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

type Asset={dispose():void}

// Until the street is constructed a completed task may have a failed sibling.
// Own its result immediately, even if it arrives after cancellation. Once Game
// takes over, its own dispose is the only path that releases those resources.
export function launchAssets(){
  const controller=new AbortController(),{signal}=controller
  const owned=new Set<Asset>()
  function release(item:Asset){
    try{item.dispose()}catch(error){console.error(error)}
  }
  function keep<T extends Asset>(item:T):T{
    if(signal.aborted){release(item);throw signal.reason}
    owned.add(item)
    return item
  }
  function transfer(game:Asset){
    owned.clear()
    keep(game)
  }
  function dispose(reason?:unknown){
    if(signal.aborted)return
    controller.abort(reason)
    for(const item of [...owned].reverse())release(item)
    owned.clear()
  }
  async function run(start:()=>Promise<void>){
    signal.throwIfAborted()
    let stop:()=>void
    try{
      // The map can fail after its initial ready message while the remaining
      // assets are still loading. Surface this immediately, even on a hung GLB.
      await new Promise<void>((resolve,reject)=>{
        stop=()=>reject(signal.reason)
        signal.addEventListener('abort',stop)
        start().then(resolve,reject)
      })
    }catch(error){
      dispose(error)
      throw error
    }finally{signal.removeEventListener('abort',stop!)}
  }
  return {signal,keep,transfer,dispose,run}
}
