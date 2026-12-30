// ENGINE=chromium|webkit [RECORD=1] node tools/hero/street-controls.mjs DIST NEW_OUTPUT kick|strike|drive|crash|walk|camera|fight|road|coast|journey|endurance|transfer|chain|continuity|shuttle|brake|grounding|circuit|parklook|cast|bin|crate|interrupt|median|replay|rearcombo|jog|pivot|stopguard|landings|relaunch
// Public inputs and read-only diagnostics. Fresh profile, real clock, no player or NPC placement.
import {chromium,webkit} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {host} from '../static.mjs'
import {serviceDriver} from './service-driver.mjs'
import {recording,closePage} from './street-video.mjs'
import {enterGame} from './enter-game.mjs'
import {countUploads} from './count-uploads.mjs'

const [dist,out,action]=process.argv.slice(2),engine=process.env.ENGINE??'chromium'
assert.ok(dist&&out&&['kick','strike','drive','crash','walk','camera','fight','road','coast','journey','endurance','transfer','chain','continuity','shuttle','brake','grounding','circuit','parklook','cast','bin','crate','interrupt','median','replay','rearcombo','jog','pivot','stopguard','landings','relaunch'].includes(action))
assert.ok(['chromium','webkit'].includes(engine))
const sha=b=>createHash('sha256').update(b).digest('hex')
const raw=await readFile(join(dist,'version.json')),{build,game,files}=JSON.parse(raw)
assert.equal(game,'GTAmo')
for(const [file,hash] of Object.entries(files)){
  assert.match(file,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,file))),hash)
}
const viewport={width:951,height:585},errors=[]
const report={build,manifest:sha(raw),engine,action,physicalDevice:false,viewport,
  controls:engine==='chromium'?'simulated multitouch':'mouse hold plus keyboard',errors,complete:false,
  script:sha(await readFile(new URL(import.meta.url))),started:new Date().toISOString()}
