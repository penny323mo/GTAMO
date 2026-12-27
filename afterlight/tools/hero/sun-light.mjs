// node tools/hero/sun-light.mjs STAGED_DIST NEW_DIRECTORY
// SITE may be the exact public, versioned Vercel or Pages directory.
// Observe the ordinary opening camera. No input, interception or game diagnostics.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {webkit} from 'playwright'
import {host} from '../static.mjs'

const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const [dist,out]=process.argv.slice(2),{SITE}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a staged release and an unused output directory')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const manifest=await readFile(join(dist,'version.json'))
const {build,files}=JSON.parse(manifest)
assert.match(build,/^[0-9a-f]{20}$/)
const path='/play/'+build+'/',query='?start=sun-yat-sen'
if(SITE!==undefined)assert.ok(['https://gtamo.vercel.app'+path,'https://penny323mo.github.io/GTAMO-play'+path].includes(SITE),
  'SITE must match the staged public release directory exactly')
assert.equal(sha(await readFile(join(dist,'index.html'))),files['index.html'])
await mkdir(out)

// The mapped post is about 4 m left of the westbound carriageway centre at
// 2917006396. At 594×368 CSS px and 2× DPR, the active faces project near
// (436,90) and (439,151). Keep the traffic lamps separate from the lower
// walk indicator, the HUD and the cars. Require a compact, connected lens.
const windows={red:[385,56,487,119],green:[388,120,490,186]}
const bands={east:[774,276,958,357],middle:[576,267,710,338],west:[300,244,398,296]}
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  started:new Date().toISOString(),engine:'webkit',physicalDevice:false,viewport:[594,368],dpr:2,
  windows,bands,frames:[],screenshots:{},errors:[],complete:false,
  method:'Unaltered WebKit screenshots. Paired traffic lamps above the crossing. Track a moving occlusion of yellow paint from east to west and its clearance. Pixels alone do not identify a vehicle or its stopping distance.'}

function lens({data,width},colour){
  const [x0,y0,x1,y1]=windows[colour],w=x1-x0,h=y1-y0,mask=new Uint8Array(w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*((y+y0)*width+x+x0),r=data[i],g=data[i+1],b=data[i+2]
    // WebKit's colour-managed PNG gives about [171,235,200] for this
    // mint lamp. Verify hue here, then require the two faces to swap brightness.
    mask[x+w*y]=colour==='red'?r>190&&r-g>95&&r-b>85:g>200&&g-r>52&&g-b>25&&b-r>15
  }
  let best=null
  for(let k=0;k<mask.length;k++){
    if(!mask[k])continue
    const q=[k]
    mask[k]=0
    let sx=0,sy=0,l=w,r=0,t=h,b=0
    for(let j=0;j<q.length;j++){
      const u=q[j],x=u%w,y=Math.floor(u/w)
      sx+=x;sy+=y
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
      for(const v of [u-w,u+w,x?u-1:-1,x<w-1?u+1:-1])if(mask[v]){mask[v]=0;q.push(v)}
    }
    const n=q.length,dx=r-l+1,dy=b-t+1
    if(n<48||n>620||dx<7||dy<7||dx>32||dy>32||n<.45*dx*dy)continue
    if(n>(best?.pixels??0))best={x:Math.round(sx/n)+x0,y:Math.round(sy/n)+y0,pixels:n,w:dx,h:dy}
  }
  return best
}

function yellow(p,i){
  const r=p[i],g=p[i+1],b=p[i+2]
  return r>=155&&g>=128&&r-g<=65&&r-g>=2&&g-b>=30&&r-b>=50
}
// A car arriving from the right hides different sections of the marked
// carriageway in order. Sample only paint that was visible at the red light.
function reference({data,width}){
  const mask={}
  for(const [name,[x0,y0,x1,y1]] of Object.entries(bands)){
    const pixels=[]
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=4*(y*width+x)
      if(yellow(data,i))pixels.push(i)
    }
    assert.ok(pixels.length>=400,'Insufficient yellow-box reference in '+name)
    mask[name]=pixels
  }
  return {data,mask}
}
function occlusion(before,{data:p}){
  const changes={},q=before.data
  for(const [name,pixels] of Object.entries(before.mask)){
    let hidden=0
    for(const i of pixels)if(!yellow(p,i)&&Math.abs(p[i]-q[i])+Math.abs(p[i+1]-q[i+1])+Math.abs(p[i+2]-q[i+2])>100)hidden++
    changes[name]=Math.round(1000*hidden/pixels.length)/1000
  }
  return changes
}

async function save(name,{png,row}){
  const file=join(out,name+'.png')
  await writeFile(file,png,{flag:'wx'})
  const digest=sha(png)
  assert.equal(sha(await readFile(file)),digest)
  report.screenshots[name]={frame:row.frame,clock:row.clock,sha256:digest}
}
function minutes(text){
  assert.match(text,/^\d\d:\d\d$/)
  const [h,m]=text.split(':').map(Number)
  return h*60+m
}

