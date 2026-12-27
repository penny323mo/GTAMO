// ENGINE=webkit|chromium node tools/hero/curbside.mjs NEW_DIRECTORY
// Development cameras only. The source tree, release and user saves are untouched.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'

const [out]=process.argv.slice(2),engine=process.env.ENGINE??'chromium'
assert.ok(out&&process.argv.length===3,'Supply one unused evidence directory')
assert.ok(['webkit','chromium'].includes(engine),'ENGINE must be webkit or chromium')
const sha=data=>createHash('sha256').update(data).digest('hex')
const viewport={width:1280,height:723}
const fuel=['Amizade · fuel forecourt',['Amizade · service canopy','Amizade · filling island']]
const views=[
 ['m159',[-493.6,1.57,-307.65],[-489.89,2.33,-306.25],'M159 · 總統酒店',['M159 · signs','M159 · mast']],
 ['fuel-far',[-460.28,1.7,-281.85],[-406.54,3.6,-308.6],...fuel],
 ['fuel-corner',[-420.09,1.7,-293],[-406.54,2.9,-308.6],...fuel],
 ['fuel-front',[-406.54,1.66,-290.6],[-406.54,2.8,-309.6],...fuel],
 ['orient',[-300.15,1.7,-293.77],[-282.88,1.3,-309.11],'友誼大馬路 · 置地前地',['Orient · calçada','Orient · hedges']],
]
const weather=[['day',15.9,0],['rain-night',21,1]]

// This function runs only in the local QA lens, after the ordinary screenshot.
// Hold camera, weather, animation and shadow maps still. For each specific mesh,
// read the same framebuffer with and without that mesh. Ignore pixels that also
// change in a repeat control. A submitted but fully obscured draw cannot pass.
function contribution(view,rootName,parts){
 const {scene,renderer,camera}=view,gl=renderer.getContext()
 const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
 const roots=scene.getObjectsByProperty('name',rootName)
 const result={width,height,roots:roots.length,eye:camera.position.toArray(),parts:[]}
 if(roots.length!==1)return result
 const auto=renderer.shadowMap.autoUpdate
 function draw(){
  renderer.render(scene,camera)
  const bytes=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL2 framebuffer read failed')
  return bytes
 }
 function measure(a,b,check){
  let pixels=0,unstable=0,left=width,top=height,right=-1,bottom=-1
  for(let i=0;i<a.length;i+=4){
   const delta=c=>Math.abs(a[i]-c[i])+Math.abs(a[i+1]-c[i+1])+Math.abs(a[i+2]-c[i+2])
   if(delta(check)>3){unstable++;continue}
   if(delta(b)<18)continue
   const x=(i/4)%width,y=height-1-Math.floor(i/4/width)
   left=Math.min(left,x);right=Math.max(right,x)
   top=Math.min(top,y);bottom=Math.max(bottom,y)
   pixels++
  }
  return {pixels,unstable,bounds:pixels?[left,top,right,bottom]:null}
 }
 try{
  renderer.shadowMap.autoUpdate=false
  const normal=draw()
  for(const name of parts){
   const matches=roots[0].getObjectsByProperty('name',name)
   const row={name,matches:matches.length}
   result.parts.push(row)
   if(matches.length!==1||!matches[0].isMesh||!matches[0].visible)continue
   const mesh=matches[0]
   let omitted
   try{mesh.visible=false;omitted=draw()}finally{mesh.visible=true}
   Object.assign(row,measure(normal,omitted,draw()))
  }
  return result
 }finally{
  renderer.shadowMap.autoUpdate=auto
  renderer.render(scene,camera)
 }
}

// Only the existing tools/roma/lenses.ts module receives this in-memory QA
// export. The witness continues to use the real map worker, WASM, Zone and Sky.
const lens=resolve('tools/roma/lenses.ts')
const probe={name:'curbside-lens',enforce:'pre',apply:'serve',
 transform(code,id){
  if(id.split('?')[0]!==lens)return
  return {code:code+'\nwindow.curbsideProbe=('+contribution.toString()+').bind(null,view)\n',map:null}
 }}
