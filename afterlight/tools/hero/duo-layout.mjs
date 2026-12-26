// Device-size layout verification. Uses real buttons and never writes game state.
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const name=process.argv[2],driver=process.env.ENGINE==='webkit'?webkit:chromium
assert.match(name,/^[a-z0-9-]+$/)
const root=process.env.RELEASE??'dist',backend=process.env.RENDERER??'webgl'
const {build}=JSON.parse(await readFile(root+'/version.json'))
const dest='evidence/roma/'+name+'/'+driver.name()+'-duo-'+backend
await mkdir(dest,{recursive:true})
const local=process.env.SITE?null:await host(root,'/GTAMO-play/')
const origin=local?.url??process.env.SITE
const b=await driver.launch(driver===chromium?{channel:'chromium'}:{})
const errors=[],results=[],shots={}
const dpr=Number(process.env.DPR??1)
const report={build,origin:local?'loopback':origin,driver:driver.name(),dpr,backend,physicalDevice:false,errors,results,shots}
try{
 const c=await b.newContext({viewport:{width:382,height:580},hasTouch:true,isMobile:true,deviceScaleFactor:dpr})
 const p=await c.newPage()
 p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
 const initial=await p.goto(origin+'?diagnostics=1&renderer='+backend+'&start=play',{waitUntil:'domcontentloaded'})
 assert.equal(initial.status(),200)
 await p.locator('body[data-ready=yes]').waitFor({timeout:90000})
 assert.equal(await p.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
 p.setDefaultTimeout(5500)
 const tap=async s=>p.locator(s).tap()
 const wait=async()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))))
 const check=async (s,mode,selectors,unique=true)=>{
   const {width,height,id}=s
   await p.setViewportSize({width,height});await wait()
   const state=await p.evaluate(({selectors,mode})=>{
     const $=s=>document.querySelector(s),rect=s=>$(s).getBoundingClientRect()
     const canvas=$('#world'),r=rect('#world')
     const boxes=[],bad=[],d=s=>Math.round(s*10)/10
     if(r.width!==innerWidth||r.height!==innerHeight)bad.push('css extent')
     const ratio=Math.min(devicePixelRatio,2)
     if(Math.abs(canvas.width-r.width*ratio)>1||Math.abs(canvas.height-r.height*ratio)>1)bad.push('raster extent')
     if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)bad.push('overflow')
     for(const s of selectors){
       const item=$(s),o=rect(s),x=o.left+o.width/2,y=o.top+o.height/2
       if(o.left<-.1||o.top<-.1||o.right>innerWidth+.1||o.bottom>innerHeight+.1)bad.push(s+' clipped')
       if(item.disabled||!item.contains(document.elementFromPoint(x,y)))bad.push(s+' blocked')
       if(o.width<43.98||o.height<43.98)bad.push(s+' small '+d(o.width)+'x'+d(o.height))
       boxes.push({s,x:d(o.x),y:d(o.y),w:d(o.width),h:d(o.height)})
     }
     for(let i=0;i<boxes.length;i++)for(const a of boxes.slice(i+1)){
       const b=boxes[i]
       if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.25&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.25)bad.push(a.s+' overlaps '+b.s)
     }
     if(mode==='street'){
       const gap=rect('#status').left-rect('#guidePin').right
       if(gap<3.9)bad.push('status gap '+d(gap))
       if(rect('#street').width<82)bad.push('street label')
       if(rect('#credit').top<rect('#pad').bottom-1)bad.push('attribution on stick')
     }
     if(mode.startsWith('guide')&&($('#map').scrollWidth>$('#map').clientWidth+1||$('#map').scrollHeight>$('#map').clientHeight+1))bad.push('map overflow')
     if(mode==='creator'&&rect('#editDock').height>innerHeight*.9&&rect('#editDock').width>innerWidth*.86)bad.push('no preview')
     return {actual:[innerWidth,innerHeight],buffer:[canvas.width,canvas.height],boxes,bad}
   },{selectors,mode})
   results.push({id,mode,...state})
   if(state.bad.length)console.log(id,mode,state.bad.join(', '))
   if(unique&&!id.endsWith('large')){
     const file=id+'-'+mode+'.png'
     const bytes=await p.screenshot({path:dest+'/'+file,scale:'css'})
     shots[file]=createHash('sha256').update(bytes).digest('hex')
   }
 }
 const sweep=async(mode,selectors)=>{
   for(const s of duo)await check(s,mode,selectors)
   console.log(mode,results.filter(r=>r.mode===mode&&!r.bad.length).length+'/'+duo.length)
 }
 await sweep('street',['#guidePin','#openCreator','#heroView','#menu','#pad','#touch .run','#touch .jump'])
 await tap('#guidePin')
 await p.waitForSelector('#map[open]')
 const guide=['#guideClose','#guideRegions button:nth-child(1)','#guideRegions button:nth-child(2)','#guideRegions button:nth-child(3)','#guideGo','#guidePins button:nth-child(1)','#guidePins button:nth-child(2)','#guidePins button:nth-child(3)','#guidePins button:nth-child(4)']
 await sweep('guide',guide)
 for(const index of [1,3]){
   await tap('#guideRegions button:nth-child('+index+')')
   await sweep('guide-'+index,guide)
 }
 await tap('#guideClose');await tap('#menu')
 await sweep('pause',['#resume','#showCreator','#showPortrait','#atlas','#weather','#time','#homeStreet'])
 await tap('#resume');await tap('#openCreator')
 await p.waitForSelector('#creator:not([hidden])')
 await sweep('creator',['#creatorSave','#creatorCancel','#creatorCompare'])
 await tap('#creatorCancel')
 await p.waitForSelector('#hud:not([hidden])');await wait()
 await tap('#heroView')
 await p.waitForSelector('#portrait:not([hidden])')
 await sweep('portrait',['#portraitEdit','#backToStreet','#portraitNear'])
 await tap('#backToStreet')
 await p.waitForSelector('#hud:not([hidden])')
 assert.deepEqual(errors,[])
 assert.equal(results.length,duo.length*7)
 assert.equal(results.filter(r=>r.bad.length).length,0)
 console.log('Verified',build,results.length,'layouts',Object.keys(shots).length,'screens')
}finally{
 await writeFile(dest+'/layouts.json',JSON.stringify(report,null,2)+'\n')
 await b.close();await local?.close()
}
