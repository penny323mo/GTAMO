import {followRelease} from './offline-update.ts'
import {probeLiveBuild} from './release-probe.ts'
import {el} from './input.ts'

const stamp=document.querySelector<HTMLMetaElement>('meta[name="afterlight-release"]')?.content

// A navigation can start before activation and finish after it. Bind the
// live game to the full cached document before attaching this registration.
async function attachControl(registration:ServiceWorkerRegistration,root:URL){
  const url=new URL('sw.js',root).href
  const local=()=>navigator.serviceWorker.controller?.scriptURL===url
  if(local())return
  // A component may already have read serviceWorker.ready while a parent
  // scope controlled this window. Follow this registration's own worker.
  const active=registration.active??registration.installing??registration.waiting
  if(registration.scope!==root.href||!active||active.scriptURL!==url)throw Error('Missing game worker')
  const children=(await navigator.serviceWorker.getRegistrations())
    .filter(r=>r.scope!==root.href&&r.scope.startsWith(root.href)&&r.active?.scriptURL===new URL('sw.js',r.scope).href)
    .map(r=>r.scope)
  await new Promise<void>((resolve,reject)=>{
    const sw=navigator.serviceWorker
    let timer:number|undefined
    function stop(){
      clearTimeout(timer)
      sw.removeEventListener('controllerchange',received)
      active?.removeEventListener('statechange',ask)
    }
    function received(){
      if(!local())return
      stop();resolve()
    }
    function ask(){
      if(local()){received();return}
      if(active?.state==='redundant'){stop();reject(Error('Game installation failed'));return}
      if(active?.state!=='activated'||timer!==undefined)return
      // Preloading the city may take time. The deadline is for the
      // handshake with an activated worker, not the network download.
      timer=window.setTimeout(()=>{stop();reject(Error('Uncontrolled offline page'))},6500)
      active.postMessage({type:'recover-control',script:import.meta.url,stamp,children})
    }
    sw.addEventListener('controllerchange',received)
    active.addEventListener('statechange',ask)
    ask()
  })
}

export async function enableOffline(){
  const status=el('offline')
  const show=(mode:string,text:string)=>{document.body.dataset.offline=mode;status.textContent=text}
  if(!import.meta.env.PROD){show('development','本機開發模式');return}
  if(!('serviceWorker'in navigator) || !window.isSecureContext){
    show('unavailable','此環境未能啟用離線模式')
    return
  }
  try{
    show('installing','準備離線檔案…')
    const root=new URL('./',document.baseURI)
    const existing=await navigator.serviceWorker.getRegistration(root.href)
    const haveLocal=existing?.scope===root.href && existing.active?.scriptURL===new URL('sw.js',root).href
    // Reuse the matching worker offline. Registration can cause an independent browser update request.
    const registration=!navigator.onLine && haveLocal?existing:
      await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    if(!navigator.onLine)window.addEventListener('online',()=>{void registration.update().catch(()=>{})},{once:true})
    // The first controllerchange both wakes attachControl and requests a sync.
    // Share that one in-flight cache read. A new controller or retry gets its own.
    const checking=new WeakMap<ServiceWorker,Promise<string|undefined>>()
    async function sync(){
      const active=navigator.serviceWorker.controller
      if(!active || active.scriptURL!==new URL('sw.js',document.baseURI).href)return
      const pending=checking.get(active)
      if(pending)return pending
      const task=verify(active).finally(()=>checking.delete(active))
      checking.set(active,task)
      return task
    }
    async function verify(active:ServiceWorker){
      const channel=new MessageChannel()
      const result=await new Promise<{build:string;cache:string}>((resolve,reject)=>{
        const timer=window.setTimeout(()=>reject(Error('Offline status timeout')),6500)
        channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)}
        active.postMessage('version',[channel.port2])
      })
      const version=await fetch('./version.json').then(r=>r.json())
      if(version.build!==result.build || !await caches.has(result.cache))throw Error('Version mismatch')
      const cache=await caches.open(result.cache)
      const ok=await Promise.all([...Object.keys(version.files),'version.json'].map(file=>cache.match(new URL(file,document.baseURI).href)))
      if(ok.some(r=>!r))throw Error('Incomplete offline build')
      const html=ok[Object.keys(version.files).indexOf('index.html')]
      if(!stamp||!html||!(await html.text()).includes('<meta name="afterlight-release" content="'+stamp+'">'))
        throw Error('The open document belongs to another release')
      // Use the active document's verified build. A worker waiting to install
      // can already have a different release at the same network URL.
      if(version.version!==import.meta.env.VITE_GAME_VERSION||!/^[a-f0-9]{20}$/.test(result.build))
        throw Error('Unexpected menu version')
      if(navigator.serviceWorker.controller!==active)return
      for(const id of ['titleVersion','pauseVersion']){
        const mark=el(id)
        mark.textContent='v'+version.version+' · '+result.build.slice(0,8)
        mark.title='GTAmo '+version.version+' · '+result.build
      }
      show('ready','可離線遊玩 · '+result.build.slice(0,8))
      return result.build
    }
    const offlineFail=()=>show('incomplete','離線檔案未齊，請保持連線')
    navigator.serviceWorker.addEventListener('controllerchange',()=>{void sync().catch(offlineFail)})
    function monitor(worker:ServiceWorker|null){
      if(!worker)return
      worker.addEventListener('statechange',()=>{
        if(worker.state==='redundant' && !navigator.serviceWorker.controller)offlineFail()
        if(worker.state==='installed' && navigator.serviceWorker.controller)el('upgrade').hidden=false
      })
    }
    monitor(registration.installing)
    registration.addEventListener('updatefound',()=>monitor(registration.installing))
    if(registration.waiting)el('upgrade').hidden=false
    await attachControl(registration,root)
    const build=await sync()
    if(build)followRelease(registration,root,build,el('upgrade'),probeLiveBuild)
  }catch{show('incomplete','離線檔案未齊，請保持連線')}
}
