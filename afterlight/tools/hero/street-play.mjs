// End-to-end public controls. Read diagnostics, never move a player or object by script.
import {closePage,recording} from './street-video.mjs'
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium,webkit} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const name=process.argv[2],driver=process.env.ENGINE==='webkit'?webkit:chromium
assert.match(name,/^[a-z0-9-]+$/)
const root=process.env.RELEASE??'dist',backend=process.env.RENDERER??'webgl'
const {build}=JSON.parse(await readFile(root+'/version.json'))
const directory='evidence/roma/'+name+'/'+driver.name()+'-play-'+backend
await mkdir(directory,{recursive:true})
const local=process.env.SITE?null:await host(root,'/GTAMO-play/'),url=local?.url??process.env.SITE
const browser=await driver.launch(driver===chromium?{channel:'chromium'}:{})
const errors=[],events=[]
const task=process.env.TASK??'prop'
const script=createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex')
const report={build,script,origin:local?'loopback':url,driver:driver.name(),version:browser.version(),
 task,backend,at:new Date().toISOString(),offline:false,mobileEmulation:true,physicalDevice:false,events,errors}
const p=await browser.newPage({...recording(directory),viewport:{width:669,height:867},hasTouch:true,isMobile:true,deviceScaleFactor:1})
p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
const read=()=>p.locator('#diagnostics').evaluate(o=>JSON.parse(o.textContent))
const see=async(label,save=true)=>{
 const {x,z,speed,action,drive,life,streetPlay,frame,age,draws,triangles,geo,textures,safeCamera}=await read()
 events.push({label,frame,age,x,z,speed,action,drive,life,streetPlay,safeCamera,draws,triangles,geo,textures})
 console.log(label,frame,x.toFixed(2),z.toFixed(2),action,streetPlay?.prompt,streetPlay?.pose,streetPlay?.held)
 if(save){
   const png=await p.screenshot({path:directory+'/'+label+'.png',timeout:9000})
   events.at(-1).pngSha256=createHash('sha256').update(png).digest('hex')
 }
 return events.at(-1)
}
const wait=async(test,arg,timeout=12500)=>p.waitForFunction(test,arg,{timeout})
async function ready(){
 const response=await p.goto(url+'?diagnostics=1&renderer='+backend,{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),200)
 report.start=await enterGame(p)
 assert.equal(report.start,'#newGame')
 await p.locator('body[data-ready=yes]').waitFor({timeout:90000})
 assert.equal(await p.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
 if(process.env.OFFLINE==='1'){
   await p.locator('body[data-offline=ready]').waitFor({timeout:120000})
   await p.context().setOffline(true)
   const offline=await p.reload({waitUntil:'domcontentloaded',timeout:60000})
   assert.equal(offline.status(),200)
   report.restart=await enterGame(p)
   assert.equal(report.restart,'#continueGame')
   await p.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:60000})
   assert.ok(await p.evaluate(()=>!!navigator.serviceWorker.controller))
   assert.equal(await p.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
   report.offline=true
 }
 report.renderer=(await read()).backend
 const state=await see('spawn')
 assert.ok(await p.locator('#touch .use').isVisible(),'default public street needs a touch interaction')
 assert.ok(state.life&&state.streetPlay,'default public street must run the actual life simulation')
 assert.ok(state.life.people>0)
 assert.equal(state.streetPlay.items,17)
 assert.equal(state.streetPlay.near,'N-can-24.48')
}
async function layouts(name){
 const batches=report.layouts??=[]
 const isChromium=driver===chromium
 const session=isChromium?await p.context().newCDPSession(p):null
 for(const {id,width,height} of duo){
   const safe=!isChromium?{left:0,right:0,top:0,bottom:0}:width>height?
     {left:id.endsWith('large')?12:45,right:id.endsWith('large')?45:12,top:12,bottom:23}:
     {left:7,right:34,top:30,bottom:25}
   await session?.send('Emulation.setSafeAreaInsetsOverride',{insets:safe})
   await p.setViewportSize({width,height})
   await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f,(await read()).frame+5)
   const items=await p.evaluate(({safe,name})=>{
     const d=JSON.parse(document.querySelector('#diagnostics').textContent)
     const invalid=[],boxes=[]
     for(const el of document.querySelectorAll('#guidePin,#openCreator,#heroView,#menu,#mapButton,#pad,#touch button')){
       const rect=el.getBoundingClientRect()
       if(!rect.width||getComputedStyle(el).visibility==='hidden')continue
       const {left,top,right,bottom,width,height}=rect,control=el.dataset.key??el.id
       if(width<43.98||height<43.98||left<safe.left-.1||right>innerWidth-safe.right+.1||
          top<safe.top-.1||bottom>innerHeight-safe.bottom+.1)invalid.push(control+' bounds')
       if(!el.contains(document.elementFromPoint(left+width/2,top+height/2)))invalid.push(control+' covered')
       if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)invalid.push(control+' clipped text')
       for(const a of boxes)if(Math.min(a.right,right)-Math.max(a.left,left)>.25&&
           Math.min(a.bottom,bottom)-Math.max(a.top,top)>.25)invalid.push(control+' overlaps '+a.control)
       boxes.push({control,left,right,top,bottom})
     }
     const keys=boxes.map(b=>b.control)
     for(const key of ['mapButton','pad','KeyE','ShiftLeft',...(name==='carry'?['KeyH']:[name==='drive'?'BrakeReverse':'Space']),
        ...(name==='talk'?['KeyF','KeyG','KeyQ','KeyC']:[])])if(!keys.includes(key))invalid.push('no '+key)
     if(name==='drive'&&(!d.drive||!d.safeCamera||document.querySelector('#driving').hidden))invalid.push('driver state')
     if(name==='drive'&&(document.querySelectorAll('#touch .jump[data-key="BrakeReverse"][aria-label="煞車"]').length!==1||
        document.querySelector('#touch .reverse,#touch [data-key="Reverse"],#touch [data-key="Space"]')||
        keys.filter(k=>k==='BrakeReverse').length!==1))invalid.push('driver brake binding')
     if(name==='talk'&&!d.streetPlay.dialogue)invalid.push('lost conversation')
     if(name==='carry'&&!d.streetPlay.held)invalid.push('lost grip')
     if(document.querySelectorAll('#touch .pressed').length||document.querySelector('#stick').style.transform)invalid.push('residual input')
     return {boxes,invalid}
   },{name,safe})
   batches.push({id,name,safe,...items})
   if(items.invalid.length)console.log('layout',id,name,items.invalid)
   if(!id.endsWith('large'))await see(name+'-'+id)
 }
 await session?.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,left:0,right:0,bottom:0}})
 await session?.detach()
 await p.setViewportSize({width:669,height:867})
 assert.deepEqual(batches.flatMap(b=>b.invalid),[])
 console.log(name,'Duo checks',batches.filter(b=>b.name===name).length)
}

