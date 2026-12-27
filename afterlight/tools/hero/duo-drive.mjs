// ENGINE=webkit|chromium node tools/hero/duo-drive.mjs STAGED_DIST NEW_DIRECTORY
// Optional SITE must match a public /play/<build>/ release. No writes to game
// state, storage or time. The CDP inset values are synthetic stress margins.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and an unused output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(manifest)
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(BUILD,build)
const path='/play/'+build+'/',query='?start=zone-b&renderer=webgl&diagnostics=1'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
assert.ok(files['index.html']&&files['macao.json.gz']&&files['ribbon.wasm'])
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),digest,name)
}
assert.equal(duo.length,10)
const multi=ENGINE==='chromium',dpr=2
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),assets:Object.keys(files).length,
  engine:ENGINE,physicalDevice:false,viewportEmulation:true,dpr,site:SITE??'loopback',query,started:new Date().toISOString(),
  input:'Touch taps, viewport changes and '+(multi?'CDP multi-touch with asymmetric simulated safe areas':'Playwright mouse holds')+'. Public diagnostics only.',
  rows:[],guides:[],events:[],screens:{},errors:[],navigations:0,complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url
let browser,page,cdp
const wait=(fn,arg,timeout=24000)=>page.waitForFunction(fn,arg,{timeout})
const tap=s=>page.locator(s).tap()
async function shot(id){
  const name=id+'.png',png=await page.screenshot({timeout:20000})
  await writeFile(join(out,name),png,{flag:'wx'})
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20),size=page.viewportSize()
  assert.deepEqual([width,height],[size.width*dpr,size.height*dpr],name)
  report.screens[id]={width,height,sha256:sha(png)}
}
const state=()=>page.evaluate(()=>{
  const q=s=>document.querySelector(s),{frame,age,x,z,speed,drive,heading,safeCamera,backend}=JSON.parse(q('#diagnostics').textContent)
  return {frame,age,x,z,speed,drive,heading,safeCamera,backend,gear:q('#gear')?.textContent,kmh:Number(q('#speed').textContent),
    bodywork:q('#bodywork').textContent,pressed:[...document.querySelectorAll('#touch .pressed')].map(b=>b.dataset.key),
    stick:q('#stick').style.transform}
})
const checkPoint=async id=>{
  const result=await state()
  report.events.push({id,...result})
  if(result.drive){
    const v=result.speed
    assert.equal(result.gear,v<-.015?'R':v>.015?'D':'N',id+' gear')
    assert.equal(result.kmh,Math.round(Math.abs(v)*3.6),id+' km/h')
  }
  assert.equal(result.backend,'WebGL2');assert.ok(result.safeCamera,id+' obstructed camera')
  return result
}
async function resize({id,width,height}){
  const insets=!multi?{top:0,right:0,bottom:0,left:0}:width<height?{top:30,right:34,bottom:25,left:7}:
    id.endsWith('large')?{top:12,right:45,bottom:23,left:12}:{top:12,right:12,bottom:23,left:45}
  await page.setViewportSize({width,height})
  if(cdp)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
  // Wait for a full HUD cycle as well as the projection resize. A height-only
  // Safari toolbar change does not clear a live thumb and is not a fold.
  const first=(await state()).frame
  await wait(({width,height,first})=>innerWidth===width&&innerHeight===height&&
    Number(document.querySelector('#diagnostics').dataset.frame)>=first+6,{width,height,first})
  return insets
}
async function ready(driving){
  await wait(drive=>{
    const q=s=>document.querySelector(s),d=JSON.parse(q('#diagnostics').textContent)
    return q('#play').dataset.controls===(drive?'drive':'walk')&&d.drive===(drive?'bus':null)&&
      d.speed===0&&q('#touch .use').getAttribute('aria-label')===(drive?'落車':'揸巴士')&&!q('#touch .pressed')
  },driving)
}

