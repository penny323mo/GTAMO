// ENGINE=webkit|chromium [INSETS=1] node tools/hero/duo-hint.mjs SEALED_DIST NEW_DIRECTORY
// Public interface only. No save edits, camera changes or custom placements.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'
import {enterGame} from './enter-game.mjs'

const [dist,out]=process.argv.slice(2),engine=process.env.ENGINE??'webkit',insets=process.env.INSETS==='1'
assert.ok(dist&&out&&['webkit','chromium'].includes(engine)&&(!insets||engine==='chromium'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(manifest)
assert.match(build,/^[a-f0-9]{20}$/)
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),digest,name)
}
const site=process.env.SITE,path='/play/'+build+'/'
if(site)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(site))
const rows=[],errors=[],report={build,engine,insets,site:site??'loopback',manifest:sha(manifest),
  physicalDevice:false,rows,errors,complete:false}
await mkdir(out)
const local=site?null:await host(dist,'/GTAMO-play'+path),entry=site??local.url
let browser
try{
  browser=await (engine==='webkit'?webkit:chromium).launch(engine==='chromium'?{channel:'chromium'}:{})
  const page=await browser.newPage({viewport:{width:382,height:580},deviceScaleFactor:1,hasTouch:true,isMobile:true})
  const session=insets?await page.context().newCDPSession(page):undefined
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
  assert.equal((await page.goto(entry+'?diagnostics=1&renderer=webgl&start=play',{waitUntil:'domcontentloaded'})).status(),200)
  await enterGame(page)
  await page.locator('body[data-ready=yes]').waitFor({timeout:90000})
  const version=await page.request.get(entry+'version.json')
  assert.equal(version.status(),200)
  assert.equal(sha(await version.body()),sha(manifest))
  assert.ok(page.url().startsWith(entry+'?'))
  await page.locator('#context').filter({hasText:'有轆垃圾桶'}).waitFor()
  for(const {id,width,height} of duo){
    const safe=!session?{top:0,right:0,bottom:0,left:0}:width<height?{top:30,right:34,bottom:25,left:7}:
      id.endsWith('large')?{top:12,right:45,bottom:23,left:12}:{top:12,right:12,bottom:23,left:45}
    if(session)await session.send('Emulation.setSafeAreaInsetsOverride',{insets:safe})
    await page.setViewportSize({width,height})
    const frame=await page.locator('#diagnostics').evaluate(n=>Number(n.dataset.frame))
    await page.waitForFunction(f=>Number(document.querySelector('#diagnostics').dataset.frame)>=f+6,frame)
    const row=await page.evaluate(({id,width,height,safe})=>{
      const q=s=>document.querySelector(s),hint=q('#context'),box=hint.getBoundingClientRect(),bad=[]
      const d=JSON.parse(q('#diagnostics').textContent)
      const overlaps=r=>box.left<r.right&&box.right>r.left&&box.top<r.bottom&&box.bottom>r.top
      if(innerWidth!==width||innerHeight!==height||d.backend!=='WebGL2')bad.push('viewport or backend')
      if(hint.hidden||!box.width||!box.height||hint.innerText!=='有轆垃圾桶'||hint.scrollWidth>hint.clientWidth+1||
         hint.scrollHeight>hint.clientHeight+1||q('#touch .use').getAttribute('aria-label')!=='執起')bad.push('pickup prompt')
      for(const [side,value] of Object.entries(safe))
        if(Math.abs(parseFloat(getComputedStyle(q('#map')).getPropertyValue('padding-'+side))-value)>.01)bad.push('inset '+side)
      if(box.left<safe.left||box.right>width-safe.right||box.top<safe.top||box.bottom>height-safe.bottom)bad.push('unsafe')
      // Standing silhouette at this spawn only. See design/duo-street-hint.md.
      if(width<540&&height>width&&overlaps({left:width*.30,right:width*.51,top:height*.37,bottom:height*.74}))bad.push('avatar')
      for(const el of document.querySelectorAll('#guidePin,#status,#mapButton,#pad,#touch button,#toast,#credit,#condition')){
        const r=el.getBoundingClientRect()
        if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')continue
        const name=el.id||el.dataset.key
        if(overlaps(r))bad.push('overlaps '+name)
        if(el.matches('button,#pad')&&(el.disabled||Math.min(r.width,r.height)<43.98||
           !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))))bad.push('blocked '+name)
      }
      return {id,width,height,safe,frame:d.frame,label:hint.innerText,box:[box.x,box.y,box.width,box.height],bad}
    },{id,width,height,safe})
    row.pngSha256=sha(await page.screenshot({path:join(out,id+'.png')}))
    rows.push(row)
    console.log(id,row.box,row.bad)
  }
  await page.locator('#touch .use').tap()
  await page.locator('#play[data-controls=carry] #touch .hail[aria-label="放低"]').tap()
  await page.locator('#play[data-controls=walk]').waitFor()
  report.pickedAndDropped=true
  assert.deepEqual(errors,[])
  assert.equal(rows.length,10)
  assert.deepEqual(rows.filter(r=>r.bad.length).map(r=>[r.id,...r.bad]),[])
  report.complete=true
}finally{
  await browser?.close()
  await local?.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
