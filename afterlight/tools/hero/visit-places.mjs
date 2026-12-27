// Additional live checks use public controls on the sealed build. They do
// not set a save, player position, traffic or time through the page.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {duo} from './duo-sizes.mjs'
import {guidePages,numberOfStop} from '../../src/ui/guide-index.ts'

const sha=b=>createHash('sha256').update(b).digest('hex')
const tap=(p,s)=>p.locator(s).tap()
async function open(p){
 await tap(p,'#mapButton')
 await p.locator('#map[open]').waitFor()
 assert.equal(await p.locator('#guideFlip').count(),1,'landmark page not installed')
}
async function reveal(p,i){
 const dest=String(i)
 if(await p.locator('#map').getAttribute('data-page')!==dest)await tap(p,'#guideFlip')
 assert.equal(await p.locator('#map').getAttribute('data-page'),dest)
}

export async function guideGuard(page){
 const start=await page.locator('#map').getAttribute('data-page')
 assert.ok(start==='1'||start==='0')
 const before=await page.locator('#guideStops [aria-pressed=true]').getAttribute('data-walk')
 await reveal(page,start==='1'?0:1)
 await tap(page,'#guidePins button:nth-child(2)')
 await reveal(page,Number(start))
 assert.equal(await page.locator('#guideStops [aria-pressed=true]').getAttribute('data-walk'),before)
}

async function measureHUD(page,id,size){
 await page.setViewportSize({width:size.width,height:size.height})
 return await page.evaluate(async([id,name])=>{
  await document.fonts.ready
  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  const q=s=>document.querySelector(s),rect=s=>q(s).getBoundingClientRect()
  const pin=rect('#guidePin'),map=rect('#mapButton'),status=rect('#status')
  const label=['strong','small'].map(k=>{
    const el=q('#street '+k)
    return {text:el.textContent,fit:el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1}
  })
  const pad=q('#pad'),r=pad.getBoundingClientRect()
  return {id,name,label,height:pin.height,gap:map.top-pin.bottom,status:status.left-pin.right,pad:r.width?r.top-map.bottom:null,
    onScreen:map.top>=0&&map.left>=0&&map.bottom<=innerHeight&&map.right<=innerWidth,
    hit:q('#mapButton').contains(document.elementFromPoint(map.x+map.width/2,map.y+map.height/2))}
 },[id,size.id])
}

