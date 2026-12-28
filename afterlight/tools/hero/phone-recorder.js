// Paste this entire expression once in the authorised test page's Web Inspector.
// Assign its return value to an Inspector variable. Call .stop() for the report.
(() => {
  'use strict'
  const find=selector=>document.querySelector(selector)
  const node=find('#diagnostics'),pause=find('#pause'),hud=find('#hud')
  if(!node||!find('#world')||!find('#pad')||!find('#touch .use'))
    throw Error('Open the game with diagnostics enabled before recording.')
  const now=()=>performance.now(),started=now()
  const cap=12000,segments=[],remove=[]
  const round=n=>Math.round(n*10000)/10000
  let focused=document.hasFocus(),reason=null,invalid=0,frameCount=0,rafCount=0,request
  let part,prev,origin,first,drag={},board,standing
  function listen(target,type,fn){
    const options={capture:true,passive:true}
    target.addEventListener(type,fn,options)
    remove.push(()=>target.removeEventListener(type,fn,options))
  }
  function gaps(values){
    const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length
    const at=p=>n?round(sorted[Math.ceil(n*p)-1]):null
    const over=threshold=>sorted.filter(v=>v>threshold).length
    return {n,p50Ms:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:at(1),
      over50:over(50),over100:over(100),over200:over(200)}
  }
  function end(cause){
    if(!part)return
    part.end=cause
    for(const event of [part.walk,part.orbit,part.board,part.still]){
      if(event?.status==='pending')event.status='interrupted'
    }
    part=prev=origin=first=board=standing=undefined
    drag={}
  }
  function finish(cause){
    if(reason)return
    reason=cause
    end(cause)
    observer.disconnect()
    cancelAnimationFrame(request)
    for(const off of remove.splice(0))off()
  }
  function active(ms){
    if(reason)return false
    if(ms-started>=90000){finish('time');return false}
    if(document.hidden||document.visibilityState!=='visible'){end('hidden');return false}
    if(!focused){end('blur');return false}
    if(pause?.hidden===false||pause?.open||hud?.hidden||document.body?.dataset.ready!=='yes'){end('pause');return false}
    return true
  }
  function tick(){
    const ms=now()
    if(active(ms)&&part){
      if(origin!==undefined)part.raf.push(ms-origin)
      origin=ms
      if(++rafCount>=cap)finish('samples')
    }
    if(!reason)request=requestAnimationFrame(tick)
  }
  function touch(e){
    if(!part||!e.isTrusted||e.pointerType!=='touch')return
    const ms=now()
    if(!active(ms))return
    const id=e.pointerId,down=e.type==='pointerdown'
    const pending=()=>({status:'pending',ms:null})
    if(down){
      if(!prev.foot)return
      if(!part.board&&prev.canBoard&&e.target.closest?.('#touch .use')){
        part.board=pending()
        board={id,ms}
        return
      }
      const kind=e.target.closest?.('#pad')?'walk':e.target.closest?.('#world')?'orbit':null
      if(kind&&!part[kind]&&!drag[kind])drag[kind]={id,x:e.clientX,y:e.clientY}
      return
    }
    const cancel=e.type==='pointercancel'
    if(cancel&&board?.id===id){part.board.status='cancelled';board=undefined}
    for(const kind of ['walk','orbit']){
      const finger=drag[kind]
      if(!finger||finger.id!==id)continue
      if(e.type==='pointermove'){
        const delta=kind==='walk'?finger.y-e.clientY:Math.abs(e.clientX-finger.x)
        if(!part[kind]&&delta>8&&prev.foot){
          finger.base=prev
          finger.ms=ms
          part[kind]=pending()
        }
      }else{
        if(part[kind]?.status==='pending')part[kind].status=cancel?'cancelled':'released'
        delete drag[kind]
      }
    }
  }
  function compare(sample,ms,continuous){
    const s=part
    for(const kind of ['walk','orbit']){
      const f=drag[kind],b=f?.base
      if(!b)continue
      const d=sample.yaw-b.yaw
      const hit=kind==='walk'?sample.speed>.1&&Math.hypot(sample.x-b.x,sample.z-b.z)>.005:
        Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))>.025&&
        Math.hypot(sample.camera[0]-b.camera[0],sample.camera[2]-b.camera[2])>.02
      if(!continuous||!sample.foot||ms-f.ms>5000)s[kind].status='interrupted'
      else if(hit)s[kind]={ms:round(ms-f.ms),status:'observed'}
      else continue
      delete drag[kind]
    }
    if(board){
      if(!continuous||ms-board.ms>5000||(!sample.foot&&!sample.car))s.board.status='interrupted'
      else if(prev.foot&&sample.car)s.board={ms:round(ms-board.ms),status:'observed'}
      if(s.board.status!=='pending')board=undefined
    }
    if(s.board?.status!=='observed'||(s.still&&s.still.status!=='pending'))return
    if(!sample.car||!continuous||Math.abs(sample.speed)>=.01||standing&&
       (sample.busy||Math.hypot(sample.x-first.x,sample.z-first.z)>1e-6)){
      if(s.still)s.still.status='interrupted'
      else s.still={status:'interrupted',samples:0}
      return
    }
    if(sample.busy)return
    if(!standing){
      first=sample
      standing=s.still={status:'pending',durationMs:0,samples:0,maxStepM:null,upwardJumps:0,unsafe:0,maxIntervalMs:null}
    }else{
      const [x,y,z]=sample.camera,[a,b,c]=prev.camera
      standing.maxStepM=Math.max(standing.maxStepM??0,Math.hypot(x-a,y-b,z-c))
      standing.maxIntervalMs=Math.max(standing.maxIntervalMs??0,ms-prev.ms)
      if(y-b>.5)standing.upwardJumps++
    }
    standing.durationMs=round(ms-first.ms)
    standing.samples++
    if(!sample.safe)standing.unsafe++
    if(standing.durationMs>=3500)standing.status='observed'
  }
  function sample(){
    const ms=now()
    if(!active(ms))return
    const raw=node.textContent
    if(!raw){end('empty');return}
    let d
    if(raw.length<=65536)try{d=JSON.parse(raw)}catch{/* Never retain input text or parse messages. */}
    if(!d||!Number.isSafeInteger(d.frame)||!Array.isArray(d.camera)||d.camera.length!==3||
       ![d.x,d.z,d.speed,d.yaw,...d.camera].every(Number.isFinite)||typeof d.safeCamera!=='boolean'){
      invalid++;end('invalid');return
    }
    if(d.mode!=='street'||!d.streetPlay){end('mode');return}
    if(prev?.frame===d.frame)return
    if(!part){
      if(segments.length>=24){finish('segments');return}
      part={raf:[],draws:[],startMs:round(ms-started),discontinuities:0,walk:null,orbit:null,
        board:null,still:null,backend:['WebGL2','WebGPU'].includes(d.backend)?d.backend:null}
      segments.push(part)
    }
    const busy=!!d.streetPlay.doorMotion||d.boarding!==undefined||d.disembark!==undefined
    const next={ms,frame:d.frame,x:d.x,z:d.z,yaw:d.yaw,speed:d.speed,camera:d.camera,safe:d.safeCamera,
      car:d.drive==='car',foot:d.drive===null,busy,canBoard:!busy&&d.streetPlay.action==='board'}
    if(prev){
      const continuous=next.frame===prev.frame+1
      if(!continuous)part.discontinuities++
      part.draws.push(ms-prev.ms)
      compare(next,ms,continuous)
    }
    prev=next
    if(++frameCount>=cap)finish('samples')
  }
  const observer=new MutationObserver(sample)
  observer.observe(node,{childList:true})
  listen(document,'visibilitychange',()=>{if(document.hidden||document.visibilityState!=='visible')end('hidden')})
  listen(window,'blur',e=>{if(!e.target||e.target===window){focused=false;end('blur')}})
  listen(window,'focus',e=>{if(!e.target||e.target===window)focused=true})
  listen(window,'pagehide',()=>finish('pagehide'))
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])listen(document,type,touch)
  sample()
  if(!reason)request=requestAnimationFrame(tick)
  return Object.freeze({
    stop(){
      finish('manual')
      return {physicalDevice:null,reason,invalid,segments:segments.map(s=>({
        ...s,raf:gaps(s.raf),draws:gaps(s.draws),
        walk:s.walk&&{...s.walk},orbit:s.orbit&&{...s.orbit},board:s.board&&{...s.board},
        still:s.still&&{...s.still,maxStepM:s.still.maxStepM==null?null:Number(s.still.maxStepM.toPrecision(12))}
      }))}
    }
  })
})()