await mkdir(out)
const local=await host(dist,'/GTAMO-play/play/')
let browser,p,cdp,watch
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),degree=180/Math.PI
function observe(){
  const log={frames:[],inputs:[]},el=document.querySelector('#diagnostics')
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','keydown','keyup']){
    document.addEventListener(type,e=>{
      if(e.repeat)return
      const b=e.target.closest?.('button,#pad,#world'),d=log.frames.at(-1)
      log.inputs.push({type,ms:performance.now(),frame:d?.frame,age:d?.age,gear:d?.gear,direction:d?.direction,control:e.code||b?.dataset.key||b?.id,
        trusted:e.isTrusted,id:e.pointerId,pointer:e.pointerType,x:e.clientX,y:e.clientY})
    },{capture:true,passive:true})
  }
  function sample(){
    if(!el.textContent)return
    const d=JSON.parse(el.textContent)
    if(!d.streetPlay||log.frames.at(-1)?.frame===d.frame)return
    const {doorFrame,blood,exchange,locomotion,dynamics,orbit,fieldOfView,draws,triangles,geo,textures,figure,x,y,z,age,frame,speed,yaw,heading,modelYaw,camera,target,drive,backend,safeCamera,action,boarding,streetPlay:s,contact:c}=d
    const {other,impact,pose,stage,hp,targetHp,fight,near,curb,doorMotion}=s
    log.frames.push({doorFrame,blood,exchange,locomotion,dynamics,orbit,fieldOfView,draws,triangles,geo,textures,figure,modelYaw,camera,target,zone:d.zoneId,retained:d.retained,disembark:d.disembark,frame,age,ms:performance.now(),x,y,z,speed,yaw,heading,drive,backend,safeCamera,action,boarding,
      other,impact,pose,stage,hp,targetHp,fight,near,curb,doorMotion,canCounter:s.canCounter,
      held:s.held,thrown:s.thrown,aiming:s.aiming,props:s.held||s.thrown?s.props:undefined,hint:s.hint,hostiles:s.hostiles,hud:s.action,hero:c?.heroYaw,gap:(c?.kick??c?.surface)?.gap,
      bearing:Math.atan2(target[0]-camera[0],target[2]-camera[2]),gear:document.querySelector('#gear')?.textContent,
      direction:drive?(speed>0?'forward':speed<0?'reverse':'stopped'):undefined,
      damage:d.service?.damage,impacts:d.life?.impacts,
      condition:document.querySelector('#bodywork')?.textContent,stick:document.querySelector('#stick').style.transform})
  }
  new MutationObserver(sample).observe(el,{childList:true})
  sample()
  return log
}
// Transferring tens of thousands of nested objects in one inspector task can
// stop the measured page for several frames. Take one immutable cut, then
// serialize it in small batches. A drain leaves the newest frame available to
// the input controller and only discards records after the copy is verified.
async function readTrace(drain=false){
 const batch=await watch.evaluateHandle((w,drain)=>({
   frames:w.frames.slice(0,drain?-1:undefined),inputs:w.inputs.slice()
 }),drain)
 try{
   const count=await batch.evaluate(b=>({frames:b.frames.length,inputs:b.inputs.length}))
   const out={frames:[],inputs:[]}
   for(const key of ['frames','inputs']){
     for(let i=0;i<count[key];i+=96){
       const json=await batch.evaluate((b,{key,i})=>JSON.stringify(b[key].slice(i,i+96)),{key,i})
       out[key].push(...JSON.parse(json))
     }
     assert.equal(out[key].length,count[key])
   }
   if(drain)await watch.evaluate((w,count)=>{
     w.frames.splice(0,count.frames)
     w.inputs.splice(0,count.inputs)
   },count)
   return out
 }finally{await batch.dispose()}
}
async function wait(fn,arg,ms=8000){
  const ref=await p.waitForFunction(fn,{watch,arg},{timeout:ms})
  const value=await ref.jsonValue();await ref.dispose()
  return value
}
const last=()=>watch.evaluate(w=>w.frames.at(-1))
async function point(selector,dx=0,dy=0){
  return p.locator(selector).evaluate((b,{dx,dy})=>{
    const r=b.getBoundingClientRect(),x=r.left+r.width*(.5+dx),y=r.top+r.height*(.5+dy)
    if(b.disabled||r.width<44||r.height<44||!b.contains(document.elementFromPoint(x,y)))throw Error('Unavailable '+b.id)
    return {x,y}
  },{dx,dy})
}
const touch=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,i)=>({...q,id:i+1}))})
async function start(pt){
  if(cdp)return touch('touchStart',pt)
  await p.mouse.move(pt.x,pt.y)
  await p.mouse.down()
}
const release=()=>cdp?touch('touchEnd'):p.mouse.up()
async function walk(dx,dy,fn,arg){
  await start(await point('#pad',dx,dy))
  try{return await wait(fn,arg)}
  finally{await release()}
}
async function photo(name){await p.screenshot({path:join(out,name+'.png')})}
async function rear(){
  const near=await walk(.057,-.37,({watch})=>{
    const d=watch.frames.at(-1),n=d.other
    return d.fight&&n?.visible&&n.x<d.x-.69&&n.gap<1.49&&d
  })
  console.log('approach',near.age,near.x,near.z,near.other)
  const selector=action==='kick'?'#touch .kick':'#touch .attack'
  const [stick,button]=await Promise.all([point('#pad',0,.37),point(selector)])
  const before=await last(),n=before.other
  report.before=before
  assert.ok(n&&n.id===near.other.id)
  const target=Math.atan2(n.x-before.x,n.z-before.z)
  report.behind=Math.abs(wrap(target-before.yaw))*degree
  assert.ok(report.behind>140,'target is not behind the player')
  if(cdp){
    await touch('touchStart',stick)
    try{await touch('touchStart',stick,button)}
    finally{await release()}
  }else{
    await start(stick)
    try{await p.keyboard.press(action==='kick'?'g':'f')}
    finally{await release()}
  }
  await wait(({watch,arg})=>watch.frames.find(d=>d.frame>arg&&d.stage==='active'),before.frame,2800)
  await photo('active')
  await wait(({watch,arg})=>watch.frames.at(-1).age>=arg+.9,before.age)
  const {frames,inputs}=await readTrace()
  const strike=frames.filter(d=>d.frame>before.frame&&d.pose===action&&d.stage==='active')
  const hit=strike.find(d=>d.impact?.id===n.id&&d.impact.kind===action)
  report.active=strike.map(d=>[d.frame,d.pose,d.targetHp,d.impact?.id,d.gap,d.hero,d.yaw])
  report.hit=hit
  report.exchange=frames.at(-1).exchange
  if(process.env.COMBAT){
    const {status,samples}=report.exchange
    const take=action==='strike'?'jab':'knockback'
    assert.equal(status[take],process.env.COMBAT)
    const count=Object.entries(samples).find(([name])=>name.includes(action==='strike'?'JabLeft':'Hit_knockback'))?.[1].count??0
    console.log('capture',take,status[take],count)
    assert.equal(count>0,process.env.COMBAT==='enabled')
  }
  const keys=inputs.filter(i=>i.frame>=before.frame&&i.type.endsWith('down'))
  assert.ok(keys.every(i=>i.trusted)&&keys.some(i=>i.control==='pad')&&keys.some(i=>i.control===(action==='kick'?'KeyG':'KeyF')))
  assert.ok(hit,'no rear impact on the original pedestrian')
  assert.ok(hit.other?.id===n.id&&hit.targetHp===(action==='kick'?38:46))
  assert.ok(Math.abs(wrap(hit.hero-Math.atan2(hit.other.x-hit.x,hit.other.z-hit.z)))<.17)
  assert.ok(strike.some(d=>d.gap!=null&&d.gap<(action==='kick'?.022:.06)),'no mesh contact')
  assert.ok(strike.every(d=>Math.abs(wrap(d.yaw-before.yaw))<1e-5))
  console.log('rear hit',report.behind,hit.frame,hit.targetHp,hit.gap)
}
// Walk and release the thumb on Rua de Roma. Press guard or jab as the
// second shoe comes down. The sole timing signal is the displayed take.
async function stopGuard(){
  assert.ok(cdp,'stopguard requires Chromium touch')
  const cuts=report.stopGuard=[],origin=await last()
  for(let i=0;i<12;i++){
    const button=i===3||i===7||i===11?'attack':'guard'
    const from=await last(),pad=await point('#pad',0,i%2?.34:-.34)
    await start(pad)
    try{await keep(i%4<2?1.60:1.88)}finally{await release()}
    const pt=await point('#touch .'+button)
    const stop=await wait(({watch,arg})=>{
      const d=watch.frames.at(-1),l=d.locomotion
      return d.frame>arg.frame&&l.clip==='CMUStopWalk'&&l.progress>=arg.at&&d
    },{frame:from.frame,at:i%3===0?.60:.55},1900)
    await start(pt)
    let entry
    try{
      entry=await wait(({watch,arg})=>watch.frames.find(f=>f.frame>arg.frame&&f.pose===arg.pose),
        {frame:stop.frame,pose:button==='guard'?'guard':'strike'},1200)
      if(button==='guard')await keep(.39)
    }finally{await release()}
    const end=await keep(button==='guard'?.35:.91)
    cuts.push({button,from:from.frame,to:end.frame,stop:stop.frame,progress:stop.locomotion.progress,
      entry:entry.frame,metres:Math.hypot(end.x-from.x,end.z-from.z)})
  }
  const {frames,inputs}=await readTrace()
  const seconds=frames.at(-1).age-origin.age
  const before=cuts.map(c=>frames.findLast(d=>d.frame<c.entry&&d.locomotion.clip==='CMUStopWalk')?.locomotion.progress)
  console.log({seconds,before,trust:inputs.every(e=>e.trusted),cuts:cuts.length})
  assert.ok(seconds>=30&&inputs.every(e=>e.trusted&&e.pointer==='touch'))
  assert.ok(cuts.every(c=>c.metres>.5&&c.entry-c.stop<7))
  assert.ok(before.every(p=>p>.55&&p<.86),'missed the incoming foot')
}
async function rearCombo(){
  assert.ok(cdp,'rearcombo requires Chromium touch')
  // Block the first Roma walker's path until they pause to browse. Step
  // away along the opposite ray, turning both the free view and the body.
  const near=await walk(.057,-.37,({watch})=>{
    const d=watch.frames.at(-1),n=d.other
    return d.fight&&n?.visible&&n.x>d.x&&n.gap<1.12&&d
  })
  const stopped=await keep(1.62),n=stopped.other
  assert.ok(n?.id===near.other.id&&n.gap<.81)
  const toward=d=>Math.atan2(d.other.x-d.x,d.other.z-d.z)
  report.orbit=await dragOrbit((wrap(toward(stopped)+Math.PI-stopped.bearing)+2*Math.PI)%(2*Math.PI)/.006,6)
  await walk(0,-.115,({watch,arg})=>{
    const d=watch.frames.at(-1)
    return d.other?.id===arg&&d.other.gap>=1.04&&d
  },n.id,1800)
  const before=report.before=await keep(.23)
  const rear=report.rearCombo={id:n.id,view:Math.abs(wrap(toward(before)-before.yaw))*degree,
    body:Math.abs(wrap(toward(before)-before.heading))*degree,stopped:stopped.frame}
  assert.ok(before.other.id===n.id&&before.other.gap<1.32&&rear.view>145&&rear.body>145)
  const [stick,fist,kick]=await Promise.all([stickWorld(n.x-before.x,n.z-before.z,.22),
    point('#touch .attack'),point('#touch .kick')])
  const tap=async pt=>{await start(pt);await release()}
  await tap(stick)
  await tap(fist)
  // Each neutral button is sent once in recovery, with no stick or look.
  const recovery=kind=>wait(({watch,arg})=>{
    const d=watch.frames.at(-1)
    return d.pose===arg&&d.stage==='recovery'&&d
  },kind,2200)
  await recovery('strike')
  await tap(kick)
  await recovery('kick')
  await tap(fist)
  await keep(.88)
  const {frames,inputs}=await readTrace()
  const events=inputs.filter(e=>e.frame>=before.frame)
  const edges=events.filter(e=>e.type==='pointerdown'||e.type==='pointerup')
  rear.inputs=edges
  assert.deepEqual(edges.map(e=>e.control+':'+e.type),['pad','KeyF','KeyG','KeyF'].flatMap(k=>[k+':pointerdown',k+':pointerup']))
  assert.ok(events.every(e=>e.trusted&&e.pointer==='touch'&&e.type!=='pointercancel'))
  rear.liftMs=edges[2].ms-edges[1].ms
  assert.ok(rear.liftMs>=0&&rear.liftMs<=145&&edges[4].ms-edges[1].ms>145)
  const samples=frames.filter(d=>d.frame>=before.frame)
  const hits=rear.hits=[]
  for(let i=1;i<samples.length;i++){
    const d=samples[i],a=samples[i-1]
    if(!(a.targetHp>d.targetHp))continue
    hits.push({frame:d.frame,age:d.age,pose:d.pose,stage:d.stage,hp:[a.targetHp,d.targetHp],impact:d.impact,
      range:d.other?.gap,gap:d.gap,hero:d.hero,yaw:d.yaw})
    assert.ok(a.other?.id===n.id&&d.other?.id===n.id&&d.stage==='active'&&d.impact?.id===n.id)
    assert.ok(d.impact.kind===d.pose&&d.impact.damage===a.targetHp-d.targetHp&&d.impact.chain===hits.length)
    assert.ok(Math.abs(wrap(d.hero-toward(d)))<.17)
  }
  assert.deepEqual(hits.map(h=>[h.pose,...h.hp]),[['strike',60,46],['kick',46,24],['strike',24,10]])
  assert.ok(samples.filter(d=>d.frame<=hits[2].frame).every(d=>Math.abs(wrap(d.yaw-before.yaw))<1e-5))
  const parked=frames.filter(d=>d.frame>=stopped.frame&&d.frame<=hits[0].frame)
  assert.ok(parked.every(d=>d.other?.id===n.id&&Math.hypot(d.other.x-n.x,d.other.z-n.z)<.005))
  console.log('rear combo',JSON.stringify(rear))
}
async function driving(){
  const stopped=()=>wait(({watch})=>{const d=watch.frames.at(-1);return d.speed===0&&d})
  const holdFor=(age)=>wait(({watch,arg})=>{const d=watch.frames.at(-1);return d.age>=arg&&d},age,18000)
  await walk(0,-.37,({watch})=>watch.frames.at(-1).x>33.55)
  await stopped()
  await walk(.37,0,({watch})=>watch.frames.at(-1).z> -6.7)
  const door=await stopped()
  assert.equal(door.near,'bay-6601')
  if(action==='camera')report.walkLook=await dragOrbit(501,Number(process.env.PACE||4))
  await p.locator('#touch .use').tap()
  const ready=await wait(({watch})=>{const d=watch.frames.at(-1);return d.drive==='car'&&!d.doorMotion&&d})
  assert.equal(ready.curb,6601)
  report.board=ready
  if(process.env.VEHICLE)assert.equal(ready.dynamics?.model,process.env.VEHICLE)
  if(action==='camera'){
    const rest=await holdFor(ready.age+.7)
    report.follow=rest
    report.carLook=await dragOrbit(465,20)
    const end=(await last()).age
    report.hold=await holdFor(end+.47)
    report.ret=await holdFor(end+2.4)
    const peak=Math.abs(report.carLook.observed),error=Math.abs(wrap(report.ret.heading-report.ret.bearing))*degree
    console.log('vehicle',peak,error,report.ret.safeCamera)
    assert.ok(peak>86&&error<2.5&&report.ret.safeCamera,'no deliberate orbit and return')
    return
  }
  const pilot=serviceDriver(),held=new Set()
  async function press(keys){
    for(const k of [...held])if(!keys.has(k)){await p.keyboard.up(k);held.delete(k)}
    for(const k of keys)if(!held.has(k)){await p.keyboard.down(k);held.add(k)}
  }
  try{
    let d=ready
    if(action==='crash'&&process.env.RUNOUT==='1'&&process.env.YIELD_UNTIL){
      const depart=Number(process.env.YIELD_UNTIL)
      assert.ok(Number.isFinite(depart)&&depart>ready.age&&depart<60)
      d=await untilAge(depart,65000)
    }
    while(d.x<52){
      assert.ok(d.age<(process.env.RUNOUT==='1'&&process.env.YIELD_UNTIL?Number(process.env.YIELD_UNTIL)+18:31),'stuck pulling out')
      await press(pilot(d))
      d=await holdFor(d.age+.065)
    }
  }finally{await press(new Set())}
  report.straight=await last()
  console.log('aligned',report.straight.age,report.straight.x,report.straight.z,report.straight.heading)
  // The old approach grazes the van at 52 km/h in the touring car. For
  // the separate total-loss case take the through lane and use the full
  // length of the block. The original short approach remains reproducible.
  if(action==='crash'&&process.env.RUNOUT==='1'){
    const thumb=await roadThumbs(),power=new Set(['w'])
    // On the longer route clear the line of parked vans and aim for the
    // static post. Do not silently count a traffic or pedestrian contact.
    const post=process.env.POST_IMPACT==='1',look=post?9:7
    let prev=report.straight,d=prev
    try{
      while(d.x<(post?127:102)){
        assert.ok(d.damage===0&&d.age-report.straight.age<10,'collision before the through lane')
        const rate=wrap(d.heading-prev.heading)/Math.max(1/60,d.age-prev.age)
        const u=Math.max(0,Math.min(1,(d.x+look-85)/28))
        const aim=post?-1.72+2.76*u*u*(3-2*u):-1.72
        await thumb.set(power,wrap(Math.atan2(look,aim-d.z)-d.heading)-rate*.12,look,d.speed)
        prev=d
        d=await holdFor(d.age+.063)
      }
    }finally{await thumb.end()}
    report.runout=d
    console.log('runout',d.age,d.speed,d.x,d.z,d.heading)
  }
  const [gas,stick,brake]=await Promise.all([point('#touch .run'),point('#pad',.069,0),point('#touch .jump')])
  if(cdp)await start(gas)
  else await p.keyboard.down('Shift')
  let turn,releaseAt
  try{
    turn=await wait(({watch})=>{const d=watch.frames.at(-1);return d.speed>=13.5&&d})
    if(action==='drive'){
    if(cdp)await touch('touchStart',gas,stick)
    else await start(stick)
    await holdFor(turn.age+.25)
    await release()
    releaseAt=await holdFor(turn.age+.40)
    report.steering={turn,releaseAt,delta:wrap(turn.heading-releaseAt.heading)*degree,
      camera:wrap(turn.bearing-releaseAt.bearing)*degree}
    console.log('correction',turn.speed,turn.x,turn.z,report.steering.delta,report.steering.camera)
    if(cdp)await start(gas)
    }else releaseAt=turn
    const crashed=await wait(({watch,arg})=>{
      const d=watch.frames.at(-1)
      return d.frame>arg&&(d.damage>0||d.speed===0||d.x>175)&&d
    },releaseAt.frame,12000)
    report.crash=crashed
    console.log('impact',crashed.age,crashed.speed,crashed.x,crashed.z,crashed.damage,crashed.impacts)
  }finally{
    if(cdp)await release()
    else{await p.mouse.up();await p.keyboard.up('Shift')}
  }
  const stop=await stopped()
  report.stopped=stop
  await photo('impact')
  await start(brake)
  let back
  try{
    report.brakeDown=await last()
    back=await holdFor(report.brakeDown.age+1.8)
    report.reverse=back
    console.log('reverse',back.x,back.z,back.speed,back.gear,back.damage)
    await photo('reverse')
  }finally{await release()}
  const finish=await stopped()
  report.finish=finish
  const retreat=(stop.x-finish.x)*Math.sin(stop.heading)+(stop.z-finish.z)*Math.cos(stop.heading)
  report.retreat=retreat
  assert.ok(report.crash.damage===1,'drive must cause a full loss')
  if(process.env.POST_IMPACT==='1'){
    assert.equal(finish.impacts,ready.impacts,'unexpected traffic contact')
    assert.ok(Math.hypot(report.crash.x-139.79,report.crash.z-1.04)<.8,'missed the static post')
  }
  assert.ok(back.speed<0&&back.gear==='R'&&retreat>.7,'no reverse travel after impact')
  assert.ok(finish.damage===1&&finish.gear==='N')
  if(action==='crash'){
    await start(gas)
    try{report.restart=await holdFor((await last()).age+.79)}finally{await release()}
    assert.ok(report.restart.speed>0&&Math.hypot(report.restart.x-finish.x,report.restart.z-finish.z)>.3)
    return
  }
  assert.ok(report.steering.delta>.15&&report.steering.delta<2.3)
  assert.ok(Math.abs(report.steering.delta-report.steering.camera)<.2)
  console.log('backed clear',retreat,finish.damage)
}
async function streetWalk(){
 const t0=(await last()).age
 const steps=[
  ['still',.6],['slow',2.1,0,-.142],['walk',2.3,0,-.335],['run',1.82,0,-.36,'run'],
  ['brake',.78],['opposite',2.05,0,.34],['sprint',1.9,0,.34,'run'],['stop',.6],
  ['quarter',.83,.34,0],['turn45',.95,.24,-.24],['back-left',1.4,-.24,.24],
  ['stop',.58],['start-jump',1.55,.035,-.345,'jump'],['still',.6],
  ['run-arc',1.35,.114,-.32,'run'],['crest',1.46,-.092,-.32,'run'],['run-jump',1.22,0,-.34,'leap'],
  ['land',.67],['pivot',.93,0,.34,'run'],['change',.89,0,-.34,'run'],['reverse',1.2,0,.34,'run'],
  ['stop',.6],['s-bend',1.02,.16,.31],['s-bend',1.04,-.19,.28],['s-bend',1.0,.16,.31],['s-bend',1.19,-.18,.29],
  ['jog',2.1,0,.33,'run'],['idle',1.13],['strafe',.68,-.33,0],['quarter',1.22,0,-.33],['recover',1.5],
 ]
 const run=await point('#touch .run'),jump=await point('#touch .jump')
 const marks=report.route=[]
 for(const [name,dt,dx,dy,button] of steps){
   const a=await last()
   try{
     if(dx!==undefined){
       const pt=await point('#pad',dx,dy)
       await start(pt)
       if(button){
         const sprint=button!=='jump'
         if(cdp)await touch('touchStart',pt,sprint?run:jump)
         else await p.keyboard.down(sprint?'Shift':'Space')
         if(button==='leap'){
           await wait(({watch,arg})=>watch.frames.at(-1).age>=arg,a.age+.35)
           if(cdp)await touch('touchStart',pt,run,jump)
           else await p.keyboard.down('Space')
         }
       }
     }
     const b=await wait(({watch,arg})=>{const d=watch.frames.at(-1);return d.age>=arg&&d},a.age+dt)
     marks.push({name,from:a.frame,to:b.frame,ms:b.ms-a.ms,t:b.age-t0,travel:Math.hypot(a.x-b.x,a.z-b.z),
       x:b.x,z:b.z,action:b.action,speed:b.speed,heading:b.yaw})
     console.log(name,b.frame,(b.age-t0).toFixed(2),b.action,b.x.toFixed(2),b.z.toFixed(2),b.speed.toFixed(2))
   }finally{
     if(dx!==undefined)await release()
     if(!cdp&&button){await p.keyboard.up('Space');await p.keyboard.up('Shift')}
   }
 }
 const {frames,inputs}=await readTrace()
 const times=frames.slice(1).map((d,i)=>d.ms-frames[i].ms).sort((a,b)=>a-b)
 report.movement={frames:frames.length,trusted:inputs.every(e=>e.trusted),seconds:frames.at(-1).age-t0,
  wall:(frames.at(-1).ms-frames[0].ms)/1000,p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],
  longest:times.at(-1),actions:Object.fromEntries([...new Set(frames.map(d=>d.action))].map(k=>[k,frames.filter(d=>d.action===k).length])),
  minY:Math.min(...frames.map(d=>d.y)),maxY:Math.max(...frames.map(d=>d.y)),blocked:marks.filter(d=>!d.travel&&!['brake','stop','still','idle','recover','land'].includes(d.name)).map(d=>d.name)}
 console.log(report.movement)
 assert.ok(report.movement.trusted&&report.movement.seconds>=30)
 assert.ok(report.movement.maxY-report.movement.minY>.25)
 assert.ok(frames.some(d=>d.speed>=5)&&marks.reduce((a,b)=>a+b.travel,0)>30)
}
async function dragOrbit(px,n){
  const from={x:748,y:241}
  const d=await last(),steps=[]
  await start(from)
  try{
    for(let i=1;i<=n;i++){
      const pt={x:from.x-px*i/n,y:from.y}
      if(cdp)await touch('touchMove',pt)
      else await p.mouse.move(pt.x,pt.y)
      if(n>1)await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
      if(n>10)await p.waitForTimeout(13)
      const a=await last()
      steps.push([a.frame,a.age,a.yaw,a.bearing,a.heading,a.safeCamera])
    }
  }finally{await release()}
  const r=await last(),log={from:d.frame,to:r.frame,move:n,pixels:px,steps,
    expected:px*.006*degree,input:wrap(r.yaw-d.yaw)*degree,observed:wrap(r.bearing-d.bearing)*degree,
    fromPresented:wrap(r.yaw-d.bearing)*degree}
  console.log('look',d.drive,n,log.expected,log.input,log.observed)
  return log
}

