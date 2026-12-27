// Require both lines of the street HUD to fit on narrow screens and folded layouts.
import {enterGame} from './enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [dist,dir]=process.argv.slice(2)
assert.ok(dist&&dir)
const {build}=JSON.parse(await readFile(join(dist,'version.json')))
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const local=await host(dist,'/GTAMO-play/play/'+build+'/')
await mkdir(dir)
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const cases=[...duo,{id:'phone',width:390,height:844},{id:'narrow',width:360,height:700}]
const errors=[],rows=[],shots={}
const report={build,engine:engine.name(),physicalDevice:false,rows,shots,errors}
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:382,height:580},deviceScaleFactor:2})
 page.on('pageerror',e=>errors.push(e.message.slice(0,180)))
 for(const [entry,expected] of [['sun-yat-sen','孫逸仙大馬路'],['zone-b','新城B區'],['play','觀音像海濱休憩區']]){
   assert.equal((await page.goto(local.url+'?start='+entry,{waitUntil:'domcontentloaded'})).status(),200)
   await enterGame(page)
   await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
   assert.equal(await page.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
   for(const {width,height,id} of cases){
     await page.setViewportSize({width,height})
     const d=await page.evaluate(async()=>{
       await document.fonts.ready
       await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
       const q=s=>document.querySelector(s),rect=s=>q(s).getBoundingClientRect()
       const button=rect('#guidePin')
       const fit=s=>{const el=q(s)
         return {text:el.textContent,box:[el.clientWidth,el.clientHeight],ink:[el.scrollWidth,el.scrollHeight],
           fits:el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight}}
       return {zh:fit('#street strong'),pt:fit('#street small'),gap:rect('#status').left-button.right,
         head:[button.x,button.y,button.width,button.height],hit:q('#guidePin').contains(document.elementFromPoint(button.x+button.width/2,button.y+button.height/2))}
     })
     const pass=d.zh.text===expected&&!!d.pt.text&&d.zh.fits&&d.pt.fits&&d.gap>=3.9&&d.hit&&d.head[3]>=43.98
     rows.push({entry,id,width,height,...d,pass})
     if(!pass)console.log('Clipped',entry,id,d.zh.fits,d.pt.fits,d.pt.box,d.pt.ink,d.gap,d.hit)
     if(id==='phone'||id==='outer-upright'){
       const name=entry+'-'+id
       const bytes=await page.screenshot({path:join(dir,name+'.png')})
       shots[name]=createHash('sha256').update(bytes).digest('hex')
     }
   }
 }
 const good=rows.filter(d=>d.pass).length
 console.log(engine.name(),build,good+'/'+rows.length)
 assert.equal(good,3*cases.length)
 assert.deepEqual(errors,[])
 report.pass=true
}finally{
 await browser.close();await local.close()
 await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
