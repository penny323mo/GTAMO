// ENGINE=webkit RENDERER=auto node tools/hero/frame-budget.mjs dist NEW_DIRECTORY
// Synthetic callback timestamps on the real game. This does not measure FPS.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',RENDERER='auto'}=process.env
assert.ok(dist&&out&&['webkit','chromium'].includes(ENGINE)&&['auto','webgl'].includes(RENDERER))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json'))
const {build,files}=JSON.parse(manifest)
for(const [file,hash] of Object.entries(files))assert.equal(sha(await readFile(join(dist,file))),hash,file)
const rows=[],layouts=[],errors=[]
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  started:new Date().toISOString(),engine:ENGINE,renderer:RENDERER,physicalDevice:false,syntheticRaf:true,rows,layouts,errors,complete:false}
await mkdir(dirname(out),{recursive:true})
await mkdir(out)
const server=await host(dist)
let browser
try{
  browser=await (ENGINE==='webkit'?webkit:chromium).launch(ENGINE==='webkit'?{}:{channel:'chromium'})
  report.version=browser.version()
  const url=server.url+'?diagnostics=1&renderer='+RENDERER
  const viewport={width:382,height:580}
  const page=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:3,viewport})
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    let time,stamp,remaining=0,step=0,offset=0
    window.requestAnimationFrame=callback=>raf(t=>{
      if(t!==stamp){
        stamp=t
        if(!document.body?.dataset.ready||time===undefined)time=t
        else if(remaining>0){time+=Array.isArray(step)?step[offset++%step.length]:step;remaining--}
        else time+=1000/30
      }
      callback(time)
    })
    window.cadence=(ms,count)=>new Promise(resolve=>{
      step=ms;remaining=count;offset=0
      function tick(){if(remaining)requestAnimationFrame(tick);else raf(()=>resolve(true))}
      requestAnimationFrame(tick)
    })
    const writes={width:0,height:0}
    for(const key of ['width','height']){
      const proto=HTMLCanvasElement.prototype,original=Object.getOwnPropertyDescriptor(proto,key)
      Object.defineProperty(proto,key,{...original,set(value){
        if(this.id==='world')writes[key]++
        original.set.call(this,value)
      }})
    }
    let texture
    if(window.GPUCanvasContext){
      const proto=GPUCanvasContext.prototype,get=proto.getCurrentTexture
      proto.getCurrentTexture=function(){
        const result=get.call(this)
        if(this.canvas.id==='world')texture=[result.width,result.height]
        return result
      }
    }
    window.readBuffer=()=>{
      const q=s=>document.querySelector(s),world=q('#world'),radar=q('#radar')
      const backend=JSON.parse(q('#diagnostics').textContent).backend
      const gl=backend==='WebGL2'&&world.getContext('webgl2')
      const size=gl?[gl.drawingBufferWidth,gl.drawingBufferHeight]:texture
      const rect=s=>{const {x,y,width,height}=q(s).getBoundingClientRect();return [x,y,width,height]}
      return {backend,size,writes:{...writes},buffer:[world.width,world.height],world:rect('#world'),
        hud:['#menu','#pad','#touch .jump','#radar'].map(rect),radar:[radar.width,radar.height],dpr:devicePixelRatio}
    }
  })
  const loc=s=>page.locator(s),tap=s=>loc(s).tap()
  const options=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gtamo.options.v1')))
  const checked=()=>loc('#autoResolution').isChecked()
  const cadence=(ms,n,restart=false)=>page.evaluate(([step,count,reset])=>{
    if(reset)window.dispatchEvent(new Event('resize'))
    return window.cadence(step,count)
  },[ms,n,restart])
  const open=async()=>{
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await loc('#titleMenu[aria-busy=false]').waitFor()
  }
  await open()
  await tap('#openSettings')
  assert.equal(await checked(),true)
  assert.equal(await page.getByRole('switch',{name:'自動調節 3D 解像度'}).count(),1)
  for(const {width,height} of [{width:320,height:568},{width:568,height:320},...duo]){
    await page.setViewportSize({width,height})
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
    const row=await page.evaluate(()=>{
      const g=document.querySelector('#gameOptions')
      const bad=[]
      for(const selector of ['#resolutionSetting','#applyOptions','#cancelOptions']){
        const el=document.querySelector(selector),r=el.getBoundingClientRect()
        if(r.width<44||r.height<44||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||
          !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))bad.push(selector)
      }
      return {width:innerWidth,height:innerHeight,overflow:[g.scrollWidth-g.clientWidth,g.scrollHeight-g.clientHeight],bad}
    })
    layouts.push(row)
    if(width===320||width===568)await page.screenshot({path:join(out,'settings-'+width+'.png'),scale:'css'})
    assert.deepEqual(row,{width,height,overflow:[0,0],bad:[]})
  }
  await page.setViewportSize(viewport)
  await tap('#resolutionSetting');assert.equal(await checked(),false)
  await tap('#cancelOptions');assert.equal(await options(),null)
  await tap('#openSettings');assert.equal(await checked(),true)
  await tap('#applyOptions');assert.deepEqual(await options(),{time:15.9,rain:0,look:1})
  await enterGame(page)
  await loc('body[data-ready=yes]').waitFor({timeout:90000})
  await cadence(1000/30,35)
  const record=async(label,ratio,delta=0)=>{
    const state=await page.evaluate(()=>window.readBuffer())
    rows.push({label,...state})
    const size=[Math.floor(viewport.width*ratio),Math.floor(viewport.height*ratio)]
    assert.equal(state.dpr,3)
    if(RENDERER==='webgl')assert.equal(state.backend,'WebGL2')
    assert.deepEqual(state.world,[0,0,viewport.width,viewport.height])
    assert.deepEqual(state.size,size,label+' render target')
    assert.deepEqual(state.buffer,size,label+' canvas buffer')
    assert.deepEqual(state.radar,rows[0].radar)
    assert.deepEqual(state.hud,rows[0].hud)
    assert.ok(state.radar[0]>=2*state.hud.at(-1)[2]&&state.radar[0]===state.radar[1])
    if(rows.length>1)for(const d of ['width','height'])
      assert.equal(state.writes[d]-rows.at(-2).writes[d],delta,label+' '+d+' reallocations')
    console.log(label,state.backend,state.size,state.writes)
  }
  await record('full',2)
  // Prime the timestamp after resize. Keep every interval of a case inside
  // one callback sequence so Playwright cannot insert healthy frames.
  const steady=1000/30,burst=[2000,50,50,50,50]
  const foreground=async(intervals,label,ratio,delta=0)=>{
    assert.equal(await page.evaluate(()=>document.visibilityState),'visible')
    assert.equal(await checked(),true)
    await cadence([steady,...intervals],intervals.length+1,true)
    await record(label,ratio,delta)
  }
  await foreground([2000,2000,steady,steady,steady,steady,2000,2000],'four-steady-frames-reset',2)
  await foreground([...burst,...burst],'two-slow-bursts',2)
  await foreground([...burst,...burst,...burst],'three-slow-bursts',1.65,1)
  // Return through the public portrait view to start the original sequence
  // at full size, without carrying over pressure or a recovery probation.
  await tap('#heroView')
  await loc('#portrait').waitFor()
  await tap('#backToStreet')
  await loc('#hud').waitFor()
  await cadence(steady,4)
  await record('full-after-slow-bursts',2,1)
  await cadence(50,32,true)
  await record('pressure',1.65,1)
  await tap('#menu')
  await cadence(100,24)
  await record('paused-pressure',1.65)
  await tap('#resume')
  await cadence(50,9)
  await record('fresh-window',1.65)
  await cadence(50,48,true)
  await record('floor',1.1,2)
  await page.screenshot({path:join(out,'floor.png')})
  await cadence(1000/60,440,true)
  await record('recovery',1.35,1)
  await cadence(50,30,true)
  await record('pressure-again',1.1,1)
  await tap('#menu')
  await cadence(100,24)
  await record('paused',1.1)
  await tap('#pauseOptions')
  assert.equal(await checked(),true)
  await tap('#autoResolution');await tap('#applyOptions')
  assert.deepEqual(await options(),{time:15.9,rain:0,look:1,fullResolution:true})
  await cadence(1000/30,3)
  await record('manual-paused',2,1)
  await tap('#weather');assert.equal((await options()).fullResolution,true)
  await tap('#pauseOptions');assert.equal(await checked(),false)
  await tap('#cancelOptions');await tap('#resume')
  await cadence(50,48)
  await record('manual-playing',2)
  await cadence(2000,5,true)
  await record('manual-stalled',2)
  await page.screenshot({path:join(out,'manual.png')})

  // Block one options write. Reopening the pause dialog must use the live
  // value even while persistent storage still contains the old preference.
  await tap('#menu');await tap('#pauseOptions');await tap('#autoResolution')
  const restore=await page.evaluateHandle(()=>{
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key==='gtamo.options.v1')throw new DOMException('Denied','SecurityError')
      set.call(this,key,value)
    }
    return ()=>{Storage.prototype.setItem=set}
  })
  try{await tap('#applyOptions')}finally{await restore.evaluate(release=>release());await restore.dispose()}
  await loc('#optionsWarning').waitFor()
  assert.equal((await options()).fullResolution,true)
  await tap('#pauseOptions');assert.equal(await checked(),true)
  await tap('#cancelOptions');await tap('#resume')
  await cadence(50,28,true)
  await record('session-auto',1.65,1)
  await tap('#heroView')
  await loc('#portrait').waitFor()
  await cadence(50,28)
  const portrait=await page.evaluate(()=>window.readBuffer())
  assert.deepEqual(portrait.size,rows[0].size)
  await tap('#backToStreet')
  await loc('#hud').waitFor()
  await cadence(1000/30,4)
  await record('back-from-portrait',2,1)
  await cadence(2000,2,true)
  await record('isolated-interruptions',2)
  await cadence(2000,4,true)
  await record('repeated-foreground-stalls',1.65,1)
  await cadence([1000/60,1000/15],30,true)
  await record('alternating-24fps',1.35,1)
  await cadence([800,200],8,true)
  await record('interleaved-hangs',1.1,1)
  await open()
  await tap('#openSettings');assert.equal(await checked(),false)
  await tap('#autoResolution');await tap('#applyOptions')
  assert.deepEqual(await options(),{time:15.9,rain:1,look:1})
  await page.close()

  const desktop=await browser.newPage({viewport,deviceScaleFactor:2})
  desktop.on('pageerror',error=>errors.push(error.message))
  await desktop.goto(url,{waitUntil:'domcontentloaded'})
  await desktop.locator('#titleMenu[aria-busy=false]').waitFor()
  await desktop.locator('#openSettings').click()
  await desktop.locator('#gameOptions[open]').waitFor()
  assert.equal(await desktop.locator('#resolutionSetting').isVisible(),false)
  assert.deepEqual(errors,[])
  report.complete=true
  console.log(build,layouts.length,'layouts, synthetic intervals only')
}finally{
  await browser?.close()
  await server.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