// The only writes in a route are real touchscreen, mouse and keyboard inputs.
// Targets and checkpoints are read after their world update. No clock stepping.
const untilAge=(age,timeout=10000)=>wait(({watch,arg})=>{
  const d=watch.frames.at(-1)
  return d.age>=arg&&d
},age,timeout)
const keep=async seconds=>untilAge((await last()).age+seconds,Math.max(4500,seconds*2500))
async function holdButton(name,s){
  const pt=await point('#touch .'+name)
  await start(pt)
  try{return await keep(s)}finally{await release()}
}
async function stickWorld(dx,dz,scale=.35,view){
  const a=view??(await last()).yaw
  const n=Math.max(1e-5,Math.hypot(dx,dz))
  const f=(dx*Math.sin(a)+dz*Math.cos(a))/n,r=(dz*Math.sin(a)-dx*Math.cos(a))/n
  return point('#pad',r*scale,-f*scale)
}
async function stepWorld(dx,dz,seconds,run=false){
  const pt=await stickWorld(dx,dz)
  if(run&&!cdp)await p.keyboard.down('Shift')
  try{
    await start(pt)
    try{
      if(run&&cdp)await touch('touchStart',pt,await point('#touch .run'))
      return await keep(seconds)
    }finally{await release()}
  }finally{if(run&&!cdp)await p.keyboard.up('Shift')}
}
const summarizeFight=({frames,inputs})=>{
  const seen={},contacts=[],poses={},replies={},focus=new Set()
  let changes=0,prior,health=100,damage=0
  for(const d of frames){
    if(d.pose)poses[d.pose]=(poses[d.pose]??0)+1
    if(d.other?.pose)replies[d.other.pose]=(replies[d.other.pose]??0)+1
    if(d.other?.id)focus.add(d.other.id)
    const i=d.impact
    if(i){
      const key=i.id+'-'+i.kind+'-'+i.chain
      if(prior!==key||i.frames>(seen.frames??0)){
        contacts.push([+d.age.toFixed(3),i.kind,i.chain,i.id,d.targetHp,i.damage,d.gap??null])
      }
      prior=key;seen.frames=i.frames
    }else prior=undefined
    if(d.hp<health){damage+=health-d.hp;changes++}
    health=d.hp
  }
  return {poses,replies,contacts,damage,changes,people:focus.size,
    buttons:inputs.filter(i=>i.type==='pointerdown').map(i=>i.control),trusted:inputs.every(i=>i.trusted)}
}
async function bout(length,reverse=false){
 const initial=await last(),t0=initial.age
 if(!reverse&&process.env.LANDING_JAB==='1'){
   assert.ok(cdp&&action==='fight','landing jab needs a touch bout')
   // Jump down the pavement towards the first crossing pedestrian.
   // The strike is a real press after the character lands, while the
   // covering arm is still leaving the landing pose.
   const [pad,jump]=await Promise.all([point('#pad',.023,-.35),point('#touch .jump')])
   await start(pad)
   try{
     await untilAge(t0+.79)
     await touch('touchStart',pad,jump)
     await wait(({watch})=>watch.frames.at(-1).action==='jump')
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{...jump,id:2}]})
     const foot=await wait(({watch})=>{
       const d=watch.frames.at(-1)
       return d.action!=='jump'&&d
     })
     const press=await untilAge(foot.age+.033)
     report.landingJab={landed:foot.frame,at:press.frame,pose:press.locomotion.clip,
       gap:press.other?.gap,speed:press.speed,visible:press.other?.visible}
     console.log('landing',report.landingJab)
     assert.ok(press.other?.visible&&press.fight&&press.speed>1&&press.frame-foot.frame<=5)
   }finally{await release()}
 }else if(!reverse)await walk(0,-.35,({watch})=>{
   const d=watch.frames.at(-1)
   return d.fight&&d.other?.visible&&d.other.gap<1.16&&d.other.x>d.x&&d
 })
 const tap=async key=>{
   const pt=await point('#touch .'+key)
   await p.touchscreen.tap(pt.x,pt.y)
 }
 if(reverse){
   const near=await walk(.057,-.37,({watch})=>{
     const d=watch.frames.at(-1),n=d.other
     return d.fight&&n?.visible&&n.x<d.x-.69&&n.gap<1.49&&d
   })
   const n=near.other
   const [stick,button]=await Promise.all([point('#pad',0,.37),point('#touch .attack')])
   const yaw=Math.atan2(n.x-near.x,n.z-near.z)
   assert.ok(Math.abs(wrap(yaw-near.yaw))>2.45)
   try{
     await start(stick)
     if(cdp)await touch('touchStart',stick,button)
     else await p.keyboard.press('f')
   }finally{await release()}
   const strike=await wait(({watch})=>{const d=watch.frames.at(-1);return d.pose==='strike'&&d})
   for(const k of [19,49]){
     await untilAge(strike.age+k/60)
     await tap('attack')
   }
   await untilAge(strike.age+1.34)
   const data=await readTrace()
   report.chain={...summarizeFight(data),origin:n.id,view:near.yaw,heading:yaw,first:strike.frame,
     exchange:data.frames.at(-1).exchange}
   console.log('chain',JSON.stringify(report.chain))
 }else{
   await tap('attack')
   if(report.landingJab){
     const impact=await wait(({watch})=>{
       const d=watch.frames.at(-1)
       return d.impact?.kind==='strike'&&d
     },null,1100)
     Object.assign(report.landingJab,{hit:impact.frame,damage:impact.impact.damage,health:impact.targetHp})
     console.log('landing hit',report.landingJab)
     assert.ok(impact.impact.damage>0)
   }
 }
 let plan=0,direction=1,lastHit=t0,turns=0,distanceToLast=0
 let prev=await last()
 while((await last()).age<t0+length){
   const d=await last(),n=d.other
   if(d.age-prev.age>.05){
     distanceToLast+=Math.hypot(d.x-prev.x,d.z-prev.z)
     prev=d
   }
   if(action==='grounding'&&n?.visible&&n.pose==='down'&&!report.fallWindow){
     // Keep the first recipient in shot through full recovery. Do not
     // steer the NPC or change either combatant's pose or position.
     const start=d.frame
     await untilAge(d.age+3.36)
     const end=await last()
     report.fallWindow={start,end:end.frame,who:n.id,at:d.age,duration:end.age-d.age,
       displacement:Math.hypot(end.x-d.x,end.z-d.z),samples:end.exchange.samples}
     continue
   }
   if(d.pose&&d.pose!=='guard'){
     await keep(.085)
     continue
   }
   if(!d.fight||!n||!n.visible||n.pose==='down'||n.gap>1.66){
     if(d.x>=54)direction=-1
     if(d.x<=23)direction=1
     const gap=n?.gap??10,target=n?.visible&&n.pose!=='down'&&gap<4&&d.fight
     const dx=target?n.x-d.x:direction,dz=target?n.z-d.z:Math.max(-.33,Math.min(.33,(-10.25-d.z)*.6))
     await stepWorld(dx,dz,target?Math.min(.4,(gap-1.05)/2.3):.27,!target&&d.age>lastHit+3)
     continue
   }
   if(d.age-t0<8&&n.pose==='strike'&&n.stage==='windup'&&plan===0){
     await holdButton('guard',.46)
     if((await last()).canCounter)await tap('attack')
     plan++
   }else if(n.pose==='strike'&&n.stage==='windup'&&(plan%3===1||plan%3===2)){
     if(n.stagePhase<.22){await keep(.065);continue}
     if(plan%3===1)await tap('evade')
     else await holdButton('guard',.48)
     plan++
   }else if(d.canCounter){
     await tap('attack')
     lastHit=d.age
   }else if(d.hostiles&&d.age-lastHit<(plan%3===0?1.1:1.6)){
     await keep(.06)
     continue
   }else{
     const kind=n.gap>1.35||turns%3===1?'kick':'attack'
     // The neutral route deliberately allows misses behind the camera.
     // Run a separate two-finger pass at the same encounter: point the
     // stick towards that person and strike without moving the camera.
     const yaw=Math.atan2(n.x-d.x,n.z-d.z)
     const screen=process.env.AIM_SCREEN==='1'
     if((screen||process.env.AIM_REAR==='1')&&Math.abs(wrap(yaw-d.yaw))>Math.PI/2){
       assert.ok(cdp)
       const [stick,button]=await Promise.all([stickWorld(n.x-d.x,n.z-d.z,.30,screen?d.bearing:d.yaw),point('#touch .'+kind)])
       await start(stick)
       try{await touch('touchStart',stick,button)}finally{await release()}
       ;(report.aimRear??=[]).push({frame:d.frame,id:n.id,kind,yaw,camera:d.bearing,controlYaw:d.yaw,screen,gap:n.gap})
     }else await tap(kind)
     lastHit=d.age
     turns++
   }
   await keep(.1)
 }
 const review=summarizeFight(await readTrace())
 report.combat={...review,elapsed:(await last()).age-t0,distanceToLast}
 console.log('fight',JSON.stringify(report.combat))
}
async function fight(){
 await bout(34)
 if(action==='grounding'){
   const span=report.fallWindow
   assert.ok(span&&span.duration>=3.3&&span.displacement<.1)
   for(const take of ['Death_fall_backwards','Move_get_up_from_the_ground'])
     assert.equal((span.samples[take]?.count??0)>0,process.env.FALL==='enabled'||process.env.FALL==='unconstrained',take)
 }
 const {poses,replies,contacts,trusted,elapsed}=report.combat
 if(process.env.AIM_REAR==='1'||process.env.AIM_SCREEN==='1'){
   const {frames}=await readTrace()
   const hits=[]
   for(const cmd of report.aimRear??[]){
     const impact=frames.find(f=>f.frame>cmd.frame&&f.frame<cmd.frame+32&&f.impact?.id===cmd.id&&
       f.impact.kind===(cmd.kind==='kick'?'kick':'strike'))
     if(!impact)continue
     hits.push({id:cmd.id,button:cmd.kind,frame:impact.frame,hp:impact.targetHp,damage:impact.impact.damage,
       inputDegrees:Math.abs(wrap(cmd.yaw-(cmd.screen?cmd.camera:cmd.controlYaw)))*degree,
       viewDegrees:Math.abs(wrap(cmd.yaw-cmd.camera))*degree,
       assistDegrees:Math.abs(wrap(cmd.controlYaw-cmd.camera))*degree,
       modelDegrees:Math.abs(wrap(impact.modelYaw-cmd.camera))*degree})
   }
   report.rearHits=hits
   console.log('directed contact',JSON.stringify(hits))
   assert.ok(hits.some(h=>h.inputDegrees>90&&h.viewDegrees>90&&h.modelDegrees>90&&h.damage>0),'no steered contact behind the camera')
   if(process.env.AIM_SCREEN==='1'){
     assert.ok(report.aimRear.some(c=>Math.abs(wrap(c.camera-c.controlYaw))>Math.PI/2),'no assisted view')
     assert.ok(hits.some(h=>h.assistDegrees>90&&h.damage>0),'no screen-relative contact after an assisted camera swing')
   }
 }
 assert.ok(elapsed>=30&&trusted&&poses.guard&&poses.strike&&poses.kick&&poses.dodge&&poses.counter)
 assert.ok(contacts.length>=4&&replies.down&&replies.hit&&replies.strike)
}