const angle=n=>Math.atan2(Math.sin(n),Math.cos(n))
// The controller can agree with the chassis while the rendered eye still orbits.
async function chase(){
 const {frame,age,drive,speed,x,z,heading,yaw,camera,target,safeCamera}=await read()
 assert.equal(drive,task)
 assert.equal(safeCamera,true)
 const dx=target[0]-camera[0],dz=target[2]-camera[2]
 const bearing=Math.atan2(dx,dz),tilt=Math.atan2(camera[1]-target[1],Math.hypot(dx,dz))
 assert.ok(Math.hypot(target[0]-x,target[2]-z)<.002&&Math.hypot(dx,dz)>1,'camera lost vehicle')
 assert.ok(Math.abs(angle(yaw-heading))<1e-6&&Math.abs(angle(bearing-heading))<.08,'vehicle chase lost')
 return {frame,age,drive,speed,x,z,heading,yaw,camera,target,safeCamera,bearing,tilt}
}
async function driveLock(){
 await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>=f+6,(await read()).frame)
 const path=await p.evaluate(()=>{
   const world=document.querySelector('#world')
   for(const row of [.36,.43,.32,.48]){
     const x=Math.round(innerWidth*.73),y=Math.round(innerHeight*row)
     const points=Array.from({length:5},(_,i)=>({x:x-58*i/4,y:y+24*i/4,id:21}))
     if(points.every(a=>a.x>innerWidth/2&&document.elementFromPoint(a.x,a.y)===world))
       return {points,width:innerWidth,height:innerHeight}
   }
   throw Error('no clear right-side canvas drag')
 })
 const before=await chase(),[from,...steps]=path.points
 assert.equal(before.speed,0)
 const cdp=driver===chromium?await p.context().newCDPSession(p):null
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 let held
 try{
   if(cdp)await send('touchStart',[from])
   else{await p.mouse.move(from.x,from.y);await p.mouse.down()}
   for(const point of steps){
     if(cdp)await send('touchMove',[point])
     else await p.mouse.move(point.x,point.y)
   }
   await wait(t=>JSON.parse(document.querySelector('#diagnostics').textContent).age>=t+.28,(await read()).age)
   held=await chase()
 }finally{
   if(cdp){try{await send('touchEnd',[])}finally{await cdp.detach()}}
   else await p.mouse.up()
 }
 await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>=f+4,held.frame)
 const after=await chase()
 report.driveLock={...path,input:cdp?'cdp-touch':'mouse',before,held,after}
 for(const d of [held,after]){
   assert.ok(d.speed===0&&Math.hypot(d.x-before.x,d.z-before.z)<.002,'driver drag moved vehicle')
   assert.ok(Math.abs(angle(d.heading-before.heading))<.001,'driver drag steered vehicle')
   assert.ok(Math.abs(angle(d.bearing-before.bearing))<.012&&Math.abs(d.tilt-before.tilt)<.012,'driver drag orbited eye')
 }
}
async function foldDrive(){
 assert.equal(driver,chromium)
 const session=await p.context().newCDPSession(p)
 const points=await p.evaluate(()=>['#pad','#touch .run','#world'].map((s,i)=>{
   const o=document.querySelector(s),r=o.getBoundingClientRect()
   const x=r.left+r.width*(i===2?.58:.5),y=r.top+r.height*(i===2?.44:.5)
   if(!o.contains(document.elementFromPoint(x,y)))throw Error('blocked '+s)
   return {id:11+i,x,y}
 }))
 const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const base=await chase()
 await send('touchStart',points)
 points[0].x+=18;points[2].x-=20
 await send('touchMove',points)
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed>1)
 const moving=await chase()
 assert.ok(moving.speed>1&&moving.speed>base.speed)
 // A drag must not orbit the car. Only the steering finger can turn the view.
 const turn=angle(moving.heading-base.heading),look=angle(moving.bearing-base.bearing)
 assert.ok(Math.abs(turn)>.001&&Math.abs(look)>.001&&Math.abs(angle(look-turn))<.012,'eye did not follow steering')
 assert.ok(await p.locator('#touch .run.pressed').isVisible())
 await p.setViewportSize({width:382,height:580})
 await wait(()=>!document.querySelector('#touch .pressed')&&!document.querySelector('#stick').style.transform)
 const first=await chase()
 await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f,first.frame+10)
 const after=await chase()
 assert.ok(after.speed>=0&&after.speed<first.speed,'accelerator remained live after a fold')
 assert.ok(Math.abs(angle(after.heading-first.heading))<.085,'old stick kept steering after folding')
 await send('touchEnd',[])
 await session.detach()
 report.foldDrive={before:base.speed,first:first.speed,after:after.speed,turn,look,samples:{base,moving,first,after}}
 await see('drive-folded')
}
const tap=s=>p.locator('#touch .'+s).tap({timeout:5500})
// Check every submitted diagnostic frame. Waiting for a button to become
// visible before tapping would mask a lost press during a handover.
async function hands(){
 const attack=await p.locator('#touch .attack').boundingBox()
 assert.ok(attack&&attack.width>=44&&attack.height>=44)
 const trace=await p.evaluateHandle(()=>{
   const el=document.querySelector('#diagnostics'),play=document.querySelector('#play')
   const buttons=[...document.querySelectorAll('#touch :is(.attack,.kick,.guard,.evade)')]
   const frames=[],inputs=[]
   document.addEventListener('pointerdown',e=>inputs.push({frame:+el.dataset.frame,
     key:e.target.closest('button')?.dataset.key||e.target.closest('button')?.id||e.target.id,trusted:e.isTrusted}),
     {capture:true,passive:true})
   const sample=()=>{
     const {frame,streetPlay:s}=JSON.parse(el.textContent)
     const {held,pose,thrown}=s
     const keys=buttons.filter(b=>!b.hidden).length
     frames.push({frame,held,pose,thrown,keys,mode:play.dataset.controls,combat:play.dataset.combat})
   }
   new MutationObserver(sample).observe(el,{childList:true});sample()
   return {frames,inputs}
 })
 const picked=async()=>{
   await tap('use')
   await wait(()=>!!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held)
 }
 const punch=async()=>{
   await p.touchscreen.tap(attack.x+attack.width/2,attack.y+attack.height/2)
   await wait(f=>{
     const d=JSON.parse(document.querySelector('#diagnostics').textContent)
     return d.frame>f+5&&!d.streetPlay.pose
   },(await read()).frame)
 }
 const resume=async()=>{
   await p.locator('#menu').tap()
   await p.locator('#pause').waitFor({state:'visible'})
   await p.locator('#resume').tap()
   await p.locator('#pause').waitFor({state:'hidden'})
   await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held)
 }
 try{
   await picked()
   await tap('hail')
   await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held)
   await punch()
   await picked();await resume();await punch()
   await picked();await tap('use')
   await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.pose==='throw')
   await resume();await punch()
   assert.equal((await read()).streetPlay.thrown,0)
   await picked();await tap('use')
   await wait(()=>{const s=JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay
     return s.thrown===1&&!s.pose})
   await punch()
 }finally{
   report.hands=await trace.jsonValue()
   await trace.dispose()
 }
 const {frames,inputs}=report.hands
 assert.ok(inputs.every(e=>e.trusted))
 assert.equal(inputs.filter(e=>e.key==='KeyF').length,4)
 assert.equal(frames.filter((d,i)=>d.pose==='strike'&&frames[i-1]?.pose!=='strike').length,4)
 assert.ok(frames.some(d=>d.held&&d.pose==='throw')&&frames.some(d=>!d.held&&d.pose==='throw'))
 for(const d of frames){
   const busy=!!d.held||d.pose==='throw'
   assert.equal(d.keys,busy?0:4,'combat buttons at '+d.frame)
   assert.equal(d.combat,busy?'off':'on','combat mode at '+d.frame)
   assert.equal(d.mode==='carry',!!d.held,'carry mode at '+d.frame)
 }
 assert.equal(await p.locator('#touch .pressed').count(),0)
 await see('hands-free')
}
async function prop(){
 await tap('use')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held==='N-can-24.48')
 await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f,(await read()).frame+12)
 await see('carry')
 if(process.env.LAYOUTS)await layouts('carry')
 await tap('use')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.thrown===1)
 const thrown=await see('throw')
 assert.equal(thrown.streetPlay.held,null)
 await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.pose)
 await p.keyboard.down('w')
 await p.keyboard.down('d')
 try{await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).x>25.16)}finally{
   await p.keyboard.up('w');await p.keyboard.up('d')
 }
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed<.01)
 await see('bin')
 await p.keyboard.press('e')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held==='N-bin-25.54')
 await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f,(await read()).frame+12)
 await see('pick-bin')
 await p.keyboard.press('e')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.thrown===2)
 await see('throw-bin')
}
async function advance(test,arg,key,timeout=9600){
 await p.keyboard.down(key)
 try{await wait(test,arg,timeout)}finally{await p.keyboard.up(key)}
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed<.01)
}
async function resident(){
 await p.keyboard.down('w')
 try{await wait(()=>{
   const s=JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay
   return s.action==='talk'&&s.other?.visible&&s.other.gap<1.31
 },null,3800)}finally{await p.keyboard.up('w')}
 await tap('use')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.dialogue)
 const intro=await see('talk')
 assert.ok(intro.streetPlay.other.visible)
 assert.equal(intro.streetPlay.other.pose,'talk')
 assert.ok(intro.streetPlay.other.gap<1.38)
 if(process.env.LAYOUTS)await layouts('talk')
 await tap('use')
 await wait(text=>{const s=JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay
   return s.dialogue&&s.dialogue!==text},intro.streetPlay.dialogue)
 const reply=await see('reply')
 assert.equal(reply.streetPlay.targetId,intro.streetPlay.targetId)
 await tap('attack')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.other?.pose==='hit')
 const hit=await see('punch')
 assert.equal(hit.streetPlay.targetHp,46)
 assert.equal(hit.streetPlay.hostiles,1)
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.other?.pose==='strike')
 await see('answer')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.hp<100)
 assert.equal((await see('hit')).streetPlay.hp,88)
 await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.locked)
 await tap('evade')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.pose==='dodge')
 await see('dodge')
 const guard=await p.locator('#touch .guard').boundingBox()
 await p.mouse.move(guard.x+guard.width/2,guard.y+guard.height/2)
 await p.mouse.down()
 try{
   await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.pose==='guard')
   await see('guard')
   await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.canCounter,null,4000)
   await p.keyboard.press('f')
   await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.pose==='counter')
 }finally{await p.mouse.up()}
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.targetHp===16)
 const counter=await see('counter')
 assert.equal(counter.streetPlay.hp,88)
 await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.locked)
 await tap('kick')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.other?.pose==='down')
 const kicked=await see('kick')
 assert.equal(kicked.streetPlay.hostiles,0)
 assert.equal(kicked.streetPlay.targetHp,0)
 await p.locator('#menu').tap()
 await p.locator('#homeStreet').tap()
 await wait(()=>{const d=JSON.parse(document.querySelector('#diagnostics').textContent);return Math.abs(d.x-24)<.02})
 const home=await see('return')
 assert.equal(home.streetPlay.hp,100)
 assert.equal(home.streetPlay.hostiles,0)
 assert.equal(home.streetPlay.pose,null)
}
async function interrupt(){
 await p.keyboard.press('e')
 await wait(()=>!!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held)
 await p.keyboard.press('e')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.pose==='throw')
 await p.keyboard.press('Escape')
 await p.locator('#pause').waitFor({state:'visible',timeout:3600})
 const at=await see('pause-in-throw')
 assert.ok(at.streetPlay.held)
 assert.equal(at.streetPlay.pose,'throw')
 await p.locator('#resume').tap()
 await wait(age=>JSON.parse(document.querySelector('#diagnostics').textContent).age>age+1,at.age)
 const after=await see('after-pause')
 assert.equal(after.streetPlay.thrown,0,'an unfinished throw fired after resume')
 assert.equal(after.streetPlay.held,null)
 assert.equal(after.streetPlay.pose,null)
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.action==='pick')
 await p.keyboard.press('e')
 await wait(()=>!!JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.held)
 await p.keyboard.press('m')
 await p.locator('#map[open]').waitFor({timeout:3600})
 await p.locator('#guideClose').tap()
 await wait(age=>JSON.parse(document.querySelector('#diagnostics').textContent).age>age+.9,(await read()).age)
 const guide=await see('after-guide')
 assert.equal(guide.streetPlay.held,null)
 assert.equal(guide.streetPlay.thrown,0)
 assert.equal(guide.streetPlay.pose,null)
}
async function guidePress(){
 const loc=p.locator('#guidePin'),rect=await loc.boundingBox()
 await p.mouse.move(rect.x+rect.width*.55,rect.y+rect.height/2)
 await p.mouse.down()
 const writes=await p.evaluate(()=>new Promise(done=>{
   const pin=document.querySelector('#guidePin'),start=pin.innerText
   let writes=0,frames=0
   const observer=new MutationObserver(events=>writes+=events.length)
   observer.observe(pin,{childList:true,subtree:true,characterData:true})
   const step=()=>{if(++frames<22){requestAnimationFrame(step);return}
     observer.disconnect();done({start,end:pin.innerText,writes})}
   requestAnimationFrame(step)
 }))
 report.guidePress=writes
 await p.mouse.up()
 await p.waitForSelector('#map[open]',{timeout:4400})
 await p.locator('#guideClose').tap()
 await p.locator('#map').waitFor({state:'hidden'})
 assert.equal(writes.start,writes.end)
 assert.equal(writes.writes,0,'unchanged street title was replaced during a press')
 console.log('guidePin stable through press and release')
}
async function hail(){
 await advance(x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x,31.57,'w')
 await advance(z=>JSON.parse(document.querySelector('#diagnostics').textContent).z>z,-4.22,'d')
 await see('roadside')
 await wait(()=>{const d=JSON.parse(document.querySelector('#diagnostics').textContent)
   return d.age>=13&&d.streetPlay.canHail},null,35000)
 await p.keyboard.press('h')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.hail)
 const call=await see('hail')
 assert.ok(call.streetPlay.hail.speed>0)
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.hail?.phase==='waiting')
 const stopped=await see('waiting')
 assert.equal(stopped.streetPlay.hail.speed,0)
 assert.equal(stopped.streetPlay.hail.id,call.streetPlay.hail.id)
 assert.equal(stopped.streetPlay.action,'take')
 if(task==='pull'){
   assert.equal(call.streetPlay.hail.kind,'car')
   assert.equal(stopped.streetPlay.canPull,true)
   await wait(()=>!document.querySelector('#touch .pull').hidden)
   await tap('pull')
   await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.takeover?.phase==='approach')
   const approach=await see('approach')
   assert.equal(approach.drive,null)
   for(const at of [.09,.34,.67,.87]){
     await wait(phase=>(JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.takeover?.progress??0)>=phase,at,12500)
     const step=await see('pull-'+Math.round(at*100))
     assert.equal(step.streetPlay.takeover?.id,call.streetPlay.hail.id)
     assert.equal(step.streetPlay.hail.speed,0)
     assert.equal(step.drive,null)
     assert.ok(step.safeCamera)
   }
   await wait(()=>document.querySelector('#touch .use.ready')?.dataset.label==='搶車')
   const empty=await see('vacant')
   assert.equal(empty.drive,null)
   assert.equal(empty.streetPlay.takeover,null)
   assert.equal(empty.streetPlay.escaped.length,1)
   assert.equal(empty.streetPlay.escaped[0].id,call.streetPlay.hail.id)
   assert.ok(empty.streetPlay.escaped[0].visible)
   assert.equal(empty.streetPlay.near,'vacant-'+call.streetPlay.hail.id)
 }
 await tap('use')
 await wait(kind=>JSON.parse(document.querySelector('#diagnostics').textContent).drive===kind,call.streetPlay.hail.kind)
 const start=await see('seated')
 assert.equal(start.streetPlay.curb,null)
 assert.equal(start.streetPlay.hail,null)
 await p.keyboard.down('w')
 try{await wait(x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x,start.x+7)}
 finally{await p.keyboard.up('w')}
 const moving=await see('driving')
 assert.ok(moving.speed>2)
 await p.keyboard.down('Space')
 try{await wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.01)}
 finally{await p.keyboard.up('Space')}
 await tap('use')
 await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).drive)
 await see('alight')
 await tap('use')
 await wait(kind=>JSON.parse(document.querySelector('#diagnostics').textContent).drive===kind,call.streetPlay.hail.kind)
 await see('return')
}
async function driveParking(bike){
 const label=bike?'bike':'car'
 await advance(x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x,bike?24.42:33.55,'w')
 await advance(z=>JSON.parse(document.querySelector('#diagnostics').textContent).z>z,bike?-7.91:-6.7,'d')
 const door=await see(label+'-door')
 assert.equal(door.streetPlay.action,'board')
 await tap('use')
 await wait(kind=>JSON.parse(document.querySelector('#diagnostics').textContent).drive===kind,label)
 const ride=await see(label+'-seated')
 assert.ok(ride.streetPlay.curb)
 assert.equal((await read()).safeCamera,true)
 assert.ok(await p.locator('#touch .run').isVisible())
 assert.equal(await p.locator('#touch .run').getAttribute('aria-label'),'油門')
 assert.equal(await p.locator('#touch .jump').getAttribute('aria-label'),'煞車')
 assert.equal(await p.locator('#touch .jump').getAttribute('data-key'),'BrakeReverse')
 assert.equal(await p.locator('#touch .reverse,#touch [data-key="Reverse"],#touch [data-key="Space"]').count(),0)
 assert.equal(await p.locator('#touch [data-key="BrakeReverse"]').count(),1)
 await p.locator('#menu').tap()
 await p.locator('#resume').tap()
 await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f+5,ride.frame)
 const retained=await see(label+'-resumed')
 assert.equal(retained.drive,label)
 assert.equal(retained.streetPlay.curb,ride.streetPlay.curb)
 if(process.env.LAYOUTS)await layouts('drive')
 await driveLock()
 if(process.env.FOLD){await foldDrive();return}
 const throttle=await p.locator('#touch .run').boundingBox()
 await p.mouse.move(throttle.x+throttle.width/2,throttle.y+throttle.height/2)
 await p.mouse.down()
 try{await wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)>3.3)}
 finally{await p.mouse.up()}
 const moving=await see(label+'-drive')
 assert.ok(Math.hypot(moving.x-ride.x,moving.z-ride.z)>.55)
 assert.equal(moving.streetPlay.action,'none')
 assert.equal(moving.streetPlay.prompt,'')
 await wait(()=>document.querySelector('#touch .use').dataset.label==='停定先')
 assert.equal(await p.locator('#touch .use').evaluate(b=>b.classList.contains('ready')),false)
 await p.keyboard.press('e')
 await p.keyboard.down('Space')
 await wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.01)
 await p.keyboard.up('Space')
 assert.equal((await read()).drive,label)
 await wait(()=>document.querySelector('#touch .use.ready')?.dataset.label==='落車')
 await p.setViewportSize({width:594,height:368})
 await tap('use')
 await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).drive)
 const exit=await see(label+'-exit')
 assert.equal(await p.locator('#touch .jump').getAttribute('data-key'),'Space')
 assert.equal(await p.locator('#touch .jump').getAttribute('aria-label'),'跳躍')
 assert.equal(exit.streetPlay.near,'bay-'+ride.streetPlay.curb)
 await tap('use')
 await wait(kind=>JSON.parse(document.querySelector('#diagnostics').textContent).drive===kind,label)
 const back=await see(label+'-return')
 assert.equal(back.streetPlay.curb,ride.streetPlay.curb)
 await p.locator('#menu').tap()
 await p.locator('#homeStreet').tap()
 await wait(()=>{const d=JSON.parse(document.querySelector('#diagnostics').textContent);return !d.drive&&Math.abs(d.x-24)<.01})
 assert.equal((await see(label+'-home')).streetPlay.curb,null)
}
try{
 await ready()
 if(task==='hands')await hands()
 else if(task==='prop')await prop()
 else if(task==='guide')await guidePress()
 else if(task==='interrupt')await interrupt()
 else if(task==='resident')await resident()
 else if(task==='hail'||task==='pull')await hail()
 else if(task==='car'||task==='bike')await driveParking(task==='bike')
 else throw Error('unknown gameplay case')
 assert.deepEqual(errors,[])
 report.ok=true
} catch(error){
 report.error=String(error).slice(0,350)
 await see('failure').catch(()=>{})
 throw error
} finally {
 if(p.video())await closePage(p,directory,task,report)
 await writeFile(directory+'/report.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
 await local?.close()
}
