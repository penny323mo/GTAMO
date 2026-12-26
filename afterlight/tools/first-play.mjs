import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createServer} from 'vite'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const name=process.env.PRESET||'desktop'
const size=({desktop:[1280,760],portrait:[390,844],landscape:[844,390],mini:[375,667]})[name]
const dir='output/playwright/'+engine.name()+'-'+name
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await engine.launch({headless:process.env.HEADED!=='1',...(engine===chromium?{channel:'chromium',args:['--mute-audio']}: {})})
try{
 const page=await browser.newPage({viewport:{width:size[0],height:size[1]},hasTouch:name!=='desktop',isMobile:name!=='desktop',deviceScaleFactor:1})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500));if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,500))})
 page.on('pageerror',e=>{console.log('pageerror',e.message);errors.push(e.message)})
 page.on('requestfailed',r=>console.log('requestfailed',r.url().split('?')[0],r.failure()?.errorText))
 const url=server.resolvedUrls.local[0]+'?diagnostics=1&renderer='+(process.env.RENDERER||'auto')
 const res=await page.goto(url,{waitUntil:'domcontentloaded'})
 assert.equal(res.status(),200)
 const diag=page.locator('#diagnostics')
 try{
  await page.locator('body[data-ready=yes]').waitFor({timeout:65000})
  await page.waitForFunction(()=>Number(document.querySelector('#diagnostics')?.dataset.frame)>8,{},{timeout:45000})
  const read=()=>diag.evaluate(e=>JSON.parse(e.textContent))
  const a=await read()
  console.log('loaded',a)
  assert.match(await page.locator('#street').innerText(),/羅馬街/)
  assert.match((await page.locator('#street').innerText()).toLowerCase(),/rua de roma/)
  assert.ok(a.triangles>1500)
  await page.screenshot({path:dir+'/first.png'})
  await page.keyboard.down('w')
  await page.waitForFunction(x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x+1,a.x,{timeout:20000})
  await page.keyboard.up('w')
  const b=await read()
  assert.ok(b.x>a.x+1)
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).y>.25,null,{timeout:10000})
  await page.keyboard.press('Escape')
  await page.locator('#pause:visible').waitFor({timeout:5000})
  await page.screenshot({path:dir+'/pause.png'})
  await page.locator('#resume').click()
  await page.waitForFunction(()=>document.querySelector('#pause').hidden)
  const [width,height]=size
  await page.mouse.move(width*.6,height*.43)
  await page.mouse.down()
  await page.mouse.move(width*.37,height*.47,{steps:5})
  await page.mouse.up()
  await page.waitForFunction(yaw=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).yaw-yaw)>.2,a.yaw)
  await page.screenshot({path:dir+'/turned.png'})
  console.log('finished',await read())
  assert.deepEqual(errors,[])
 }catch(e){console.log('body',(await page.locator('body').innerText()).slice(0,700));await page.screenshot({path:dir+'/error.png',timeout:5000}).catch(()=>{});throw e}
}finally{await browser.close();await server.close()}