async function chain(){
 await bout(34,true)
 const opening=report.chain.contacts
 assert.ok(report.combat.elapsed>=30&&report.combat.trusted)
 if(process.env.SEQUENCE){
   const {sequence,samples}=report.chain.exchange
   const mode=process.env.COMBAT
   const target=mode&&mode!=='enabled'?mode:process.env.SEQUENCE
   assert.equal(sequence,target)
   for(const key of ['Male2_E4_CrossRight','Male2_E5_HookLeft','Hit_to_the_head','Hit_to_the_chest']){
     assert.equal((samples[key]?.count??0)>0,target==='recorded',key+' '+target)
   }
 }
 assert.equal(opening.length,3)
 assert.deepEqual(opening.map(o=>[o[1],o[2],o[3]]),[1,2,3].map(chain=>['strike',chain,report.chain.origin]))
}
// Follow the same Rua de Roma / Rua de Berlim road geometry as drive-stream82.
const route=[[35.295,-6.099],[43,-3.2],[55,-1.8],[100,-1.8],[125,-1.8],[135.5,-2.4],[139,-11],[139,-105],[137.5,-145],[137,-195],[136.8,-212],[136.6,-220],[134.5,-226.5],[128,-229.52],[111,-229.52],[83,-229.52]]
const segs=[]
for(let i=1,s=0;i<route.length;i++){
  const [x,z]=route[i-1],[u,v]=route[i],len=Math.hypot(u-x,v-z)
  segs.push({i,s,len,x,z,u,v});s+=len
}
const length=segs.at(-1).s+segs.at(-1).len
function routePoint(s){
  const q=segs.find(v=>s<=v.s+v.len)??segs.at(-1),t=Math.max(0,Math.min(1,(s-q.s)/q.len))
  return {x:q.x+(q.u-q.x)*t,z:q.z+(q.v-q.z)*t}
}
function project(d,min=0){
  let best
  for(const q of segs){
    const t=Math.max(0,Math.min(1,((d.x-q.x)*(q.u-q.x)+(d.z-q.z)*(q.v-q.z))/q.len**2))
    const x=q.x+(q.u-q.x)*t,z=q.z+(q.v-q.z)*t,s=q.s+t*q.len
    if(s<min-3)continue
    const error=Math.hypot(d.x-x,d.z-z)
    if(!best||error<best.error)best={s,error,segment:q.i}
  }
  return best
}

async function walkToBay(){
  const stopped=()=>wait(({watch})=>{const d=watch.frames.at(-1);return d.speed===0&&d})
  await walk(0,-.37,({watch})=>watch.frames.at(-1).x>33.55)
  await stopped()
  await walk(.37,0,({watch})=>watch.frames.at(-1).z> -6.7)
  const door=await stopped()
  assert.equal(door.near,'bay-6601')
  return boardBay()
}
async function boardBay(){
  await p.locator('#touch .use').tap()
  const ready=await wait(({watch})=>{const d=watch.frames.at(-1);return d.drive==='car'&&!d.doorMotion&&d})
  assert.equal(ready.curb,6601)
  assert.ok(Math.hypot(ready.x-35.295,ready.z+6.099)<.6&&ready.speed===0)
  if(process.env.VEHICLE)assert.equal(ready.dynamics?.model,process.env.VEHICLE)
  report.board=ready
  return ready
}
// One real thumb holds the pad while the other changes between the two
// pedals. No keyboard events and no camera steering during the driving test.
async function roadThumbs(beforeStart){
 assert.ok(cdp,'Chromium touch transport required')
 const [origin,max,gas,brake]=await Promise.all([point('#pad'),point('#pad',.345,0),
   point('#touch .run'),point('#touch .jump')])
 const radius=max.x-origin.x
 const entry=report.touchRoad={pressed:0,released:0,turns:0,simultaneous:0,controller:'two-finger'}
 let pedal,axis=0,steer=origin
 const send=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts})
 const tip=(pt,id)=>({...pt,id})
 if(beforeStart)await beforeStart()
 await start(origin)
 return {
  async set(keys,error,distance,speed,recordedX){
   const next=keys.has('Space')?brake:keys.has('w')?gas:undefined
   const maxLock=Math.min(.59/(1+.071*Math.abs(speed)),Math.atan2(2.654*1.05,Math.abs(speed)),
     Math.atan2(2.654*11.4,speed**2))
   // Feed-forward geometric pursuit. Steering is still entirely via CSS
   // pixel coordinates on the live pad. The input and physics own the rest.
   const wheel=Math.atan2(2*2.654*Math.sin(error),distance)
   const u=Math.min(1,Math.abs(wheel)/maxLock)
   const x=(Math.sqrt(.45**2+4*.55*u)-.45)/1.10
   const side=recordedX!==undefined?(recordedX-origin.x)/radius:Math.abs(error)<.014?0:-Math.sign(error)*(.06+.94*x)
   if(pedal&&next!==pedal){
     await send('touchEnd',tip(pedal,2))
     entry.released++;pedal=undefined
   }
   if(Math.abs(axis-side)>.009){
     axis=side;steer={x:origin.x+radius*axis,y:origin.y}
     await send('touchMove',tip(steer,1),...pedal?[tip(pedal,2)]:[])
     entry.turns++
   }
   if(!pedal&&next){
     pedal=next
     await touch('touchStart',steer,pedal)
     entry.pressed++
   }
   if(pedal&&Math.abs(axis)>.1)entry.simultaneous++
  },
  async end(){
    if(pedal)entry.released++
    await release()
  }
 }
}
async function transport(ready,fast=false){
  // Give the queue time to leave the first traffic light.
  if(ready.age<27.5)await untilAge(27.5,38000)
  const thumbs=process.env.THUMB==='1'?await roadThumbs():undefined
  const held=new Set()
  async function press(want){
    for(const key of [...held])if(!want.has(key)){await p.keyboard.up(key);held.delete(key)}
    for(const key of want)if(!held.has(key)){await p.keyboard.down(key);held.add(key)}
  }
  let prev=ready,s=0,moved=0,at=0,stopping=false,d=await last(),maxError=0
  const begin=d.age,caption=[]
  report.road={begin,caption}
  try{
    while(d.age-begin<180){
      assert.ok(d.drive==='car'&&d.curb===6601,'lost vehicle')
      const pos=project(d,s)
      s=pos.s
      if(!at||s>moved+.75){at=d.age;moved=s}
      if(d.age-at>12)throw Error('B1 car stalled at '+d.x+','+d.z)
      if(d.damage===1||pos.error>5.5)throw Error('B1 no longer driveable on the road at '+s)
      maxError=Math.max(maxError,pos.error)
      const target=routePoint(Math.min(length,s+((s>90&&s<130||s>305&&s<355)?3.5:6.2)))
      const desired=Math.atan2(target.x-d.x,target.z-d.z)
      const dt=Math.max(1/60,Math.min(.22,d.age-prev.age||.05))
      const error=wrap(desired-d.heading)-wrap(d.heading-prev.heading)/dt*.105
      const speed=fast&&s>=27&&s<75?8.5:fast&&s>=142&&s<284?11.5:
        s<75?4.1:s<105?3.0:s<142?2.25:s>304&&s<354?2.25:4.1
      const want=new Set()
      if(d.x<88&&d.z< -215&&d.zone>=ready.zone+4){want.add('Space');stopping=true}
      else{
        if(d.speed<speed-.25)want.add('w')
        if(d.speed>speed+1.35)want.add('Space')
        if(Math.abs(error)>.027+.08*dt)want.add(error>0?'a':'d')
      }
      if(!caption.length||d.zone!==prev.zone||s>=caption.at(-1)[1]+25){
        const checkpoint=[d.age,s,d.x,d.z,d.speed,d.zone,d.retained,d.damage]
        caption.push(checkpoint);console.log('road',...checkpoint)
      }
      if(thumbs)await thumbs.set(want,stopping?0:error,Math.max(1,Math.hypot(target.x-d.x,target.z-d.z)),d.speed)
      else await press(want)
      if(stopping&&Math.abs(d.speed)<.02)break
      prev=d
      d=await untilAge(prev.age+.058)
    }
  }finally{
    if(thumbs)await thumbs.end()
    else await press(new Set())
  }
  report.road.end=d
  report.road.elapsed=d.age-begin
  report.road.maxError=maxError
  assert.ok(stopping&&Math.abs(d.speed)<.02&&s>length-7)
  assert.ok(caption.some(row=>row[6]===false),'no unretained handoff')
  return d
}
async function roadTest(ready){
 const d=await transport(ready??await walkToBay(),true)
 await keep(.65)
 await holdButton('jump',1.55)
 const reversed=await last()
 report.parking={reversed}
 assert.ok(reversed.speed<0&&reversed.gear==='R'&&Math.hypot(d.x-reversed.x,d.z-reversed.z)>.75)
 await wait(({watch})=>watch.frames.at(-1).speed===0)
 await holdButton('run',.9)
 await holdButton('jump',.34)
 await keep(1)
 await wait(({watch})=>Math.abs(watch.frames.at(-1).speed)<.03)
 assert.ok((await last()).age-report.road.begin>=60)
 if(report.touchRoad){
   const {inputs}=await readTrace(),hand=report.touchRoad
   assert.equal(hand.pressed,hand.released)
   assert.ok(hand.simultaneous>=10&&hand.turns>30)
   const block=inputs.filter(i=>i.ms>=report.board.ms)
   assert.ok(block.every(i=>i.trusted&&!i.type.startsWith('key'))&&block.some(i=>i.control==='BrakeReverse'))
 }
}

