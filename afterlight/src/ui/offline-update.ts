// Permanent entries may advance while older windows stay open. A pinned
// release under a build ID remains on its original set of assets.
// A running game, a picker, an open dialog and a hidden tab never reload.
export function followRelease(registration:ServiceWorkerRegistration|undefined,root:URL,build:string,notice:HTMLElement,
  probe?:(root:URL)=>Promise<string>){
  // A /latest/ tab uses the pinned worker for its assets, even after
  // Safari restores the tab. Re-enter the verified launcher on change,
  // never ask an immutable worker to replace itself.
  const game=root.pathname==='/GTAMO/play/'||root.pathname==='/GTAMO-play/game/play/'
  const launcher=registration?undefined:new URL(game?'../':'../latest/',root).href
  if(registration){
    if(!(root.pathname==='/'||root.pathname==='/GTAMO-play/'||root.pathname.endsWith('/play/'))||
      registration.scope!==root.href||
      (location.href!==root.href&&location.href!==new URL('index.html',root).href))return
  }else if(!probe||(!game&&!['/play/','/GTAMO-play/play/'].includes(root.pathname))||location.href!==launcher)return
  const home=document.getElementById('loading'),menu=document.getElementById('titleMenu')
  if(!home||!menu)return
  const key=(launcher?'gtamo.latest-update:':'gtamo.menu-update:')+root.pathname
  try{if(sessionStorage.getItem(key)===build)sessionStorage.removeItem(key)}catch{}
  const idle=()=>(!launcher||location.href===launcher)&&document.visibilityState==='visible'&&!home.hidden&&home.classList.contains('atTitle')&&
    !menu.hidden&&menu.getAttribute('aria-busy')==='false'&&!document.body.dataset.ready&&
    !document.querySelector('dialog[open]')
  notice.textContent='新版本已準備好，返回主選單會自動更新。'
  let checking=false,reloading=false,timer=0,confirmed:ServiceWorker|undefined
  let deferred:string|undefined
  async function check(){
    if(!registration)return
    const waiting=registration.waiting,active=navigator.serviceWorker.controller
    if(probe&&(!live||live===build))return
    if(checking||reloading||!waiting||waiting===confirmed||waiting.state!=='installed'||!active||!idle())return
    checking=true
    try{
      const next=await new Promise<unknown>(resolve=>{
        const ch=new MessageChannel()
        const end=(value:unknown)=>{clearTimeout(deadline);ch.port1.close();resolve(value)}
        const deadline=window.setTimeout(()=>end(null),15000)
        ch.port1.onmessage=e=>end(e.data)
        active.postMessage('menu-update',[ch.port2])
      })
      if(!idle()||waiting!==registration.waiting||active!==navigator.serviceWorker.controller)return
      if(probe&&(!navigator.onLine||!live||live!==next))return
      if(typeof next!=='string'||!/^[a-f0-9]{20}$/.test(next))return
      if(next===build){confirmed=waiting;notice.hidden=true;return}
      // A broken navigation or a browser missing resultingClientId may have
      // returned the old document. Never create a reload loop on that device.
      if(sessionStorage.getItem(key)===next){label('待更新');return}
      sessionStorage.setItem(key,next)
      reloading=true
      location.reload()
    }catch{/* A denied storage write leaves the current menu fully usable. */}
    finally{checking=false}
  }
  const status=document.getElementById('titleFresh')
  const label=(text:string)=>{if(status)status.textContent=text}
  let probing=false,generation=0,live:string|undefined,visible=false
  // A network receipt only nominates a target. The active worker still
  // independently verifies every cached byte and the successor's identity.
  async function refresh(){
    if(!probe||probing||!idle()||reloading)return
    if(!navigator.onLine){live=undefined;label('離線');return}
    const turn=++generation
    probing=true
    live=undefined
    label('核對中')
    try{
      const target=await probe(root)
      if(turn!==generation||!idle()||!navigator.onLine||reloading)return
      live=target
      if(target===build){
        label('')
        notice.hidden=true
        return
      }
      label('更新中')
      if(!registration){
        if(!launcher||sessionStorage.getItem(key)===target){deferred=target;label('待更新');return}
        sessionStorage.setItem(key,target)
        location.replace(launcher)
        reloading=true
        return
      }
      await check()
      if(turn===generation&&idle()&&!reloading&&!registration.installing)await registration.update()
      if(turn===generation&&idle()&&!reloading)await check()
    }catch{
      if(turn===generation){live=undefined;label(navigator.onLine?'待核對':'離線')}
    }finally{
      if(turn===generation){
        probing=false
        if(live&&live!==build&&idle()&&!reloading){
          clearTimeout(timer)
          timer=window.setTimeout(()=>watch(true),15000)
        }
      }
    }
  }
  function suspend(){
    generation++
    live=undefined
    probing=false
  }
  function watch(force=false){
    clearTimeout(timer)
    if(!idle()||reloading){
      visible=false
      suspend()
      return
    }
    if(probe&&(force||!visible))void refresh()
    else void check()
    visible=true
    // Only an idle, visible title screen polls. Retry a partial rollout
    // sooner, without polling in a match, an editor or a background tab.
    timer=window.setTimeout(()=>{
      if(!probe&&idle()&&navigator.onLine)void registration?.update().catch(()=>{})
      watch(true)
    },live&&live!==build?15000:90000)
  }
  function installing(){
    const worker=registration?.installing
    worker?.addEventListener('statechange',()=>{
      if(worker.state==='installed'){
        if(probing)void check()
        else watch(!!probe)
      }
      if(worker.state==='redundant'&&live&&live!==build)label('待更新')
    })
  }
  installing()
  registration?.addEventListener('updatefound',installing)
  const observer=new MutationObserver(()=>watch())
  observer.observe(menu,{attributes:true,attributeFilter:['hidden','aria-busy']})
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',()=>{
    // Never retry a failed navigation on a timer. A deliberate return
    // to this tab can retry once, using a new live receipt.
    if(deferred&&document.visibilityState==='hidden'){
      try{if(sessionStorage.getItem(key)===deferred)sessionStorage.removeItem(key)}catch{}
      deferred=undefined
    }
    watch(true)
  })
  window.addEventListener('pageshow',event=>watch(event?.persisted))
  window.addEventListener('offline',()=>{suspend();label('離線')})
  window.addEventListener('online',()=>{
    if(!probe&&idle())void registration?.update().catch(()=>{})
    watch(true)
  })
  watch()
}
