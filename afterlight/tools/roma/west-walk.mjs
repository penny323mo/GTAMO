// RECORD=1 node tools/roma/west-walk.mjs <fresh-output-directory>
// Desktop rendering witness, not a gameplay, performance or survey acceptance test.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {webkit} from 'playwright'
import {createServer} from 'vite'
import {recording,closePage} from '../hero/street-video.mjs'
import {westRoute} from './west-walk-path.mjs'
import {artsRoute} from './arts-walk-path.mjs'

const dir=process.argv[2],viewport={width:1060,height:636}
assert.ok(dir&&process.env.RECORD==='1','Specify a fresh output directory and RECORD=1')
const {paths,meta}=JSON.parse(gunzipSync(await readFile('public/macao.json.gz')))
const arts=process.env.ARTS==='1'
const route=arts?artsRoute(paths):westRoute(paths),speed=3.25,hour=10.71,wet=0
const report={arts,started:new Date().toISOString(),viewport,route,speed,hour,wet,asOf:meta.asOf,source:meta.sha256,
 kind:'continuous desktop WebKit camera witness',physicalDevice:false,releaseCredit:0,errors:[],navigations:0}
await mkdir(dir)
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
let browser,page
try{
 await server.listen()
 browser=await webkit.launch()
 page=await browser.newPage({viewport,deviceScaleFactor:1,...recording(dir,viewport.width,viewport.height)})
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,250))})
 page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
 const html=(await readFile('tools/roma/lenses.html','utf8')).replace('/lenses.ts','/west-walk-view.mjs'+(arts?'?arts=1':''))
 await page.route('**/west-view.html?renderer=webgl',r=>r.fulfill({body:html,contentType:'text/html'}))
 await page.goto(server.resolvedUrls.local[0]+'west-view.html?renderer=webgl')
 await page.waitForFunction(()=>window.westWalk!==undefined,null,{timeout:60000})
 Object.assign(report,await page.evaluate(p=>window.westWalk(...p),[route,speed,hour,wet]))
 const {samples}=report
 assert.equal(report.backend,'WebGL2')
 assert.equal(report.navigations,1)
 assert.equal(samples[0].s,0)
 if(arts){
  assert.equal(samples.at(-1).s,route.length)
  assert.ok(Math.hypot(samples.at(-1).x+565.24,samples.at(-1).z+273.93)<1e-6)
 }else{
  assert.equal(samples.at(-1).s,route.length-.76)
  assert.ok(Math.abs(Math.hypot(samples.at(-1).x+961.82,samples.at(-1).z+302.17)-.76)<1e-6)
 }
 assert.ok(samples.length>200&&samples.every(p=>p.triangles>0))
 for(let i=1;i<samples.length;i++){
  const a=samples[i-1],b=samples[i]
  assert.ok(b.time>=a.time&&b.s>=a.s&&b.s-a.s<=.325001)
  assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<=b.s-a.s+1e-6)
  assert.ok(Math.abs(b.yaw-a.yaw)<.27)
 }
 assert.deepEqual(report.errors,[])
 console.log(report.backend,samples.length,'samples',samples.at(-1).s,'metres',samples.at(-1).time,'ms')
}finally{
 try{if(page)await closePage(page,dir,'walk',report)}
 finally{
  report.finished=new Date().toISOString()
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
  await browser?.close()
  await server.close()
 }
}