// Match the B1 curb departure in roadWarm50. Frame numbers are observed
// draw frames, x is the pad contact in CSS pixels at the 951 x 585 viewport.
// The pedal transitions and steering moves are separate, simultaneous touches.
const curbTape=[
 [1654,'pad'],[1656,50.1636467],[1659,'gas'],[1717,'lift'],[1725,'gas'],
 [1761,50.5980568],[1765,'lift'],[1767,51.3915291],[1769,52.8644829],[1771,'gas'],
 [1773,54.4888687],[1777,55.3619423],[1781,56.0664482],[1785,'lift'],
 [1787,56.8181610],[1789,57.8392334],[1791,'gas']
]
const laneTape=[
 [1795,59.3904915],[1799,60.5644684],[1803,61.6912994],[1807,62.9561119],[1811,64.3384094],
 [1815,65.8103943],[1819,67.3420792],[1823,68.1500397],[1827,68.7636261],[1831,70.3212357],
 [1835,72.1590347],[1839,74.1489639],[1843,76.244957],[1847,78.4449615],[1851,80.7562256],
 [1855,83.1903687],[1859,85.7677612],[1863,94],[1879,100.0563431],[1883,100.4883499],
 [1907,94],[1915,100.6562576],[1919,101.0626907],[1928,94]
]
async function coastTest(){
 assert.ok(cdp&&viewport.width===951&&viewport.height===585)
 const ready=await walkToBay()
 // Account for two frames of Playwright polling and CDP delivery. Reject
 // timing drift from real-clock contention using the observed events below.
 const at=frame=>wait(({watch,arg})=>watch.frames.at(-1).frame>=arg,frame-2,38000)
 assert.ok(ready.frame<curbTape[0][0]-5,'late B1 boarding')
 const hand=await roadThumbs(()=>at(curbTape[0][0]))
 const gas=new Set(['w']),brake=new Set(['Space']),off=new Set()
 const probe=report.coast={tape:curbTape,frames:{coast:1932,brake:1968,release:2141,restart:2460,end:2544}}
 const {coast,brake:stop,release:lift,restart,end}=probe.frames
 let keys=off,x=94
 try{
   for(const [frame,op] of curbTape.slice(1)){
     await at(frame)
     if(typeof op==='number')x=op
     else keys=op==='gas'?gas:off
     await hand.set(keys,0,1,0,x)
   }
   if(process.env.LANE_TEST==='1'){
     // Replay the observed pad positions exactly, without the route
     // follower compensating for differences in the rack or thumb curve.
     for(const [atFrame,padX] of laneTape){
       await at(atFrame);await hand.set(gas,0,1,0,padX)
     }
   }else{
     let prev=await last()
     for(let f=1795;f<coast-5;f+=4){
       await at(f)
       const d=await last(),s=project(d).s,target=routePoint(s+6.2)
       const desired=Math.atan2(target.x-d.x,target.z-d.z)
       const rate=wrap(d.heading-prev.heading)/Math.max(1/60,d.age-prev.age)
       await hand.set(gas,wrap(desired-d.heading)-rate*.105,Math.max(1,Math.hypot(target.x-d.x,target.z-d.z)),d.speed)
       prev=d
     }
     await at(coast-4);await hand.set(gas,0,1,0)
   }
   await at(coast);await hand.set(off,0,1,0)
   if(process.env.LANE_TEST==='1'){
     await at(coast+6);await hand.set(off,0,1,0,102)
     await at(coast+30);await hand.set(off,0,1,0,94)
   }
   await at(stop);await hand.set(brake,0,1,0)
   await at(lift);await hand.set(off,0,1,0)
   await at(restart);await hand.set(gas,0,1,0)
   await at(end)
 }finally{await hand.end()}
 await keep(.1)
 const {frames,inputs}=await readTrace()
 const block=inputs.filter(e=>e.ms>=ready.ms),drive=frames.filter(d=>d.frame>=ready.frame)
 const match=curbTape.map(([n,op],i)=>{
   const e=block[i]
   const type=typeof op==='number'?'pointermove':op==='lift'?'pointerup':'pointerdown'
   assert.equal(e.type,type)
   assert.equal(e.control,typeof op==='number'||op==='pad'?'pad':'ShiftLeft')
   if(typeof op==='number')assert.ok(Math.abs(e.x-op)<.01&&e.y===486)
   return e.frame-n
 })
 const contacts=block.filter(e=>e.control!=='pad')
 const edges=contacts.slice(-5)
 const [start,braking,released,pull,finish]=edges.map(e=>drive.find(d=>d.frame===e.frame))
 const graze=drive.find(d=>d.dynamics?.parkedImpact?.seed===6602&&d.dynamics.parkedImpact.normal>0)
 const rest=drive.find(d=>d.frame>braking.frame&&d.speed===0&&d.gear==='N')
 const back=drive.find(d=>d.frame>braking.frame&&d.speed<0&&d.gear==='R')
 const settle=drive.find(d=>d.frame>released.frame&&d.speed===0&&d.gear==='N')
 const point=d=>d&&{frame:d.frame,age:d.age,x:d.x,z:d.z,speed:d.speed,gear:d.gear,direction:d.direction}
 probe.drift=match
 probe.pedals=contacts.map(e=>[e.frame,e.control,e.type])
 probe.stages={graze:point(graze),coast:point(start),brake:point(braking),rest:point(rest),reverse:point(back),release:point(released),settled:point(settle),restart:point(pull),end:point(finish)}
 probe.seconds=braking.age-start.age
 probe.loss=start.speed-braking.speed
 probe.distance=Math.hypot(start.x-braking.x,start.z-braking.z)
 probe.maxError=Math.max(...drive.map(d=>project(d).error))
 console.log('coast',JSON.stringify(probe))
 assert.ok(match.every(n=>n===0),'B1 input drift')
 assert.deepEqual(edges.map(e=>e.frame),[coast,stop,lift,restart,end])
 assert.ok(inputs.every(e=>e.trusted&&e.pointer==='touch'&&e.type!=='pointercancel'))
 assert.ok(block.every(e=>Number.isInteger(e.frame)&&e.gear&&e.direction))
 const pad=block.filter(e=>e.control==='pad')
 assert.ok(pad.every(e=>e.id===pad[0].id)&&pad.at(-1).type==='pointerup'&&pad.at(-1).frame===end)
 assert.ok(pad.filter(e=>e.type==='pointermove'&&e.frame>1791&&e.frame<coast).length>=10)
 if(process.env.LANE_TEST==='1'){
   const actual=pad.filter(e=>e.type==='pointermove'&&e.frame>1791)
   const expected=[...laneTape,[coast+6,102],[coast+30,94]]
   assert.equal(actual.length,expected.length)
   for(const [i,[frame,x]] of expected.entries()){
     assert.equal(actual[i].frame,frame)
     assert.ok(Math.abs(actual[i].x-x)<.01&&actual[i].y===486)
   }
   assert.equal(start.dynamics.steering,process.env.STEERING??'lane')
 }
 assert.equal(report.touchRoad.pressed,report.touchRoad.released)
 assert.ok(report.touchRoad.simultaneous>=10)
 assert.deepEqual(edges.map(e=>e.control+':'+e.type),['ShiftLeft:pointerup','BrakeReverse:pointerdown','BrakeReverse:pointerup','ShiftLeft:pointerdown','ShiftLeft:pointerup'])
 assert.equal(contacts.length,12)
 assert.ok(drive.every(d=>d.drive==='car'&&d.curb===6601&&d.damage<1&&d.safeCamera)&&probe.maxError<5.5)
 assert.ok(graze&&graze.frame<=1785&&start.speed>5&&braking.speed>0)
 assert.ok(drive.filter(d=>d.frame>=1785).every(d=>d.damage===start.damage&&d.impacts===start.impacts),'additional impact after B1')
 assert.ok(probe.seconds>=.5&&probe.seconds<=1.5)
 assert.ok(rest&&back&&back.age-rest.age>=.26&&back.frame<released.frame&&released.gear==='R')
 assert.ok(edges[1].id===edges[2].id&&edges[1].id!==pad[0].id)
 assert.ok(Math.hypot(rest.x-released.x,rest.z-released.z)>.75)
 assert.ok(settle&&settle.frame<pull.frame&&pull.speed===0&&finish.gear==='D'&&finish.speed>2&&finish.x>pull.x+1)
}

async function stepOut(){
  const before=await last()
  assert.equal(before.hud,'exit')
  await p.locator('#touch .use').tap()
  const foot=await wait(({watch})=>{const d=watch.frames.at(-1);return !d.drive&&!d.doorMotion&&d},null,6000)
  report.onFoot={before,foot}
  console.log('out',foot.age,foot.x,foot.z,foot.yaw)
  return foot
}
async function exploreUntil(end){
  const run=await point('#touch .run')
  let pass=0,previous=await last(),blocked=0
  let dx=-1,dz=0
  while(previous.age<end){
    if(previous.fight&&previous.other?.visible&&previous.other.gap<1.36&&previous.other.pose!=='down'&&!previous.pose){
      const n=previous.other
      const stick=await stickWorld(n.x-previous.x,n.z-previous.z)
      await start(stick)
      try{
        const kick=pass%2===0
        if(cdp)await touch('touchStart',stick,await point(kick?'#touch .kick':'#touch .attack'))
        else await p.keyboard.press(kick?'g':'f')
      }finally{await release()}
      await keep(.75)
    }else{
      const sprint=pass%5!==1,jump=pass%6===4
      const stick=await stickWorld(dx,dz,.325)
      if(!cdp&&sprint)await p.keyboard.down('Shift')
      await start(stick)
      try{
        if(cdp&&sprint)await touch('touchStart',stick,run)
        if(jump){
          await keep(.31)
          if(cdp)await touch('touchStart',stick,...sprint?[run]:[],await point('#touch .jump'))
          else await p.keyboard.press('Space')
        }
        await keep(1.45)
      }finally{
        await release()
        if(!cdp&&sprint)await p.keyboard.up('Shift')
      }
    }
    const d=await last()
    if(Math.hypot(d.x-previous.x,d.z-previous.z)<.42)blocked++
    else blocked=0
    if(blocked){[dx,dz]=blocked%2?[dz,-dx]:[-dx,-dz]}
    else if(pass%8===6){dx=-dx;dz=-dz}
    if(pass%6===1)await dragOrbit(pass%12===1?222:-222,16)
    pass++
    if(pass%5===1)console.log('foot',pass,d.age,d.x,d.z,d.action,d.zone)
    previous=await last()
  }
}
async function fullPlay(patrol){
 const t0=(await last()).age
 await bout(5.3)
 assert.ok(report.combat.poses.counter&&report.combat.contacts.length>=3)
 await keep(.66)
 const ready=await walkToBay()
 console.log('seat',ready.age,ready.x,ready.z,ready.curb)
 await keep(.6)
 await dragOrbit(350,26)
 await keep(2.1)
 await dragOrbit(-144,16)
 await roadTest(ready)
 const foot=await stepOut()
 await keep(.7)
 if(patrol)await patrol(t0+185)
 else{
   await stepWorld(0,-1,1.53)
   await exploreUntil(t0+185)
 }
 const {frames,inputs}=await readTrace()
 const d=frames.at(-1)
 const walking=frames.filter(f=>f.age>foot.age&&!f.drive&&Math.abs(f.speed)>.2)
 report.journey={elapsed:d.age-t0,verifiedEvents:inputs.length,walkAfter:walking.length,
   walkRange:Math.max(...walking.map(f=>Math.hypot(f.x-foot.x,f.z-foot.z))),
   outside:frames.filter(f=>!f.safeCamera).length}
 console.log('journey',report.journey)
 assert.ok(d.age-t0>=180&&inputs.length&&inputs.every(i=>i.trusted)&&walking.length>60&&report.journey.walkRange>5)
}

// Follow the same world route on foot in alternating directions after the
// car is parked. Projection is used to read the road only. Walking, avoidance,
// looking, jumping and defending are all performed using the player's inputs.
function footCircuit(){
 let forward=false,index=route.length-2,steps=0,stale=0,detour=0,visits=0
 const circuit=report.circuit={turns:[],markers:[],bypasses:[],stuck:[],inputs:0}
 return async function walkCircuit(until){
   const run=await point('#touch .run')
   let d=await last(),held=false,quick=false
   async function lift(){
     if(held)await release()
     if(!cdp&&quick)await p.keyboard.up('Shift')
     held=quick=false
   }
   try{
     while(d.age<until){
       const [x,z]=route[index],dx=x-d.x,dz=z-d.z
       const gap=Math.hypot(dx,dz)
       if(gap<(index===1||index===route.length-1?3.8:2.9)){
         circuit.markers.push([d.age,d.x,d.z,d.zone,index])
         if(!forward&&index===1||forward&&index===route.length-1){
           await lift();await keep(.32)
           forward=!forward;visits++
           circuit.turns.push([d.age,d.x,d.z,d.zone])
           console.log('reached',visits,index,d.zone,d.age,d.x,d.z)
           await dragOrbit(forward?-460:460,28)
           await keep(.5)
         }
         index+=forward?1:-1
         stale=detour=0
         d=await last()
         continue
       }
       const stride=steps%35<30&&gap>2.7
       let a=Math.atan2(dx,dz)
       if(detour>0){
         const side=(Math.floor(stale/5)%2===0?1:-1)
         a+=side*(detour>1?1.64:.65)
         detour--
       }
       if(d.fight&&d.other?.visible&&d.other.gap<1.26&&!d.pose&&d.other.pose!=='down'&&steps%7===2){
         await lift()
         const n=d.other,stick=await stickWorld(n.x-d.x,n.z-d.z)
         await start(stick)
         try{if(cdp)await touch('touchStart',stick,await point('#touch .attack'))
           else await p.keyboard.press('f')}finally{await release()}
         d=await keep(.57)
       }
       const stick=await stickWorld(Math.sin(a),Math.cos(a),.35)
       if(held&&quick!==stride)await lift()
       if(!held){
         await start(stick)
         if(stride){if(cdp)await touch('touchStart',stick,run);else await p.keyboard.down('Shift')}
         quick=stride;held=true
       }else if(cdp)await touch('touchMove',stick,...stride?[run]:[])
       else await p.mouse.move(stick.x,stick.y)
       const leap=(steps%64===28||stale===3)&&stride&&gap>6
       if(leap){
         if(cdp)await touch('touchStart',stick,run,await point('#touch .jump'))
         else await p.keyboard.press('Space')
       }
       const b=await keep(.32)
       if(leap)await lift()
       circuit.inputs++
       const improvement=gap-Math.hypot(x-b.x,z-b.z)
       if(improvement<.1||Math.hypot(d.x-b.x,d.z-b.z)<.35)stale++
       else if(!detour)stale=0
       if(stale>=3&&!detour){
         detour=stale%2===1?3:4
         circuit.bypasses.push([b.age,index,b.x,b.z])
       }
       if(stale>=10){
         circuit.stuck.push([b.age,index,b.x,b.z])
         await lift()
         forward=!forward;index=Math.min(route.length-1,Math.max(1,index+(forward?1:-1)))
         stale=detour=0
       }
       steps++;d=b
     }
   }finally{await lift()}
 }
}

