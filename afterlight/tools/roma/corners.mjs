// Camera QA for the rendered district. This is a foreground, loopback-only Vite fixture.
import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {romaCameras} from '../roma-cameras.ts'
import assert from 'node:assert/strict'

const label=process.argv[2],engine=process.env.ENGINE==='webkit'?webkit:chromium
assert.match(label,/^[a-z0-9-]+$/)
const backend=process.env.RENDERER==='auto'?'auto':'webgl',hour=Number(process.env.HOUR||15.9),rain=Number(process.env.RAIN||0)
const dir='evidence/roma/'+label+'/'+engine.name()+'-corners-'+backend
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const shots=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:1})
 page.on('response',r=>{if(r.status()>=400)errors.push([new URL(r.url()).pathname,r.status()].join(' '))})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,240))})
 page.on('console',m=>{if(m.type()==='error')errors.push([m.location().url,m.text().slice(0,350)].join(' '))})
 await page.goto(server.resolvedUrls.local[0]+'tools/roma/lenses.html?renderer='+backend)
 await page.waitForFunction(()=>window.witness!==undefined,null,{timeout:45000})
 for(const {id,width,height,eye,vFovDeg} of romaCameras){
  await page.setViewportSize({width,height})
  const shot=await page.evaluate(p=>window.witness(...p),[id,hour,rain])
  assert.deepEqual(shot.eye,eye);assert.equal(shot.fov,vFovDeg)
  assert.equal(shot.width,width);assert.equal(shot.height,height)
  const png=await page.screenshot({path:dir+'/'+id+'.png'})
  shot.sha256=createHash('sha256').update(png).digest('hex')
  assert.ok(shot.triangles>0&&png.length>30000)
  if(backend==='webgl')assert.equal(shot.backend,'WebGL2')
  shots.push(shot)
  console.log(id,shot.backend,shot.draws,shot.triangles)
 }
 assert.equal(shots.length,romaCameras.length);assert.deepEqual(errors,[])
}finally{
 await writeFile(dir+'/report.json',JSON.stringify({shots,errors,releaseCredit:0,physicalDevice:false},null,2)+'\n')
 await browser.close();await server.close()
}
