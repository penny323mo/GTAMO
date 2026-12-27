// Uninterrupted keyboard run. Independent of the route witness with photographs and skeleton inspection.
import {enterGame} from '../hero/enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.ENGINE==='chromium'?chromium:webkit
const release=process.env.RELEASE??'dist',label=process.argv[2]
assert.match(label,/^[a-z0-9-]+$/)
const folder='evidence/roma/'+label+'/'+engine.name()
await mkdir(folder,{recursive:true})
const origin=await host(release)
const {build}=JSON.parse(await readFile(release+'/version.json'))
const errors=[]
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
try{
 for(let i=0;i<Number(process.env.RUNS||2);i++){
  const p=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(origin.url+'?diagnostics=1&renderer=webgl',{waitUntil:'domcontentloaded'})
  await enterGame(p)
  await p.waitForFunction(()=>+document.querySelector('#diagnostics').dataset.frame>=28,null,{timeout:60000})
  await p.keyboard.down('Shift');await p.keyboard.down('w')
  const route=await p.evaluate(()=>new Promise((resolve,reject)=>{
    const frames=[],el=document.querySelector('#diagnostics')
    function check(){
      const now=performance.now(),d=JSON.parse(el.textContent),last=frames.at(-1)
      if(!last||last.frame!==d.frame)frames.push({ms:now,dt:last?now-last.ms:0,frame:d.frame,x:d.x,z:d.z,geo:d.geo,tex:d.textures,draws:d.draws,tris:d.triangles,id:d.zoneId})
      if(d.x>=124)return resolve(frames)
      if(now-frames[0].ms>48000)return reject(Error('did not reach x=124'))
      requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  }))
  await p.keyboard.up('w');await p.keyboard.up('Shift')
  const sorted=route.slice(1).sort((a,b)=>a.dt-b.dt),summary={
    engine:engine.name(),build,physicalDevice:false,run:i,frames:route.length,
    fps:(route.length-1)*1000/(route.at(-1).ms-route[0].ms),p95:sorted[Math.floor(.95*sorted.length)].dt,
    worst:sorted.at(-1),over100ms:sorted.filter(f=>f.dt>100),
    swaps:route.filter((f,k)=>k&&f.id!==route[k-1].id),
  }
  await writeFile(folder+'/continuous-'+i+'.json',JSON.stringify({summary,route,errors})+'\n')
  assert.ok(route[0].x<27&&route.at(-1).x>=124&&route.every(f=>Math.abs(f.z+10.56)<.05))
  assert.ok(summary.swaps.length>0)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(summary))
  await p.close()
 }
}finally{await browser.close();await origin.close()}