async function endurance(){
 const startFrame=await last()
 const summary=report.endurance={start:startFrame.age,segments:[],trusted:0,untrusted:0,meters:0,walk:0,drive:0,unsafe:0}
 let prev,high=0,frames=0
 const zones=new Set()
 async function drain(){
   const {frames:entries,inputs}=await readTrace(true)
   if(!entries.length)return
   const elapsed=[],index=summary.segments.length
   const name='trace-part-'+String(index).padStart(3,'0')+'.json'
   const raw=JSON.stringify({frames:entries,inputs})
   await writeFile(join(out,name),raw,{flag:'wx'})
   for(const f of entries){
     if(prev){
       const dt=f.ms-prev.ms
       const distance=Math.hypot(f.x-prev.x,f.z-prev.z)
       elapsed.push(dt)
       if(f.drive===prev.drive&&distance<1.5){
         summary.meters+=distance
         if(f.drive)summary.drive+=distance
         else summary.walk+=distance
       }
     }
     if(!f.safeCamera)summary.unsafe++
     if(f.zone)zones.add(f.zone)
     high=Math.max(high,f.geo||0)
     frames++
     prev=f
   }
   elapsed.sort((a,b)=>a-b)
   const trust=inputs.filter(i=>i.trusted).length
   summary.trusted+=trust
   summary.untrusted+=inputs.length-trust
   const heap=cdp?await cdp.send('Runtime.getHeapUsage'):null
   const part={name,hash:sha(raw),from:entries[0].age,to:prev.age,events:inputs.length,frames:entries.length,
     p95Ms:elapsed[Math.floor(.95*elapsed.length)],worstMs:elapsed.at(-1),delays100:elapsed.filter(t=>t>=100).length,
     geo:prev.geo,tex:prev.textures,heap,health:prev.hp,x:prev.x,z:prev.z}
   summary.segments.push(part)
   console.log('sample',index,prev.age,Math.round(summary.meters),prev.geo,prev.textures,prev.hp,part.p95Ms,part.worstMs)
 }
 const patrol=footCircuit()
 await fullPlay(patrol)
 await drain()
 while(prev.age-startFrame.age<1210||prev.ms-startFrame.ms<1205000){
   await patrol(prev.age+45)
   await drain()
   assert.deepEqual(errors,[])
 }
 Object.assign(summary,{frames,zones:[...zones],geoPeak:high,simSeconds:prev.age-startFrame.age,wallSeconds:(prev.ms-startFrame.ms)/1000})
 assert.equal(summary.untrusted,0)
 assert.ok(report.circuit.turns.length>=4&&summary.walk>1600,'insufficient cross-district travel')
 assert.ok(summary.trusted>1500&&summary.drive>200&&summary.walk>150&&summary.wallSeconds>=1200)
}

async function transfer(){
  const start=(await last()).age
  await walkToBay()
  const events=[]
  for(let repeat=0;repeat<3;repeat++){
    await untilAge(start+10+repeat*8)
    const pre=await last()
    assert.equal(pre.curb,6601)
    const landing=await stepOut()
    events.push({when:'land',at:landing.age,near:landing.near})
    await untilAge(start+12.05+repeat*8)
    const before=await last()
    if(repeat===1)await dragOrbit(276,14)
    if(repeat===2)await dragOrbit(-234,14)
    if(repeat<2){
      assert.equal(before.near,'bay-6601')
      const ready=await boardBay()
      events.push({when:'drive',at:ready.age})
      assert.equal(ready.speed,0)
    }
  }
  await stepWorld(0,-1,1.31)
  await untilAge(start+32)
  const data=await readTrace()
  let lastEye,lastHip,eyeMax=0,hipMax=0,leaf=0,moving=0
  for(const f of data.frames){
    const x=f.doorFrame
    if(lastEye)eyeMax=Math.max(eyeMax,Math.hypot(...f.camera.map((q,i)=>q-lastEye[i])))
    if(lastHip&&x?.hip)hipMax=Math.max(hipMax,Math.hypot(...x.hip.map((q,i)=>q-lastHip[i])))
    lastEye=f.camera;lastHip=x?.hip
    if(x?.leaf>.95)leaf++
    if(f.doorMotion&&Math.abs(f.speed)>.02)moving++
  }
  report.transfers={events,eyeMax,hipMax,leaf,moving,unsafe:data.frames.filter(f=>!f.safeCamera).length,
     verified:data.inputs.every(i=>i.trusted),keys:data.inputs.length}
  console.log('transfer',JSON.stringify(report.transfers))
  assert.ok(report.transfers.verified&&events.length===5)
}

// Sweep across real parked geometry before and after using the same door.
// Only read the optical axis of submitted frames, never infer it from yaw.
async function parkingView(){
 const t0=(await last()).age
 const shots=report.parkingLook=[]
 const pan=async(px,steps=28)=>{
   const before=await last(),from={x:px>0?728:223,y:239}
   assert.equal(await p.evaluate(v=>document.elementFromPoint(v.x,v.y)?.id,from),'world')
   await start(from)
   let finger
   try{
     for(let i=1;i<=steps;i++){
       const pt={x:from.x-px*i/steps,y:from.y}
       if(cdp)await touch('touchMove',pt)
       else await p.mouse.move(pt.x,pt.y)
       if(steps>4)await untilAge(before.age+1.86*i/steps)
     }
     finger=await last()
   }finally{await release()}
   const after=await keep(.75)
   const target=before.bearing+px*.006
   const error=f=>Math.abs(wrap(target-f.bearing))*degree
   const item={from:before.frame,to:finger.frame,settled:after.frame,x:before.x,z:before.z,
     pixels:px,steps,target:target*degree,input:finger.yaw*degree,start:before.bearing*degree,
     shown:finger.bearing*degree,atRelease:error(finger),after:error(after)}
   shots.push(item)
   console.log('drag',steps,px,before.x,before.z,item.atRelease,item.after)
 }
 await walkToBay()
 await keep(.5)
 const foot=await stepOut()
 assert.equal(foot.near,'bay-6601')
 await keep(1.18)
 for(const px of [460,-460,-460,460])await pan(px)
 await stepWorld(-Math.sin(foot.heading),-Math.cos(foot.heading),.575)
 await keep(.65)
 for(const px of [460,-460,-460,460])await pan(px)
 await pan(460,4);await pan(-460,1)
 if(process.env.SIGNED_SWIPE==='1'){
   await pan(620,1)
   await pan(-620,4)
 }
 await keep(1.25)
 const {frames,inputs}=await readTrace()
 for(const s of shots){
   const a=frames.filter(d=>d.frame>=s.from&&d.frame<=s.settled)
   s.unsafe=a.filter(f=>!f.safeCamera).length
   // Compare signed on-screen angles to distinguish going around the
   // wrong side from reaching the same final bearing the intended way.
   s.sweep=a.slice(1).reduce((sum,f,i)=>sum+wrap(f.bearing-a[i].bearing)*degree,0)
   s.maxStep=Math.max(...a.slice(1).map((f,j)=>Math.hypot(...f.camera.map((q,i)=>q-a[j].camera[i]))))
   s.maxTurn=Math.max(...a.slice(1).map((f,j)=>Math.abs(wrap(f.bearing-a[j].bearing))*degree))
 }
 assert.ok(inputs.length>100&&inputs.every(i=>i.trusted))
 assert.ok(frames.at(-1).age>=t0+30)
 assert.ok(shots.every(s=>!s.unsafe),'unsafe lens')
 assert.ok(shots.filter(s=>s.steps===28).every(s=>s.atRelease<8),'lost sustained corner drag')
 for(const s of shots.filter(s=>Math.abs(s.pixels)===620)){
   assert.ok(s.sweep*s.pixels>0,'reversed swipe '+JSON.stringify(s))
   assert.ok(Math.abs(s.sweep-s.pixels*.006*degree)<8,'incomplete long drag '+JSON.stringify(s))
 }
}