async function layout(size,driving){
  const {id,width,height}=size,mode=driving?'drive':'walk',insets=await resize(size)
  const row=await page.evaluate(({id,mode,insets})=>{
    const q=s=>document.querySelector(s),visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility==='visible'
    const bad=[],boxes=[],check=(value,msg)=>{if(!value)bad.push(msg)}
    const driving=mode==='drive',v=q('#world'),screen=v.getBoundingClientRect()
    const status=getComputedStyle(q('#map'))
    for(const [side,value] of Object.entries(insets)){
      const css=status.getPropertyValue('padding-'+side)
      check(Math.abs(parseFloat(css)-value)<.01,'safe area '+side+' applied '+css+' expected '+value)
    }
    check(matchMedia('(pointer:coarse)').matches,'coarse pointer')
    check(q('#play').dataset.controls===mode,'mode')
    check(screen.width===innerWidth&&screen.height===innerHeight,'world CSS size')
    check(Math.abs(v.width-screen.width*2)<=1&&Math.abs(v.height-screen.height*2)<=1,'world pixels')
    check(document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight,'overflow')
    const item=(s,button=true,inside=false)=>{
      const el=q(s)
      if(!visible(el)){bad.push(s+' hidden');return}
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
      check(r.left>=insets.left-.1&&r.right<=innerWidth-insets.right+.1&&r.top>=insets.top-.1&&
        r.bottom<=innerHeight-insets.bottom+.1,s+' clipped/unsafe')
      if(button){
        check(!el.disabled&&el.contains(document.elementFromPoint(x,y)),s+' blocked')
        check(Math.min(r.width,r.height)>=43.98,s+' below 44px')
      }
      const b={s,x:r.x,y:r.y,w:r.width,h:r.height,inside}
      boxes.push(b)
      return b
    }
    const map=item('#mapButton'),pin=item('#guidePin'),top=item('#status',false)
    if(top&&pin)check(top.x-pin.x-pin.w>=3.9,'street overlaps status')
    for(const button of q('#status').querySelectorAll('button'))if(visible(button))item('#'+button.id,true,true)
    item('#pad')
    for(const b of q('#touch').querySelectorAll('button'))if(visible(b))item('#touch button[data-key="'+b.dataset.key+'"]')
    for(const s of ['#driving','#routeService']){
      check(visible(q(s))===driving,s+' mode')
      if(driving)item(s,false)
    }
    for(const [s,label] of [['.jump',driving?'煞車':'跳躍'],['.run',driving?'油門':'跑步'],['.use',driving?'落車':'揸巴士']]){
      const b=q('#touch '+s)
      check(visible(b)&&b.getAttribute('aria-label')===label,s+' label')
    }
    const reverse=q('#touch .reverse[data-key="Reverse"]')
    check(visible(reverse)===driving,'reverse visibility')
    if(driving){
      check(reverse?.getAttribute('aria-label')==='倒車','reverse label')
      check(visible(q('#gear'))&&q('#gear').textContent==='N','neutral gear')
      check(q('#bodywork').textContent==='車況 100%','bodywork')
    }
    for(let i=0;i<boxes.length;i++)for(const b of boxes.slice(i+1)){
      const a=boxes[i]
      if((a.s==='#status'&&b.inside)||(b.s==='#status'&&a.inside))continue
      const dx=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),dy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)
      check(dx<=.25||dy<=.25,a.s+' overlaps '+b.s)
    }
    const radar=q('#radar'),w=radar.width,h=radar.height,r=radar.getBoundingClientRect()
    check(visible(radar)&&r.width>=70&&Math.abs(r.width-r.height)<1,'radar hidden or stretched')
    check(w===h&&Math.abs(w-r.width*devicePixelRatio)<=3&&w<=432,'radar backing size')
    if(map)check(r.left>=map.x-.1&&r.top>=map.y-.1&&r.right<=map.x+map.w+.1&&r.bottom<=map.y+map.h+.1,'radar clipping')
    const rgba=radar.getContext('2d').getImageData(0,0,w,h).data,colours=new Set()
    let opaque=0,marker=0,checksum=2166136261
    for(let i=0;i<rgba.length;i+=4){
      const a=rgba[i],b=rgba[i+1],c=rgba[i+2]
      if(rgba[i+3]<240)continue
      opaque++;colours.add((a>>4)*256+(b>>4)*16+(c>>4))
      checksum=Math.imul(checksum^((a<<16)+(b<<8)+c),16777619)>>>0
      const j=i/4
      if(b>224&&a<166&&c>180&&Math.hypot(j%w-w/2,Math.floor(j/w)-h/2)<.12*w)marker++
    }
    check(opaque>w*h*.70&&colours.size>=8&&marker>10,'empty map or missing centre arrow')
    return {id,mode,insets,viewport:[innerWidth,innerHeight],buffer:[v.width,v.height],boxes,bad,
      radar:{css:[r.width,r.height],raster:[w,h],opaque,marker,colours:colours.size,checksum}}
  },{id,mode,insets})
  report.rows.push(row)
  assert.deepEqual(row.viewport,[width,height])
  await shot(id+'-'+mode)
  assert.deepEqual(row.bad,[],id+' '+mode+' '+row.bad.join(', '))
  console.log(id,mode,row.radar.css[0],row.radar.marker)
}

