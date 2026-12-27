// ENGINE=webkit|chromium node tools/hero/landmark-starts.mjs STAGED_DIST NEW_DIRECTORY
// One clean mobile context. Traverse public links and reopen without a stop.
// No state injection, clock override, location edits or storage manipulation.
import {enterGame} from './enter-game.mjs'
import {findWalk,landmarks} from '../../src/world/walks.ts'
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
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
assert.ok(files['index.html']&&files['macao.json.gz']&&files['ribbon.wasm'])
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),digest,name)
}
assert.equal(duo.length,10)
const multi=ENGINE==='chromium',dpr=2
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),assets:Object.keys(files).length,
  engine:ENGINE,physicalDevice:false,viewportEmulation:true,dpr,site:SITE??'loopback',started:new Date().toISOString(),
  rows:[],screens:{},errors:[],navigations:0,complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url
let browser,page
const wait=(fn,arg,timeout=24000)=>page.waitForFunction(fn,arg,{timeout})
async function shot(id){
  const name=id+'.png',png=await page.screenshot({timeout:20000})
  await writeFile(join(out,name),png,{flag:'wx'})
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20),size=page.viewportSize()
  assert.deepEqual([width,height],[size.width*dpr,size.height*dpr],name)
  report.screens[id]={width,height,sha256:sha(png)}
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
  const {width,height}=duo.find(s=>s.id==='inner-wide')
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:true,hasTouch:true})
  page=await context.newPage()
  page.setDefaultTimeout(18000)
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,250)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,250))})
  const state=()=>page.evaluate(()=>{
    const q=s=>document.querySelector(s)
    const {x,z,heading,frame,backend,ground,drive,safeCamera,camera,target,service,zoneId,draws,triangles}=JSON.parse(q('#diagnostics').textContent)
    const map=q('#radar'),ctx=map.getContext('2d')
    const pixels=ctx.getImageData(0,0,map.width,map.height).data
    let solid=0,ink=0
    for(let i=3;i<pixels.length;i+=4){if(pixels[i]>80)solid++;if(pixels[i-3]>100)ink++}
    return {x,z,heading,frame,backend,ground,drive,safeCamera,camera,target,stop:service.stop,status:service.save,zoneId,draws,triangles,
      label:[q('#street strong').textContent,q('#street small').textContent],map:{solid,ink,visible:map.getBoundingClientRect().width>0}}
  })
  const ccm=findWalk('ccm')
  assert.equal(landmarks.length,8)
  for(const walk of [ccm,...landmarks,null]){
    const id=walk?.id??'resume',dest=walk??ccm,url=entry+'?'+(walk?'start='+id+'&':'')+'diagnostics=1'
    const response=await page.goto(url,{waitUntil:'domcontentloaded'})
    assert.equal(response.status(),200)
    assert.equal(page.url(),url)
    await enterGame(page)
    await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
    const release=await pin()
    const status=walk===ccm?'saved':'loaded'
    await wait(expected=>{
      const d=JSON.parse(document.getElementById('diagnostics').textContent)
      return Number.isFinite(d.ground)&&Math.abs(d.y-d.ground)<.005&&d.frame>=14&&d.service?.save===expected
    },status)
    const start=await state(),[x,z]=dest.point
    const row={id,release,expected:dest.point,start}
    report.rows.push(row)
    await shot(id)
    assert.deepEqual(start.label,[dest.zh,dest.pt],id)
    assert.equal(start.stop,'ccm')
    assert.equal(start.drive,null)
    assert.ok(start.safeCamera,id+' obstructed camera')
    assert.ok(start.map.visible&&start.map.solid>5000&&start.map.ink>200,id+' empty radar')
    assert.ok(Math.hypot(start.x-x,start.z-z)<.35,id+' displaced')
    assert.ok(Math.cos(start.heading-dest.yaw)>.995,id+' heading')
    if(walk===ccm&&process.env.PLACES==='1'){
      const {visitPlaces}=await import('./visit-places.mjs')
      await visitPlaces({page,out,build,driver:ENGINE,state})
    }
    if(walk&&walk!==ccm){
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      try{
        await wait(([x,z])=>{
          const d=JSON.parse(document.getElementById('diagnostics').textContent)
          return Math.hypot(d.x-x,d.z-z)>1.8
        },[x,z],12000)
      }finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
      const after=row.after=await state()
      const forward=row.forward=(after.x-x)*Math.sin(dest.yaw)+(after.z-z)*Math.cos(dest.yaw)
      assert.ok(forward>1.6,id+' forward movement')
      assert.ok(after.safeCamera&&after.stop==='ccm',id+' running view or save changed')
    }
    await save()
  }
  assert.equal(report.navigations,10)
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
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,starts:report.rows.length,
    pictures:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