// Original touch sequence recorded at 951×585 during crossJab26. Each
// tuple contains press/release ticks at 60 Hz and the pressed control.
// Only the stick needs coordinates. No actor positions or state writes.
const streetBout=[
  [0,137,"pad",101.296,438.64],[139,143,"pad",94,533.36],[141,143,"KeyF"],[165,165,"KeyF"],
  [195,195,"KeyF"],[238,268,"KeyQ"],[270,270,"KeyF"],[302,323,"pad",82.676,442.655],
  [304,323,"ShiftLeft"],[325,346,"pad",87.961,441.609],[327,346,"ShiftLeft"],[348,369,"pad",96.758,441.285],
  [350,369,"ShiftLeft"],[371,392,"pad",97.489,441.336],[373,392,"ShiftLeft"],[394,415,"pad",93.898,441.2],
  [396,415,"ShiftLeft"],[417,438,"pad",92.377,441.229],[419,438,"ShiftLeft"],[440,461,"pad",93.492,441.203],
  [442,461,"ShiftLeft"],[463,484,"pad",94.2,441.2],[465,484,"ShiftLeft"],[486,486,"KeyF"],
  [524,550,"pad",65.836,520.84],[552,576,"pad",75.071,526.605],[578,578,"KeyG"],[628,647,"pad",108.039,443.457],
  [649,668,"pad",108.039,443.457],[670,689,"pad",108.039,443.457],[691,710,"pad",102.746,442.062],[712,731,"pad",98.163,441.394],
  [733,752,"pad",95.579,441.228],[754,773,"pad",94.452,441.202],[775,796,"pad",94.187,441.2],[777,796,"ShiftLeft"],
  [798,819,"pad",94.187,441.2],[800,819,"ShiftLeft"],[821,842,"pad",94.187,441.2],[823,842,"ShiftLeft"],
  [844,865,"pad",94.187,441.2],[846,865,"ShiftLeft"],[867,888,"pad",94.187,441.2],[869,888,"ShiftLeft"],
  [890,911,"pad",94.187,530.8],[892,911,"ShiftLeft"],[913,934,"pad",94.187,530.8],[915,934,"ShiftLeft"],
  [936,957,"pad",94.187,530.8],[938,957,"ShiftLeft"],[959,980,"pad",94.187,530.8],[961,980,"ShiftLeft"],
  [982,1003,"pad",94.187,530.8],[984,1003,"ShiftLeft"],[1005,1026,"pad",94.187,530.8],[1007,1026,"ShiftLeft"],
  [1028,1028,"KeyG"],[1079,1079,"KeyG"],[1130,1152,"pad",62.768,453.882],[1154,1154,"KeyC"],
  [1193,1193,"KeyG"],[1244,1275,"KeyQ"],[1284,1284,"KeyF"],[1355,1355,"KeyF"],
  [1388,1407,"pad",106.16,529.118],[1409,1428,"pad",103.135,529.859],[1430,1449,"pad",98.776,530.545],[1451,1470,"pad",95.969,530.757],
  [1472,1491,"pad",94.633,530.796],[1493,1512,"pad",94.303,530.799],[1514,1533,"pad",94.303,530.799],[1535,1554,"pad",94.303,530.799],
  [1556,1577,"pad",94.303,530.799],[1558,1577,"ShiftLeft"],[1579,1600,"pad",94.303,530.799],[1581,1600,"ShiftLeft"],
  [1602,1623,"pad",94.303,530.799],[1604,1623,"ShiftLeft"],[1625,1646,"pad",94.303,530.799],[1627,1646,"ShiftLeft"],
  [1648,1669,"pad",94.303,530.799],[1650,1669,"ShiftLeft"],[1671,1692,"pad",94.303,530.799],[1673,1692,"ShiftLeft"],
  [1694,1715,"pad",94.303,530.799],[1696,1715,"ShiftLeft"],[1717,1717,"KeyG"],[1768,1768,"KeyF"],
  [1839,1839,"KeyF"],[1910,1910,"KeyG"],[1995,1995,"KeyF"],[2028,2047,"pad",94.303,530.799]
]
// 60 Hz touch edges from the actual screen-relative fight. Include the
// jump release under the first held thumb. No lookup of moving targets
// and no changes to character, clock, animation or camera state.
const screenBout=[
  [0,95,"pad",96.944,441.2],[48,51,"Space",825.5,459.5],[97,97,"KeyF",821.5,520.5],[134,164,"KeyQ",56,388],
  [166,166,"KeyF",821.5,520.5],[207,207,"KeyC",111,388],[246,246,"KeyF",821.5,520.5],[284,315,"KeyQ",56,388],
  [323,323,"KeyG",826,401],[374,393,"pad",96.5,441.27],[395,414,"pad",100.064,441.612],[416,435,"pad",101.849,441.893],
  [437,456,"pad",99.624,441.554],[458,477,"pad",96.861,441.291],[479,498,"pad",95.146,441.215],[500,519,"pad",94.354,441.201],
  [521,542,"pad",94.162,441.2],[523,542,"ShiftLeft",890,514],[544,565,"pad",94.162,441.2],[546,565,"ShiftLeft",890,514],
  [567,588,"pad",94.162,441.2],[569,588,"ShiftLeft",890,514],[590,611,"pad",94.162,441.2],[592,611,"ShiftLeft",890,514],
  [613,613,"KeyF",821.5,520.5],[651,655,"pad",61.128,505.849],[653,655,"KeyG",826,401],[737,741,"pad",130.844,475.181],
  [739,741,"KeyG",826,401],[823,827,"pad",130.878,475.296],[825,827,"KeyG",826,401],[871,890,"pad",94.529,441.203],
  [892,911,"pad",90.77,441.317],[913,932,"pad",82.838,442.613],[934,953,"pad",79.961,443.457],[955,974,"pad",79.961,443.457],
  [976,995,"pad",79.961,443.457],[997,1016,"pad",79.961,443.457],[1018,1039,"pad",79.961,443.457],[1020,1039,"ShiftLeft",890,514],
  [1041,1062,"pad",79.961,443.457],[1043,1062,"ShiftLeft",890,514],[1064,1085,"pad",79.961,443.457],[1066,1085,"ShiftLeft",890,514],
  [1087,1108,"pad",79.961,443.457],[1089,1108,"ShiftLeft",890,514],[1110,1131,"pad",79.961,443.457],[1112,1131,"ShiftLeft",890,514],
  [1133,1154,"pad",79.961,443.457],[1135,1154,"ShiftLeft",890,514],[1156,1177,"pad",79.961,443.457],[1158,1177,"ShiftLeft",890,514],
  [1179,1200,"pad",79.961,443.457],[1181,1200,"ShiftLeft",890,514],[1202,1223,"pad",92.644,441.221],[1204,1223,"ShiftLeft",890,514],
  [1225,1246,"pad",108.039,443.457],[1227,1246,"ShiftLeft",890,514],[1248,1269,"pad",103.889,442.305],[1250,1269,"ShiftLeft",890,514],
  [1271,1292,"pad",91.238,441.285],[1273,1292,"ShiftLeft",890,514],[1294,1315,"pad",88.854,441.497],[1296,1315,"ShiftLeft",890,514],
  [1317,1338,"pad",93.563,441.202],[1319,1338,"ShiftLeft",890,514],[1340,1361,"pad",97.363,530.674],[1342,1361,"ShiftLeft",890,514],
  [1363,1384,"pad",96.071,530.752],[1365,1384,"ShiftLeft",890,514],[1386,1407,"pad",93.182,530.793],[1388,1407,"ShiftLeft",890,514],
  [1409,1430,"pad",90.723,530.68],[1411,1430,"ShiftLeft",890,514],[1432,1453,"pad",91.977,530.754],[1434,1453,"ShiftLeft",890,514],
  [1455,1455,"KeyF",821.5,520.5],[1488,1515,"pad",68.411,449.227],[1517,1544,"pad",76.702,444.674],[1546,1567,"pad",85.296,442.054],
  [1569,1569,"KeyG",826,401],[1620,1639,"pad",108.039,528.543],[1641,1660,"pad",108.039,528.543],[1662,1681,"pad",104.499,529.552],
  [1683,1702,"pad",99.031,530.517],[1704,1723,"pad",95.907,530.759],[1725,1744,"pad",94.544,530.797],[1746,1765,"pad",94.224,530.799],
  [1767,1788,"pad",94.224,530.799],[1769,1788,"ShiftLeft",890,514],[1790,1811,"pad",94.224,530.799],[1792,1811,"ShiftLeft",890,514],
  [1813,1834,"pad",94.224,530.799],[1815,1834,"ShiftLeft",890,514],[1836,1857,"pad",92.671,530.78],[1838,1857,"ShiftLeft",890,514],
  [1859,1880,"pad",92.6,530.778],[1861,1880,"ShiftLeft",890,514],[1882,1903,"pad",94.141,530.8],[1884,1903,"ShiftLeft",890,514],
  [1905,1926,"pad",94.752,530.794],[1907,1926,"ShiftLeft",890,514],[1928,1932,"pad",127.667,504.469],[1930,1932,"KeyF",821.5,520.5],
  [2003,2003,"KeyF",821.5,520.5]
]
async function replayBout(){
 assert.ok(cdp&&viewport.width===951&&viewport.height===585)
 const buttons={KeyF:{x:822,y:521},KeyQ:{x:56,y:388},KeyG:{x:826,y:401},KeyC:{x:111,y:388},ShiftLeft:{x:890,y:514}},active=[]
 const screen=process.env.REPLAY_SCREEN==='1'
 const rise=screen&&process.env.RISE_VIEW==='1'
 // Leave the opponent room to regain footing. Turn with a real swipe and
 // stay still through the recovery before resuming the rest of the tape.
 const sequence=rise?screenBout.filter(([tick])=>tick<871||tick>=1156):screen?screenBout:streetBout
 const startAt=(screen?5:4)/60
 const at=async n=>{
  const t=startAt+n/60
  if((await last()).age<t-1/60)await untilAge(t-1/60)
 }
 try{
  for(let i=0;i<sequence.length;i++){
   const [down,up,k,x,y]=sequence[i]
   if(rise&&down===1156){
     await at(876)
     report.riseLook=await dragOrbit(-145,14)
   }
   await at(down)
   active.push(screen||k==='pad'?{x,y}:buttons[k])
   await touch('touchStart',...active)
   if(sequence[i+1]?.[0]<up){
    if(screen&&sequence[i+1][1]<up){
     const [press,lift,button,x2,y2]=sequence[++i]
     assert.equal(button,'Space')
     await at(press);await touch('touchStart',...active,{x:x2,y:y2})
     await at(lift)
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{x:x2,y:y2,id:2}]})
     await at(up);await release();active.length=0
     continue
    }
    assert.equal(sequence[i+1][1],up)
    continue
   }
   if(up>down)await at(up)
   await release();active.length=0
  }
 }finally{if(active.length)await release()}
 await keep(screen?1.45:.92)
 const trace=await readTrace(),press=trace.inputs.filter(e=>e.type==='pointerdown'&&e.frame&&(!rise||e.control!=='world'))
 if(rise){
   const drag=trace.inputs.filter(e=>e.frame&&e.control==='world')
   assert.ok(drag.length>=3&&drag.every(e=>e.trusted))
   assert.ok(Math.abs(report.riseLook.fromPresented-report.riseLook.expected)<1)
   assert.ok(trace.frames.some(f=>f.age>14&&f.age<15&&f.targetHp===0))
   const held=trace.frames.filter(f=>f.age>=16.98&&f.age<=17.28)
   const fallen=trace.frames.find(f=>f.age>14&&f.age<15&&f.targetHp===0&&f.impact)?.impact.id
   assert.ok(fallen&&held.length>=14&&held.every(f=>f.safeCamera&&f.speed===0&&
     f.other?.id===fallen&&f.other.visible))
   report.riseHold=held.map(f=>[f.frame,f.age,f.bearing,f.other?.id,f.other?.visible])
 }
 const signature=sequence.map(e=>e[2])
 const errors=press.map((e,i)=>e.frame-press[0].frame-sequence[i][0])
 report.replay={sha:sha(JSON.stringify(sequence)),startAt,presses:press.length,first:press[0].frame,driftTicks:errors,summary:summarizeFight(trace)}
 console.log('replay',press.length,Math.min(...errors),Math.max(...errors),report.replay.summary.contacts.length)
 assert.deepEqual(press.map(e=>e.control),signature)
 if(screen)assert.ok(press.every(({x,y},i)=>Math.hypot(x-sequence[i][3],y-sequence[i][4])<.01))
 assert.ok(report.replay.summary.contacts.length>=3,'no opening exchange')
 assert.ok(press.every(e=>e.trusted)&&trace.frames.at(-1).age-startAt>34)
}

// Keep the same strip of the real divider under the actor. The general
// roaming script can choose a bypass if a longer jump changes its stride.
async function dividerCrossings(end){
  const shots=report.crossings=[]
  const run=await point('#touch .run'),jump=await point('#touch .jump')
  for(let i=0;i<6;i++){
    const west=i%2===0,sign=west?-1:1
    const near=west?-2.53:-7.54,far=west?-10.82:1.03
    const pt=await stickWorld(sign,0,.325)
    const approach=async x=>wait(({watch,arg})=>{
     const d=watch.frames.at(-1)
     return (d.x-arg.x)*arg.sign>=0&&d
    },{x,sign},9500)
    if(!cdp)await p.keyboard.down('Shift')
    try{
      await start(pt)
      if(cdp)await touch('touchStart',pt,run)
      await approach(near)
      if(i===1||i===4)await keep(.45)
      const at=await last()
      if(cdp)await touch('touchStart',pt,run,jump)
      else await p.keyboard.press('Space')
      const launch=await wait(({watch,arg})=>{
        const d=watch.frames.at(-1);return d.frame>arg&&d.action==='vault'&&d
      },at.frame,1200)
      const landed=await wait(({watch,arg})=>{
        const d=watch.frames.at(-1);return d.frame>arg&&d.action!=='vault'&&d
      },launch.frame,2500)
      const shot={from:at.frame,first:launch.frame,to:landed.frame,x:at.x,z:at.z,startSpeed:at.speed,endX:landed.x,endZ:landed.z,sec:landed.age-at.age}
      shots.push(shot)
      console.log('divider',JSON.stringify(shot))
      assert.ok((landed.x-(west?-6.67:-3.41))*sign>0,'did not clear both faces')
      await approach(far)
    }finally{
      await release()
      if(!cdp)await p.keyboard.up('Shift')
    }
    await keep(.41)
    if(i===1||i===3)await dragOrbit(i===1?222:-222,16)
  }
  if((await last()).age<end)await exploreUntil(end)
}

// Pick the loose can at spawn or walk to the bin or crate. No placement,
// no forced damage and no look writes. A real drag selects the target.
async function throwAtPasserby(){
 const kind=action==='cast'||action==='median'?'can':action
 const before=await last()
 if(kind!=='can'){
   await walk(.235,kind==='bin'?-.265:.21,({watch,arg})=>{
    const f=watch.frames.at(-1)
    return f.hud==='pick'&&f.near?.includes(arg)&&f
   },kind)
   await keep(.18)
 }
 const approach=await last(),item=approach.near
 console.log('pick',item,approach.x,approach.z,approach.other?.gap,approach.yaw)
 assert.ok(approach.hud==='pick'&&item?.includes(kind))
 await p.locator('#touch .use').tap()
 const held=await wait(({watch,arg})=>{const d=watch.frames.at(-1);return d.held===arg&&d},item)
 if(kind!=='bin')await dragOrbit(kind==='crate'?-3:-34,5)
 const selected=await wait(({watch})=>{const d=watch.frames.at(-1);return d.aiming&&d},null,2600)
 await untilAge(held.age+(kind==='can'?.89:kind==='bin'?.13:1.04))
 const aimed=await last()
 console.log('aim',item,selected.aiming,aimed.aiming,aimed.other?.gap,aimed.yaw)
 assert.equal(aimed.aiming,selected.aiming)
 await p.locator('#touch .use').tap()
 const release=await wait(({watch})=>{const d=watch.frames.at(-1);return d.thrown>=1&&d})
 await keep(1.78)
 const {frames,inputs}=await readTrace()
 const hit=frames.find(d=>d.impact?.kind==='throw'&&d.impact.id===selected.aiming)
 const marks=frames.filter((f,i)=>f.blood?.hits>(frames[i-1]?.blood?.hits??0)&&f.blood?.kind==='throw')
 report.cast={item,target:selected.aiming,held:held.frame,thrown:release.frame,hit:hit?.frame,
  first:marks[0]?.frame,count:marks.length,measured:marks[0]?.blood?.measuredThrows,cloth:marks[0]?.blood?.cloth?.hits,life:hit?.targetHp,receiver:hit?.impact?.id,trusted:inputs.every(e=>e.trusted)}
 console.log('throw result',JSON.stringify(report.cast))
 assert.ok(hit&&hit.targetHp<60&&report.cast.trusted,'no damage to selected NPC')
 assert.equal(marks.length,process.env.BLOOD==='off'?0:1)
 if(marks.length)assert.equal(marks[0].frame,hit.frame,'blood detached from damage tick')
 await keep(1.5)
 if((await last()).hostiles)await holdButton('guard',.92)
 if(action==='median')await dividerCrossings(before.age+31.2)
 else await exploreUntil(before.age+31.2)
 const end=await last()
 assert.ok(end.thrown===1&&!end.held&&end.age-before.age>=30)
}

/** Do not release the moving thumb to change direction. Changing the
 * held run finger is an independent event, including a real touchEnd. */