let browser,context,origin,last
try{
  if(!SITE)origin=await host(dist,'/GTAMO-play'+path)
  const entry=SITE??origin.url,url=entry+query
  report.url=url
  browser=await webkit.launch()
  report.version=browser.version()
  context=await browser.newContext({viewport:{width:594,height:368},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  assert.equal((await context.cookies()).length,0)
  const page=await context.newPage()
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,180)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,180))})
  page.on('requestfailed',r=>report.errors.push([new URL(r.url()).pathname,r.failure()?.errorText]))
  page.on('response',r=>{
    if(/^(data:|blob:)/.test(r.url()))return
    if(!r.url().startsWith(entry)||r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])
  })
  const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(res.status(),200)
  assert.equal(res.request().redirectedFrom(),null)
  assert.equal(page.url(),url)
  report.index=sha(await res.body())
  assert.equal(report.index,files['index.html'])
  const live=await context.request.get(entry+'version.json',{maxRedirects:0})
  assert.equal(live.status(),200)
  assert.equal(sha(await live.body()),report.manifest)
  await enterGame(page)
  await page.locator('body[data-ready=yes]').waitFor({timeout:130000})
  assert.equal(await page.locator('#street strong').textContent(),'孫逸仙大馬路')
  assert.equal(await page.locator('#street small').textContent(),'Avenida Dr. Sun Yat-Sen')
  assert.equal(await page.locator('#play').getAttribute('data-controls'),'walk')
  assert.equal(await page.locator('#diagnostics').textContent(),'')
  const start=performance.now(),shots=report.screenshots
  let before,redFrame,redSamples=0,greenSamples=0,cleared=0
  while(performance.now()-start<120000){
    const clock=await page.locator('#clock').textContent()
    const png=await page.screenshot({timeout:12000}),image=PNG.sync.read(png)
    assert.equal(image.width,1188);assert.equal(image.height,736)
    const red=lens(image,'red'),green=lens(image,'green')
    const hail=await page.getByRole('button',{name:'截車',exact:true}).first().isVisible()
    const row={frame:report.frames.length,ms:Math.round(performance.now()-start),clock,red,green,hail}
    // Record the central lens pixels even when a colour is not recognised.
    const rgb=(x,y)=>Array.from(image.data.subarray(4*(y*image.width+x),4*(y*image.width+x)+3))
    row.rgb=[rgb(432,91),rgb(434,121),rgb(435,152)]
    report.frames.push(row)
    last={png,row,image}
    if(row.frame===0)await save('entry',last)
    const elapsed=(minutes(clock)-minutes(report.frames[0].clock)+1440)%1440
    if(red&&!green&&!before){
      redSamples++
      redFrame=last
    }
    if(redSamples>=2&&green&&!red){
      const top=redFrame.row.red,dx=green.x-top.x,dy=green.y-top.y
      assert.ok(Math.abs(dx)<=10&&dy>=50&&dy<=76,'Unpaired traffic light colours')
      const at=(im,p,channel)=>im.data[4*(p.y*im.width+p.x)+channel]
      assert.ok(at(redFrame.image,top,0)-at(image,top,0)>125&&at(image,green,1)-at(redFrame.image,green,1)>125,
        'The upper and lower lamps must swap brightness at the same two positions')
      greenSamples++
      if(!before){
        before=reference(redFrame.image)
        report.paint=Object.fromEntries(Object.entries(before.mask).map(([k,v])=>[k,v.length]))
        await save('red',redFrame)
        await save('green',last)
      }
      const {east,middle,west}=row.hidden=occlusion(before,image)
      if(!shots.east&&east>.28&&west<.18)await save('east',last)
      else if(shots.east&&!shots.middle&&middle>.28)await save('middle',last)
      else if(shots.middle&&!shots.west&&west>.28&&east<.18)await save('west',last)
      else if(shots.west){
        cleared=Math.max(east,middle,west)<.12?cleared+1:0
        // Keep watching past the west sample until the tail leaves the far edge.
        if(cleared>=8){await save('clear',last);break}
      }
    }
    if(elapsed>=8&&!redFrame||elapsed>=14)break
    await page.waitForTimeout(before?100:270)
  }
  report.redSamples=redSamples;report.greenSamples=greenSamples
  assert.equal(page.url(),url)
  assert.deepEqual(report.errors,[])
  assert.ok(redSamples>=2,'No repeated red traffic lens near OSM 2917006396')
  assert.ok(greenSamples>=2,'No matching lower green lens following red')
  for(const name of ['red','green','east','middle','west','clear'])assert.ok(shots[name],'Missing visual evidence for '+name)
  // The pickup prompt belongs to an approaching car. Its braking window can
  // close before the bonnet covers the first 28% of the east paint sample.
  report.hailFrames=report.frames.filter(r=>r.hail&&r.green&&r.ms>=report.frames[shots.east.frame].ms-1000&&
    r.frame<=shots.west.frame).map(r=>r.frame)
  assert.ok(report.hailFrames.length,'No visible vehicle interaction on the green approach')
  report.complete=true
}catch(e){
  report.failure=String(e).slice(0,420)
  if(last)await save('failure',last)
  process.exitCode=1
}finally{
  try{await context?.close()}finally{
    try{await browser?.close()}finally{await origin?.close()}
  }
  const file=join(out,'report.json')
  await writeFile(file,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({build,complete:report.complete,frames:report.frames.length,red:report.redSamples,
    green:report.greenSamples,pictures:Object.keys(report.screenshots),failure:report.failure,errors:report.errors,report:sha(await readFile(file))}))
}
