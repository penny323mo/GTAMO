// Run against a sealed build, locally or at an exact public entry. No test URL flags.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2)
const {ENGINE='webkit',INSETS,SITE}=process.env
assert.ok(dist&&out&&['chromium','webkit'].includes(ENGINE))
const roots=['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/']
if(SITE)assert.ok(roots.some(url=>SITE===url||SITE===url+'play/'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=await readFile(join(dist,'version.json'))
const {build,version,files}=JSON.parse(bytes)
const sizes=[...duo,{id:'small',width:320,height:568},{id:'short',width:568,height:320},
 {id:'safari',width:1280,height:722}]
const rows=[],errors=[],report={engine:ENGINE,site:SITE??'loopback',build,version,manifest:sha(bytes),
 rows,errors,physicalDevice:false,complete:false}
await mkdir(out)
const server=SITE?null:await host(dist,'/GTAMO-play/play/')
const entry=SITE??server.url
let browser
try{
 browser=await (ENGINE==='webkit'?webkit:chromium).launch(ENGINE==='chromium'?{channel:'chromium'}:{})
 const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:951,height:585}})
 const page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 const session=INSETS==='1'?await context.newCDPSession(page):undefined
 const nav=await page.goto(entry,{waitUntil:'domcontentloaded'})
 assert.equal(nav.status(),200)
 const html=await nav.body()
 assert.equal(sha(html),files['index.html'])
 assert.equal(html.toString().split('>v'+version+'</small>').length,3,'version on first paint')
 const visible='v'+version+' · '+build.slice(0,8)
 async function ready(){
  await page.locator('body[data-offline=ready] #newGame:enabled').waitFor({timeout:90000})
  assert.equal(await page.title(),'GTAmo')
  for(const id of ['#titleVersion','#pauseVersion'])assert.equal(await page.locator(id).textContent(),visible)
 }
 async function measure(name,id,{width,height}){
  const paused=name==='pause'
  const safe=!session?{top:0,right:0,bottom:0,left:0}:width<height?
   {top:30,right:34,bottom:25,left:7}:{top:12,right:45,bottom:23,left:12}
  if(session)await session.send('Emulation.setSafeAreaInsetsOverride',{insets:safe})
  await page.setViewportSize({width,height})
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  })
  const row=await page.evaluate(({paused,width,height,safe})=>{
   const q=s=>document.querySelector(s)
   const mark=q(paused?'#pauseVersion':'#titleVersion'),r=mark.getBoundingClientRect()
   const blockers=paused?['#pause .panel']:['#loading footer span','#titleMenu','#launchTitle']
   const bad=[]
   if(!r.width||!r.height||mark.clientWidth+1<mark.scrollWidth||mark.clientHeight+1<mark.scrollHeight)bad.push('cropped')
   if(width!==innerWidth||height!==innerHeight)bad.push('viewport')
   const right=width-safe.right-r.right,bottom=height-safe.bottom-r.bottom
   if(right<-.1||bottom<-.1||bottom>Math.max(44,height*.06)||right>Math.max(48,width*.07))bad.push('corner')
   for(const s of blockers){
    const a=q(s).getBoundingClientRect()
    if(a.bottom>r.top&&a.top<r.bottom&&a.right>r.left&&a.left<r.right)bad.push(s)
   }
   if(getComputedStyle(mark).pointerEvents!=='none')bad.push('intercepts touches')
   return {actual:mark.textContent,x:r.x,y:r.y,w:r.width,h:r.height,right,bottom,bad}
  },{paused,width,height,safe})
  assert.equal(row.actual,visible)
  row.shot=sha(await page.screenshot({path:join(out,name+'-'+id+'.png')}))
  rows.push({name,id,width,height,safe,...row})
  if(row.bad.length)console.log(name,id,row.bad,row.right,row.bottom)
 }
 await ready()
 for(const size of sizes)await measure('menu',size.id,size)
 await page.locator('#newGame').tap()
 await page.locator('#startJourney').tap()
 await page.locator('body[data-ready=yes] #menu').tap({timeout:60000})
 await page.locator('#pauseVersion').waitFor()
 for(const size of sizes)await measure('pause',size.id,size)
 await page.locator('#resume').tap()
 await page.locator('#pauseVersion').waitFor({state:'hidden'})
 await context.setOffline(true)
 const offline=await page.reload({waitUntil:'domcontentloaded'})
 assert.equal(sha(await offline.body()),files['index.html'])
 await ready()
 await measure('offline','outer',sizes[0])
 assert.equal(rows.length,2*sizes.length+1)
 assert.deepEqual(errors,[])
 assert.deepEqual(rows.filter(r=>r.bad.length).map(r=>[r.id,r.name,r.bad]),[])
 report.complete=true
 console.log(ENGINE,visible,rows.length,'layouts')
}finally{
 await browser?.close()
 await server?.close()
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