async function continuity(){
 const run=await point('#touch .run'),jump=await point('#touch .jump')
 const lift=(pt,id)=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{...pt,id}]})
 const t0=(await last()).age
 const path=report.continuity=[]
 // dx/dy are fractions of the pad diameter. +Y is toward the camera.
 // A short strip in front of the shops avoids the tree at x=39.2.
 // Mirror repeated reversals, and include short side steps in both
 // directions. Keep the collision-inclusive continuity route unchanged.
 const steps=action==='relaunch'?[
   // Release the jump button in mid-air, then press again just as the
   // knees start to yield. No pose, clock or placement overrides.
   ...Array.from({length:10},(_,i)=>{
     const y=i%2?.34:-.34
     return [['walk-in',.32,0,y],['run-up',.48,0,y,1],['jump',.22,0,y,1,1],
       ['float',i%4<2?.54:.60,0,y,1],['repeat',.80,0,y,1,1],
       ['load',.31,0,y,1],['recover',.33,0,y],['release',.63]]
   }).flat()
 ]:action==='landings'?[
   // Alternate front and rear views using the stick alone. Every pass
   // includes a real takeoff, held sprint on contact and a walking exit.
   ...Array.from({length:10},(_,i)=>{
     const y=i%2?.34:-.34
     return [['walk-in',.39,0,y],['run-up',.70,0,y,1],['takeoff',.79,0,y,1,1],
       ['load',.48,0,y,1],['recover',.35,0,y],['release',.58]]
   }).flat()
 ]:action==='pivot'?[
   // With the thumb held down, vary which shoe is in stance when
   // reversing. Offset the return direction on successive passes.
   ...[.84,1.04,1.21,1.38].flatMap((s,i)=>{
     const side=i%2?-.077:.077
     return [
       ['approach',s,0,-.34],['turn',s,side,.334],['recover',s,-side,-.334],
       ['return',s,0,.34],['stand',.78]
     ]
   }),
   ['approach',1.12,0,-.34],['short-turn',.13,0,.34],['check',.15],
   ['walk-on',1.22,0,.34],['settle',1.05],['walk',1.21,0,-.34],
   ['rush',1.43,0,-.34,1],['leap',.79,0,-.34,1,1],['land',.76,0,-.34,1],
   ['pivot',1.25,0,.34,1],['home',2.21,0,.34],['rest',1.22]
 ]:action==='interrupt'?[
   ...[-1,1,-1,1].flatMap((d,i)=>[
     ['run-in',1.32,0,d*.34,1],['countersteer',[.15,.1,.183,.117][i],0,-d*.34,1],['cut-release',1.15]
   ]),
   ...[-1,1,-1,1].flatMap((d,i)=>[
     ['walk-in',1.88,0,d*.34],['half-turn',i<2?.075:.15,0,-d*.34],['release',.05],
     ['walk-on',.88,0,-d*.34],['settle',.93]
   ]),
   ['walk',1.25,0,-.34],['sprint',1.27,0,-.34,1],['jump',.78,0,-.34,1,1],
   ['land',.64,0,-.34,1],['halt',.9],['return',1.89,0,.34,1],['halt',1.24]
 ]:action==='brake'?[
   ['walk',1.32,0,-.34],['jog',.86,0,-.34,1],['stop',1.25],
   ['sprint',1.28,0,.34,1],['stop',1.18],
   ['sprint',1.54,0,-.34,1],['stop',1.14],
   ['sprint',1.33,0,.34,1],['stop',1.33],
   ['walk',1.07,0,-.32],['stop',1.1],
   ['sprint',1.21,0,.34,1],['stop',.11],
   ['restart',.55,0,.34,1],['stop',1.04],
   ['open',1.12,0,-.34],['sprint',1.2,0,-.34,1],['jump',.82,0,-.34,1,1],
   ['land',.81,0,-.34,1],['stop',1.42],
   ['turn-around',1.35,0,.34,1],['stop',1.15],
   ['sprint',1.37,0,-.34,1],['pivot',1.5,0,.34,1],['gather',1.51],
   ['walk-home',1.75,0,.34],['settle',1.35]
 ]:action==='shuttle'?[
   ['walk-out',1.9,0,-.34],['accelerate',1.38,0,-.34,1],['pivot',1.22,0,.34,1],
   ['ease',1.52,0,.34],['walk-back',1.5,0,-.34],['settle',1.08],
   ['open',1.42,0,-.34],['cut-left',.42,-.34,0],['cross',.46,.34,0],
   ['go',.76,0,-.34,1],['plant',1.44,0,.34,1],['slow',1.1,0,.34],['settle',.95],
   ['walk',1.03,0,-.21],['arc-in',.5,-.24,-.24],['arc-out',.5,.24,-.24],
   ['sprint',1.6,0,-.34,1],['pivot',1.36,0,.34,1],['slow',1.24,0,.34],
   ['check',1.05,0,-.34],['settle',.94],
   ['run',1.04,0,.34,1],['reverse',1.18,0,-.34,1],['jump',.88,0,-.35,1,1],
   ['land',.78,0,-.34],['walk-home',2.95,0,.34],['settle',1.27]
 ]:[
   ['walk',1.4,0,-.34],['accelerate',1.45,0,-.34,1],['cut-left',.62,-.34,0,1],
   ['cut-back',.8,.34,0,1],['turn-away',.89,0,-.35,1],['decelerate',1.33,0,-.35],
   ['rush',1.12,0,-.35,1],['running-pivot',1.2,0,.35,1],['release',.65],
   ['run',1.35,0,.34,1],['bend',.9,.1,.34,1],['switch',.7,-.16,.34,1],
   ['ease',1.1,0,.34],['reverse',.83,0,-.34],['gather',.52],
   ['walk',.95,0,-.35],['bend45',.76,.245,-.245],['cut135',.94,0,.34],
   ['cross',1.15,-.312,.112],['turn90',1.25,.12,.321],['gather',.59],
   ['gradual',1.4,0,-.164],['open',.94,0,-.35],['rush',.98,0,-.35,1],
   ['arc1',.66,.16,-.332,1],['arc2',.78,-.2,-.31,1],['arc3',.91,.14,-.32,1],
   ['leap',.84,0,-.35,1,1],['recover',.73,0,-.35,1],['switch',1.32,0,.35,1],
   ['walk-home',1.23,0,.35],['recover',1.34]
 ]
 let active=false,fast=false,air=false
 try{
  for(const [name,s,dx,dy,r,j] of steps){
    const a=await last()
    if(dx===undefined){
      if(active)await release()
      if(fast&&!cdp)await p.keyboard.up('Shift')
      active=fast=air=false
    }else{
      // Repeat the same route at a partial thumb throw to exercise
      // the actual jog band, without changing the player's speed.
      const scale=action==='jog'&&r&&!j?.65:1
      const pt=await point('#pad',dx*scale,dy*scale)
      if(!active)await start(pt)
      else if(!cdp)await p.mouse.move(pt.x,pt.y)
      else{
        if(air&&!j)await lift(jump,3)
        if(fast&&!r)await lift(run,2)
        await touch('touchMove',pt,...fast&&r?[run]:[])
      }
      if(cdp){
        if(!fast&&r)await touch('touchStart',pt,run)
        if(j)await touch('touchStart',pt,run,jump)
      }else{
        if(fast!==!!r)await p.keyboard[r?'down':'up']('Shift')
        if(j)await p.keyboard.press('Space')
      }
      active=true;fast=!!r;air=!!j
    }
    const b=await untilAge(a.age+s)
    path.push({name,from:a.frame,to:b.frame,x:b.x,z:b.z,heading:b.heading,action:b.action,speed:b.speed,
      t:b.age-t0,travel:Math.hypot(b.x-a.x,b.z-a.z)})
  }
 }finally{if(active)await release();if(!cdp)await p.keyboard.up('Shift')}
 const {frames,inputs}=await readTrace()
 const clips={},actions={}
 for(const d of frames){
   const clip=d.locomotion?.clip
   if(clip&&d.locomotion.influence>.05)clips[clip]=(clips[clip]??0)+1
   actions[d.action]=(actions[d.action]??0)+1
 }
 report.contactRun={clips,actions,seconds:frames.at(-1).age-t0,
   heldInputs:inputs.filter(e=>e.control==='pad'&&e.type==='pointerdown').length,
   trusted:inputs.every(e=>e.trusted),samples:frames.length}
 console.log(report.contactRun)
 assert.equal(report.contactRun.heldInputs,action==='landings'||action==='relaunch'?10:action==='pivot'?7:action==='interrupt'?14:action==='brake'?11:4,'stick must stay down across all direction and run changes')
 if(action==='landings'||action==='relaunch'){
   const landings=frames.filter((d,i)=>frames[i-1]?.action==='jump'&&d.action!=='jump')
   assert.equal(landings.length,action==='relaunch'?20:10,'each pass must return from a real jump')
   assert.ok(landings.every(d=>d.speed>5&&d.action==='run'&&d.locomotion?.clip==='B18'),'missing sprint contact')
   if(action==='relaunch'){
     const jumps=frames.filter((d,i)=>frames[i-1]?.action!=='jump'&&d.action==='jump')
     const gaps=report.groundTimes=landings.filter((_,i)=>i%2===0).map((d,i)=>jumps[i*2+1].age-d.age)
     assert.ok(gaps.every(s=>s>0&&s<.2),'second jump must interrupt the first landing')
   }
   report.landings=landings.map(({frame,age,x,z,speed})=>({frame,age,x,z,speed}))
 }
 if(action==='pivot')assert.ok(clips.B15>72,'walking reversal must reach the rendered character')
 assert.ok(report.contactRun.seconds>30&&report.contactRun.trusted)
 assert.ok(actions.jump&&actions.walk&&actions.run&&path.reduce((s,d)=>s+d.travel,0)>30)
}
try{
  browser=engine==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  p=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,...recording(out,viewport.width,viewport.height)})
  if(process.env.GL_BYTES==='1')await p.addInitScript(countUploads)
  if(engine==='chromium')cdp=await p.context().newCDPSession(p)
  p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
  const query=new URLSearchParams({diagnostics:'1',contacts:'1',renderer:process.env.BACKEND??'webgl'})
  if(process.env.FIGURE)query.set('figure',process.env.FIGURE)
  if(process.env.COMBAT)query.set('combat',process.env.COMBAT)
  if(process.env.RESPONSE)query.set('response',process.env.RESPONSE)
  if(process.env.VAULT)query.set('vault',process.env.VAULT)
  if(process.env.BLOOD)query.set('blood',process.env.BLOOD)
  if(process.env.STRIKE)query.set('strike',process.env.STRIKE)
  if(process.env.SEQUENCE)query.set('sequence',process.env.SEQUENCE)
  if(process.env.MOTION)query.set('motion',process.env.MOTION)
  if(process.env.STOP==='classic')query.set('stop','classic')
  if(['precision','lane','classic'].includes(process.env.STEERING))query.set('steering',process.env.STEERING)
  if(process.env.FALL)query.set('fall',process.env.FALL)
  if(process.env.RISE==='planted'||process.env.RISE==='extended')query.set('rise',process.env.RISE)
  if(process.env.PACE)query.set('pace',process.env.PACE)
  if(process.env.VEHICLE)query.set('vehicle',process.env.VEHICLE)
  const response=await p.goto(local.url+'?'+query,{waitUntil:'domcontentloaded'})
  assert.equal(sha(await response.body()),files['index.html'])
  watch=await p.evaluateHandle(observe)
  await enterGame(p,{touch:action==='stopguard'||action==='coast'})
  await p.locator('body[data-ready=yes]').waitFor({timeout:90000})
  await wait(({watch})=>watch.frames.length>1)
  report.initial=await last()
  if(process.env.PACE)assert.equal(report.initial.locomotion.pace,process.env.PACE)
  if(process.env.FIGURE)assert.equal(report.initial.figure,process.env.FIGURE)
  if(action==='drive'||action==='crash'||action==='camera')await driving()
  else if(action==='journey')await fullPlay()
  else if(action==='circuit')await fullPlay(footCircuit())
  else if(action==='endurance')await endurance()
  else if(action==='transfer')await transfer()
  else if(action==='parklook')await parkingView()
  else if(action==='cast'||action==='bin'||action==='crate'||action==='median')await throwAtPasserby()
  else if(action==='road')await roadTest()
  else if(action==='coast')await coastTest()
  else if(action==='continuity'||action==='shuttle'||action==='brake'||action==='interrupt'||action==='jog'||action==='pivot'||action==='landings'||action==='relaunch')await continuity()
  else if(action==='walk')await streetWalk()
  else if(action==='fight'||action==='grounding')await fight()
  else if(action==='replay')await replayBout()
  else if(action==='chain')await chain()
  else if(action==='rearcombo')await rearCombo()
  else if(action==='stopguard')await stopGuard()
  else await rear()
  assert.deepEqual(errors,[])
  if(process.env.GL_BYTES==='1'){
    report.uploads=await p.evaluate(()=>globalThis.__uploadBins)
    assert.ok(report.uploads&&Object.keys(report.uploads).length,'missing WebGL2 uploads')
  }
  report.complete=true
}finally{
  try{
    if(watch)await writeFile(join(out,'trace.json'),JSON.stringify(await readTrace()))
    if(p)await closePage(p,out,action,report)
  }finally{
    if(browser)await browser.close()
    await local.close()
    await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  }
}
