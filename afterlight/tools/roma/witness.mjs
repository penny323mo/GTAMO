// Reference frames of the actual game through normal keyboard, drag and menu actions.
import {enterGame} from '../hero/enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const release=process.env.RELEASE||'dist',label=process.argv[2]
const size=process.env.VIEW||'desktop',renderer=process.env.RENDERER||'webgl'
const [width,height]={desktop:[1194,708],small:[900,540],portrait:[390,844],landscape:[844,390],wide:[1440,850]}[size]
assert.match(label,/^[a-z0-9-]+$/)
const dir='evidence/roma/'+label+'/'+engine.name()+'-'+size+'-'+renderer
await mkdir(dir,{recursive:true})
const origin=await host(release)
const {build}=JSON.parse(await readFile(release+'/version.json'))
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const errors=[],shots={},mobile=['landscape','portrait'].includes(size)
try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
  await page.goto(origin.url+'?diagnostics=1&renderer='+renderer,{waitUntil:'domcontentloaded'})
  await enterGame(page)
  await page.locator('body[data-ready=yes]').waitFor({timeout:60000})
  const diag=async()=>JSON.parse(await page.locator('#diagnostics').textContent())
  const wait=async n=>page.waitForFunction(f=>+document.querySelector('#diagnostics').dataset.frame>=f,(await diag()).frame+n,{timeout:40000})
  async function shot(name){
    const d=shots[name]=await diag()
    await page.screenshot({path:dir+'/'+name+'.png'})
    console.log(build,d.backend,name,d.x.toFixed(2),d.z.toFixed(2),d.action,d.draws,d.triangles)
  }
  await wait(6);await shot('start')
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).x>35,null,{timeout:40000})
  await shot('running')
  await page.keyboard.up('w');await page.keyboard.up('ShiftLeft');await wait(18)
  if(!mobile){
    const drag=async(dx,dy=0)=>{
      const x=width/2-dx/2,y=height/2
      await page.mouse.move(x,y);await page.mouse.down()
      await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up();await wait(24)
    }
    await drag(241,-39)
    await shot('school')
    await drag(-446)
    await shot('hang-kei')
    await drag(205,39)
    await page.locator('#menu').click();await page.locator('#time').click()
    await page.locator('#weather').click();await page.locator('#resume').click();await wait(16);await shot('rain')
  }
  assert.deepEqual(errors,[])
}finally{
 await writeFile(dir+'/frames.json',JSON.stringify({build,engine:engine.name(),width,height,errors,shots,physicalDevice:false},null,2)+'\n')
 await browser.close();await origin.close()
}