async function guide(mode){
  const before=await state()
  await tap('#mapButton')
  await page.locator('#map[open]').waitFor()
  const inspect=()=>page.evaluate(()=>{
    const q=s=>document.querySelector(s),go=q('#guideGo'),dialog=q('#map')
    return {region:q('#guideRegions [aria-pressed=true]')?.textContent,chosen:q('#guideStops [aria-pressed=true]')?.dataset.walk,
      hidden:go.hidden,visible:go.getClientRects().length>0,open:dialog.open,overflow:dialog.scrollWidth>dialog.clientWidth+1||dialog.scrollHeight>dialog.clientHeight+1}
  })
  const current=await inspect()
  assert.ok(current.region&&current.chosen)
  await page.locator('#guideRegions button[aria-pressed=false]').first().tap()
  const changed=await inspect()
  for(const value of [current,changed]){
    assert.equal(value.open,true);assert.equal(value.overflow,false)
    assert.equal(value.hidden,mode==='drive')
    assert.equal(value.visible,mode==='walk')
  }
  assert.ok(changed.region&&changed.chosen)
  assert.notEqual(current.region,changed.region)
  assert.notEqual(current.chosen,changed.chosen)
  await shot('guide-'+mode)
  await tap('#guideClose')
  await page.locator('#map[open]').waitFor({state:'hidden'})
  await ready(mode==='drive')
  await wait(frame=>Number(document.querySelector('#diagnostics').dataset.frame)>frame,before.frame)
  const after=await state()
  assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<.001,'closing the guide moved the user')
  assert.equal(after.drive,before.drive)
  report.guides.push({mode,before,current,changed,after})
}