export async function visitPlaces({page,out,build,driver,state}){
 const dir=join(out,'places')
 await mkdir(dir)
 const report={build,driver,physicalDevice:false,guide:[],visits:[],labels:[],images:{},complete:false}
 const capture=async name=>{
  const png=await page.screenshot({scale:'css',timeout:18000})
  await writeFile(join(dir,name+'.png'),png,{flag:'wx'})
  report.images[name]=sha(png)
 }
 const record=()=>writeFile(join(dir,'checks.json'),JSON.stringify(report,null,2)+'\n')
 let mapOpen=false
 try{
  await open(page)
  mapOpen=true
  await guideGuard(page)
  await reveal(page,1)
  for(const size of duo){
   await page.setViewportSize({width:size.width,height:size.height})
   for(const [index,group] of guidePages[1].entries()){
    await tap(page,'#guideRegions button:nth-child('+(index+1)+')')
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
    const row=await page.evaluate(()=>{
     const q=s=>document.querySelector(s),map=q('#map')
     const problems=[],used=[]
     for(const b of map.querySelectorAll('#guideFlip,#guideGo,#guideClose,#guideRegions button,#guidePins button')){
       const a=b.getBoundingClientRect(),cx=(a.left+a.right)/2,cy=(a.top+a.bottom)/2
       const name=b.id||b.dataset.pin||b.textContent
       if(a.left<-.25||a.top<-.25||a.right>innerWidth+.25||a.bottom>innerHeight+.25||a.width<43.95||a.height<43.95)
        problems.push([name,'size',a.toJSON()])
       if(!b.contains(document.elementFromPoint(cx,cy)))problems.push([name,'covered'])
       if(used.some(t=>a.left<t.right-.1&&a.right>t.left+.1&&a.top<t.bottom-.1&&a.bottom>t.top+.1))problems.push([name,'overlap'])
       used.push(a)
     }
     if(q('#guideStops').scrollWidth>q('#guideStops').clientWidth+1||map.scrollWidth>map.clientWidth+1||
        map.scrollHeight>map.clientHeight+1)problems.push(['map','overflow'])
     return {problems,buttons:used.length,name:q('#guideRegions [aria-pressed=true]').textContent,
       ids:[...map.querySelectorAll('[data-walk]')].map(b=>b.dataset.walk),
       pins:[...map.querySelectorAll('[data-pin]')].map(b=>b.dataset.pin)}
    })
    report.guide.push({id:size.id,...row})
    if(!index||row.problems.length)await capture(size.id+'-'+index)
    assert.deepEqual(row.problems,[],size.id+' '+group.name+' '+JSON.stringify(row.problems))
    assert.equal(row.buttons,10)
    assert.equal(row.name,group.name)
    assert.deepEqual(row.ids,group.stops.map(s=>s.id))
    assert.deepEqual(row.pins,row.ids)
   }
  }
  for(const [index,group] of guidePages[1].entries()){
   for(const [i,s] of group.stops.entries()){
    const {width,height,id}=duo[(index*4+i+2)%duo.length]
    await page.setViewportSize({width,height})
    if(!mapOpen)await open(page)
    await reveal(page,1)
    await tap(page,'#guideRegions button:nth-child('+(index+1)+')')
    const selector=i%2?'data-pin':'data-walk'
    await tap(page,'['+selector+'="'+s.id+'"]')
    await guideGuard(page)
    const selected=page.locator('#guideStops [aria-pressed=true]')
    assert.equal(await selected.getAttribute('data-walk'),s.id)
    assert.equal(await selected.locator('b').textContent(),numberOfStop(s))
    assert.equal(await selected.locator('small').textContent(),s.pt)
    assert.ok((await page.locator('#guideGo').textContent()).includes(s.zh))
    assert.ok(await page.locator('#guideGo').evaluate(b=>b.scrollWidth<=b.clientWidth+1))
    if(['court','forum','presidente'].includes(s.id))await capture('choose-'+s.id)
    await tap(page,'#guideGo')
    await page.locator('#map[open]').waitFor({state:'hidden'})
    mapOpen=false
    await page.waitForFunction(([x,z])=>{
      const a=JSON.parse(document.getElementById('diagnostics').textContent)
      return Math.hypot(a.x-x,a.z-z)<.35&&a.safeCamera&&Number.isFinite(a.ground)&&Math.abs(a.y-a.ground)<.005
    },s.point,{timeout:22000})
    const live=await state()
    report.visits.push({id:s.id,viewport:id,input:selector,position:[live.x,live.z],label:live.label,
      camera:live.camera,save:live.stop,safe:live.safeCamera,backend:live.backend})
    await capture('visit-'+s.id)
    for(const sample of duo)report.labels.push(await measureHUD(page,s.id,sample))
    assert.equal(live.stop,'ccm')
    assert.equal(live.drive,null)
    assert.ok(live.safeCamera&&live.map.visible&&live.map.ink>200)
    if(s.id!=='sun-yat-sen')assert.deepEqual(live.label,[s.zh,s.pt])
    assert.ok(Math.cos(live.heading-s.yaw)>.995,s.id)
    await record()
   }
  }
  assert.equal(report.labels.length,120)
  const bad=report.labels.filter(row=>row.gap<4||row.status<3.9||!row.hit||!row.onScreen||
    (row.pad!==null&&row.pad<4)||row.label.some(l=>!l.fit))
  assert.deepEqual(bad,[],'Street label overlap '+JSON.stringify(bad.map(x=>[x.id,x.name,x.gap,x.status,x.pad])))
  assert.equal(report.guide.length,30)
  assert.equal(new Set(report.visits.map(v=>v.id)).size,12)
  for(const [file,h] of Object.entries(report.images))assert.equal(sha(await readFile(join(dir,file+'.png'))),h)
  report.complete=true
  console.log('guide check',report.visits.length,'destinations',report.guide.length,'layouts')
 }catch(error){
  await capture('failure').catch(()=>{})
  throw error
 }finally{
  await record()
  const {width,height}=duo.find(s=>s.id==='inner-wide')
  await page.setViewportSize({width,height})
 }
}
