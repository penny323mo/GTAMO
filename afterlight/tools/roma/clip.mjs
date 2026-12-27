// Fixed-step capture of a real release. Never use these frames to measure performance.
import {enterGame} from '../hero/enter-game.mjs'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {host} from '../static.mjs'
const release=process.env.RELEASE||'dist'
const label=process.argv[2],duration=Number(process.env.DURATION||21)
assert.match(label,/^[a-z0-9-]+$/)
assert.ok(duration>0&&duration<=30)
const dir='evidence/roma/'+label+'/film'
await mkdir(dir,{recursive:true})
const file=dir+'/Rua-de-Roma.mp4'
const {build}=JSON.parse(await readFile(release+'/version.json'))
const server=await host(release)
const browser=await chromium.launch({channel:'chromium'})
const errors=[],progress=[]
const video=spawn('ffmpeg',['-loglevel','error','-n','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0',
 '-an','-c:v','libx264','-threads','3','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',file],
 {stdio:['pipe','ignore','inherit']})
const finished=once(video,'close')
video.stdin.on('error',err=>errors.push(err.message))
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await page.clock.install()
 await page.goto(server.url+'?diagnostics=1&renderer=webgl')
 await enterGame(page)
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:60000})
 const read=async()=>page.evaluate(()=>JSON.parse(document.querySelector('#diagnostics').textContent))
 const start=await read()
 assert.ok(start.roma&&Math.abs(start.x-24)<.01&&Math.abs(start.z+10.56)<.01)
 const stopAt=await page.evaluate(()=>Date.now()+450)
 await page.clock.pauseAt(new Date(stopAt))
 let last=0
 for(let i=0;i<duration*30;i++){
  if(i===9)await page.keyboard.down('w')
  if(i===32)await page.keyboard.down('ShiftLeft')
  if(i===591){await page.keyboard.up('ShiftLeft');await page.keyboard.up('w')}
  const ms=Math.round((i+1)*1000/30)
  await page.clock.runFor(ms-last);last=ms
  const bytes=await page.screenshot({type:'jpeg',quality:96})
  if(!video.stdin.write(bytes))await once(video.stdin,'drain')
  if(i%15===0||i===duration*30-1){
    const d=await read()
    progress.push({i,ms,x:d.x,z:d.z,y:d.y,frame:d.frame,heading:d.heading,action:d.action})
    if(i%60===0)console.log(i,d.x.toFixed(2),d.z.toFixed(2),d.action,d.frame)
    assert.ok(Math.abs(d.z+10.56)<.02)
    assert.deepEqual(errors,[])
  }
 }
 if(duration===21)assert.ok(progress.at(-1).x>124)
}finally{
 video.stdin.end()
 const [code]=await finished
 await browser.close();await server.close()
 await writeFile(dir+'/receipt.json',JSON.stringify({build,code,errors,progress,fixedStep:true,physicalDevice:false},null,2)+'\n')
 assert.equal(code,0)
}