const report={engine,viewport,physicalDevice:false,releaseCredit:0,complete:false,
 started:new Date().toISOString(),script:sha(await readFile(new URL(import.meta.url))),
 method:'Vite districtWitness WebGL2. Unmodified screenshots before mesh omission probes. Fixed shadows, RGB sum delta >=18, control drift <=3. No street or device approval.',
 source:{},shots:{},errors:[]}
for(const file of ['tools/roma/lenses.ts','src/render/avenue.ts','src/render/zone.ts','src/roma/public-walks.ts',
 'src/roma/presidente-stop.ts','src/roma/orient-walk.ts','src/roma/amizade-fuel.ts','public/macao.json.gz','public/ribbon.wasm']){
 report.source[file]=sha(await readFile(file))
}
await mkdir(out)
let server,browser,page
try{
 server=await createServer({plugins:[probe],server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
 await server.listen()
 browser=await (engine==='webkit'?webkit.launch():chromium.launch({channel:'chromium'}))
 report.version=browser.version()
 page=await browser.newPage({viewport,deviceScaleFactor:1})
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))})
 page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
 page.on('requestfailed',r=>report.errors.push([new URL(r.url()).pathname,r.failure()?.errorText]))
 const url=server.resolvedUrls.local[0]+'tools/roma/lenses.html?renderer=webgl'
 assert.equal((await page.goto(url,{waitUntil:'domcontentloaded'})).status(),200)
 await page.waitForFunction(()=>typeof window.districtWitness==='function'&&typeof window.curbsideProbe==='function',null,{timeout:120000})
 for(const [name,eye,to,root,parts] of views)for(const [mode,hour,wet] of weather){
  const id=name+'-'+mode
  const {counts,...stats}=await page.evaluate(args=>window.districtWitness(...args),[id,eye,to,hour,wet,2])
  const png=await page.screenshot({timeout:30000}),file=join(out,id+'.png')
  await writeFile(file,png,{flag:'wx'})
  const digest=sha(png)
  assert.equal(sha(await readFile(file)),digest)
  assert.equal(png.readUInt32BE(16),viewport.width)
  assert.equal(png.readUInt32BE(20),viewport.height)
  const audit=await page.evaluate(args=>window.curbsideProbe(...args),[root,parts])
  report.shots[id]={...stats,root,sha256:digest,audit}
  assert.equal(stats.backend,'WebGL2')
  assert.ok(stats.triangles>0&&stats.draws>0&&stats.zoneId>0)
  assert.deepEqual([stats.eye,stats.to,stats.hour,stats.wet,audit.eye],[eye,to,hour,wet,eye])
  assert.deepEqual([audit.width,audit.height],[viewport.width,viewport.height])
  if(audit.roots!==1)report.errors.push([id,root,'expected one root',audit.roots])
  for(const part of audit.parts){
   const [l,t,r,b]=part.bounds??[0,0,0,0]
   if(!(part.matches===1&&part.pixels>=48&&r-l>=4&&b-t>=2&&part.unstable<viewport.width*viewport.height*.01))
    report.errors.push([id,part.name,'insufficient stable visible pixels',part.pixels??0,part.unstable??0])
  }
  if(wet&&digest===report.shots[name+'-day'].sha256)report.errors.push([id,'identical to daylight'])
  console.log(id,stats.zoneId,stats.triangles,audit.parts.map(p=>[p.name,p.pixels]))
 }
 assert.equal(page.url(),url)
 assert.equal(Object.keys(report.shots).length,views.length*weather.length)
 assert.deepEqual(report.errors,[])
 report.complete=true
}catch(e){
 report.failure=String(e).slice(0,640)
 console.error(report.failure)
 process.exitCode=1
}finally{
 try{await browser?.close()}finally{await server?.close()}
 const data=JSON.stringify(report,null,2)+'\n'
 await writeFile(join(out,'report.json'),data,{flag:'wx'})
 console.log(JSON.stringify({complete:report.complete,shots:Object.keys(report.shots).length,report:sha(data),errors:report.errors.length}))
}