async function point(selector,id){
  const box=await page.locator(selector).boundingBox()
  assert.ok(box,selector+' hidden')
  return {x:box.x+box.width/2,y:box.y+box.height/2,id}
}
const input=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
async function hold(name,steer=false){
  const selector='#touch .'+name,p=await point(selector,11)
  const fingers=[p]
  if(cdp){
    if(steer)fingers.push(await point('#pad',12))
    await input('touchStart',fingers)
    if(steer){
      fingers[1].x+=14;fingers[1].y-=26
      await input('touchMove',fingers)
    }
  }else{
    await page.mouse.move(p.x,p.y);await page.mouse.down()
  }
  await page.locator(selector+'.pressed').waitFor()
  return fingers
}
const release=()=>cdp?input('touchEnd',[]):page.mouse.up()
async function stop(id){
  await wait(()=>{
    const q=s=>document.querySelector(s)
    return JSON.parse(q('#diagnostics').textContent).speed===0&&q('#gear').textContent==='N'&&Number(q('#speed').textContent)===0
  })
  const rest=await checkPoint(id)
  assert.equal(rest.drive,'bus');assert.equal(rest.bodywork,'車況 100%')
  return rest
}
async function throttle(id,floor){
  await hold('run')
  try{
    await wait(min=>{
      const q=s=>document.querySelector(s)
      return JSON.parse(q('#diagnostics').textContent).speed>=min&&q('#gear').textContent==='D'
    },floor)
    const move=await checkPoint(id)
    assert.ok(move.speed>=floor&&move.pressed.includes('ShiftLeft'))
    return move
  }finally{await release()}
}
async function exercise(){
  const boarded=await checkPoint('boarded')
  const first=await throttle('forward',4)
  const advance=(a,b)=>(b.x-a.x)*Math.sin(a.heading)+(b.z-a.z)*Math.cos(a.heading)
  assert.ok(advance(boarded,first)>2,'no free space for reversing')
  await hold('jump')
  try{
    const braking=await checkPoint('foot-brake')
    assert.ok(braking.speed>=0&&braking.speed<first.speed+.7&&braking.pressed.includes('Space'))
    const parked=await stop('braked')
    await wait(age=>JSON.parse(document.querySelector('#diagnostics').textContent).age>=age+.52,parked.age)
    const held=await checkPoint('still-braking')
    assert.equal(held.speed,0);assert.equal(held.gear,'N');assert.ok(held.pressed.includes('Space'))
    assert.ok(Math.hypot(held.x-parked.x,held.z-parked.z)<.002)
    await shot('brake-held')
  }finally{await release()}

  // Reverse is held while still travelling forward. Capture the actual stopped
  // frame in between, independent of the slower text updates in the HUD.
  const second=await throttle('before-reverse',2.6)
  await hold('reverse',multi)
  try{
    await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed===0)
    const neutral=await checkPoint('direction-change')
    assert.equal(neutral.speed,0)
    assert.ok(neutral.pressed.includes('Reverse'))
    assert.ok(advance(second,neutral)>0)
    await wait(()=>{
      const q=s=>document.querySelector(s)
      return JSON.parse(q('#diagnostics').textContent).speed< -1.6&&q('#gear').textContent==='R'&&Number(q('#speed').textContent)>0
    })
    const back=await checkPoint('reverse')
    assert.equal(back.gear,'R');assert.ok(back.speed<0&&back.pressed.includes('Reverse'))
    assert.ok(advance(neutral,back)<-.35,'vehicle did not actually back up')
    if(multi){
      assert.ok(back.stick,'multi-touch lost steering input')
      const [x,y]=(back.stick.match(/-?[\d.]+/g)??[]).map(Number)
      assert.ok(x>0&&y<0&&Math.abs(x/-y-14/26)<.06,'steering thumb in wrong quadrant')
      const difference=back.heading-neutral.heading
      assert.ok(Math.atan2(Math.sin(difference),Math.cos(difference))>.005,'right thumb steering was ignored in reverse')
    }
    await shot('reversing')
  }finally{await release()}
  const rest=await stop('pedal-released')
  assert.deepEqual(rest.pressed,[]);assert.equal(rest.stick,'')
  await shot('after-reverse')
  // Cross from portrait split to a landscape cover viewport while actually
  // reversing. Subsequent moves from the old contacts must not re-engage.
  await throttle('rotation-approach',2.4)
  const points=await hold('reverse',multi)
  try{
    await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed< -1&&document.querySelector('#gear').textContent==='R')
    const before=await checkPoint('pre-rotation')
    assert.equal(before.gear,'R')
    assert.ok(before.pressed.includes('Reverse'))
    const to=duo.find(s=>s.id==='outer-wide')
    assert.ok(page.viewportSize().width<page.viewportSize().height)
    await resize(to)
    const cleared=await checkPoint('rotated')
    assert.deepEqual(cleared.pressed,[]);assert.equal(cleared.stick,'')
    if(cdp){
      points[0].x+=11;points[1].x+=14
      await input('touchMove',points)
    }else await page.mouse.move(points[0].x+11,points[0].y)
    await wait(f=>Number(document.querySelector('#diagnostics').dataset.frame)>=f+8,cleared.frame)
    const stale=await checkPoint('old-contacts')
    assert.deepEqual(stale.pressed,[]);assert.equal(stale.stick,'')
    assert.ok(Math.abs(stale.speed)<=Math.abs(cleared.speed)+.001)
    await shot('rotated')
  }finally{await release()}
  await stop('rotation-stop')
  await ready(true);await tap('#touch .use');await ready(false)
  const exit=await checkPoint('alight')
  assert.equal(exit.drive,null)
  assert.equal(await page.locator('#touch .reverse').isVisible(),false)
  await shot('alight')
}
async function pin(){
  const result=await page.evaluate(async()=>{
    const worker=navigator.serviceWorker.controller
    const info=await new Promise((ok,bad)=>{
      const channel=new MessageChannel(),timer=setTimeout(()=>bad(Error('worker timeout')),9000)
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();ok(e.data)}
      worker.postMessage('version',[channel.port2])
    })
    const version=await fetch('./version.json',{cache:'no-store'})
    const hash=await crypto.subtle.digest('SHA-256',await version.arrayBuffer())
    return {active:info.build,worker:worker.scriptURL,manifest:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
  })
  assert.deepEqual(result,{active:build,worker:entry+'sw.js',manifest:sha(manifest)})
  return {build:result.active,script:new URL(result.worker).pathname,manifest:result.manifest}
}
try{
  browser=multi?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const {width,height}=duo[0]
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:true,hasTouch:true})
  page=await context.newPage()
  if(multi)cdp=await context.newCDPSession(page)
  page.setDefaultTimeout(18000)
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,250)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,250))})
  const response=await page.goto(entry+query,{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200);assert.equal(page.url(),entry+query)
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
  report.release=await pin()
  await ready(false)
  for(const driving of [false,true]){
    if(driving){await tap('#touch .use');await ready(true)}
    for(const size of duo)await layout(size,driving)
    await guide(driving?'drive':'walk')
    await save()
  }
  for(const {id} of duo){
    const rows=report.rows.filter(row=>row.id===id)
    assert.deepEqual(rows.map(row=>row.mode),['walk','drive'])
    assert.notEqual(rows[0].radar.checksum,rows[1].radar.checksum,id+' map did not update')
  }
  await exercise()
  assert.equal(page.url(),entry+query);assert.equal(report.navigations,1)
  assert.deepEqual(report.errors,[])
  for(const [id,shot] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,id+'.png'))),shot.sha256)
  report.complete=true
}catch(error){
  report.failure=String(error.stack||error).slice(0,1150)
  if(page)await shot('failure').catch(()=>{})
  console.error(report.failure)
  process.exitCode=1
}finally{
  await browser?.close()
  await local?.close()
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,layouts:report.rows.filter(r=>!r.bad.length).length,
    guides:report.guides.length,pictures:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
