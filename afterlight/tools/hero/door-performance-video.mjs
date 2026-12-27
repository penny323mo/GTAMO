// TASK=pull RELEASE=dist node tools/hero/door-performance-video.mjs <run-id>
// Wrap Playwright video capture around the unmodified public, touch-driven test.
// The frame observer only reads the game's public diagnostics, never its objects.
import {chromium,webkit} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
assert.equal(process.env.TASK,'pull')
const name=process.argv[2]
assert.match(name,/^[a-z0-9-]+$/)
const driver=process.env.ENGINE==='webkit'?webkit:chromium
const path='evidence/roma/'+name+'/'+driver.name()+'-play-'+(process.env.RENDERER??'webgl')
await mkdir(path,{recursive:true})
const launch=driver.launch.bind(driver)
driver.launch=async(...options)=>{
  const browser=await launch(...options)
  const newPage=browser.newPage.bind(browser),close=browser.close.bind(browser)
  browser.newPage=async options=>{
    const {width,height}=options.viewport
    const size={width:width+(width%2),height:height+(height%2)}
    const page=await newPage({...options,recordVideo:{dir:path,size}})
    const video=page.video()
    const trace=[]
    await page.exposeFunction('__collectDoorMotion',subset=>trace.push(...subset))
    await page.addInitScript(()=>{
      let rows=[]
      function flush(){
        const data=rows
        rows=[]
        return globalThis.__collectDoorMotion(data)
      }
      globalThis.__flushDoorMotion=flush
      document.addEventListener('DOMContentLoaded',()=>{
        const d=document.getElementById('diagnostics')
        if(!d)return
        new MutationObserver(()=>{
          if(!d.textContent)return
          const {frame,age,x,y,z,yaw,heading,speed,drive,boarding,doorFrame,target,camera,safeCamera,streetPlay}=JSON.parse(d.textContent)
          if(!streetPlay)return
          const {takeover,hail,escaped}=streetPlay
          rows.push({ms:performance.now(),frame,age,x,y,z,yaw,heading,speed,drive,boarding,doorFrame,target,camera,safeCamera,takeover,hail,escaped})
          if(rows.length>=30)void flush()
        }).observe(d,{childList:true,characterData:true,subtree:true})
      })
    })
    browser.close=async()=>{
      try{
        await page.evaluate(()=>globalThis.__flushDoorMotion?.()).catch(()=>{})
        await page.context().close()
        await video.saveAs(path+'/uncut.webm')
        const sha256=createHash('sha256').update(await readFile(path+'/uncut.webm')).digest('hex')
        await writeFile(path+'/motion.json',JSON.stringify({size,sha256,trace},null,2)+'\n')
        await video.delete()
        console.log('Continuous video',sha256,'public frames',trace.length)
      }finally{await close()}
    }
    return page
  }
  return browser
}
await import('./street-play.mjs')
