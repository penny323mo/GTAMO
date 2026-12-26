import {el} from './input.ts'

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
    const sync=async()=>{
      const active=navigator.serviceWorker.controller
      if(!active || active.scriptURL!==new URL('sw.js',document.baseURI).href)return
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
      show('ready','可離線遊玩 · '+result.build.slice(0,8))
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
    await navigator.serviceWorker.ready
    await sync()
  }catch{show('incomplete','離線檔案未齊，請保持連線')}
}
