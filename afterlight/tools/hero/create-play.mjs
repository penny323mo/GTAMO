import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {host} from '../static.mjs'
const sizes={desktop:[1440,900],portrait:[390,844],landscape:[844,390],mini:[375,667],compact:[667,375],narrow:[320,568],tablet:[768,1024]}
const size=process.env.PRESET||'desktop',[width,height]=sizes[size],engine=process.env.ENGINE==='webkit'?webkit:chromium
const desktop=size==='desktop',renderer=process.env.RENDERER||'webgl'
const label=process.argv[2]||'creator'
assert.match(label,/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label+'/'+engine.name()+'-'+size+'-'+renderer
await mkdir(dir,{recursive:true})
const server=await host(process.env.RELEASE||'dist')
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
try{
  const page=await browser.newPage({viewport:{width,height},isMobile:!desktop,hasTouch:!desktop,deviceScaleFactor:1})
  const errors=[],states={},requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.url().endsWith('.glb'))requests.push([r.status(),new URL(r.url()).pathname])})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  const read=()=>page.locator('#diagnostics').evaluate(e=>JSON.parse(e.textContent))
  const wait=(expected,frame=0)=>page.waitForFunction(([mode,n])=>{
    const s=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return s.mode===mode&&s.frame>=n
  },[expected,frame],{timeout:30000})
  const later=async(n=3)=>{const s=await read();await wait(s.mode,s.frame+n)}
  async function shot(name,n=6){
    await later(n)
    const s=states[name]=await read()
    assert.equal(s.people,1)
    if(s.mode==='creator'){
      const preview=await page.locator('#previewArea').boundingBox()
      assert.ok(preview.width>200&&preview.height>160,'preview is visible')
      assert.equal(s.joints,52)
      assert.equal(s.visibleCuts,1)
    }
    console.log(name,s.mode,s.backend,s.frame)
    await page.screenshot({path:dir+'/'+name+'.png'})
  }
  async function press(id){
    const btn=page.locator('#'+id)
    await btn.scrollIntoViewIfNeeded({timeout:3000})
    const box=await btn.boundingBox()
    assert.ok(box&&box.x>=-.5&&box.y>=-.5&&box.x+box.width<=width+1&&box.y+box.height<=height+1,id+' reachable '+JSON.stringify(box))
    if(desktop)await btn.click({timeout:4500})
    else await btn.tap({timeout:4500})
  }
  async function slide(key,value){
    const range=page.locator('#range-'+key)
    await range.scrollIntoViewIfNeeded()
    await range.fill(String(value))
    await later(2)
    assert.equal((await read()).look[key],value)
  }
  const url=server.url+'?view=create&diagnostics=1&renderer='+renderer
  try{
    await page.goto(url)
    await page.locator('body[data-ready=yes]').waitFor({timeout:50000})
    assert.equal((await read()).mode,'creator')
    assert.ok(await page.locator('#creator').isVisible())
    await shot('new',9)
    const initial=states.new.look
    for(const field of ['face','eyes','nose','mouth','ears']){
      await press('feature-'+field)
      await press(field+'-2')
      await shot(field,10)
      assert.equal(states[field].look[field],2)
      assert.ok(states[field].close)
    }
    await press('category-hair')
    await press('hair-2')
    await press('hairColor-2')
    await shot('hair')
    await press('preview-back')
    await shot('back',10)
    await press('category-body')
    await press('body-0')
    for(const [key,value] of Object.entries({height:155,build:-100,shoulders:-100,muscle:0}))await slide(key,value)
    await shot('short',11)
    assert.equal(states.short.close,false)
    await press('body-3')
    for(const [key,value] of Object.entries({height:198,build:100,shoulders:100,muscle:100}))await slide(key,value)
    await shot('tall',9)
    assert.ok(states.tall.head[1]>states.short.head[1]+.29)
    await press('category-clothes')
    for(const field of ['shirt','pants','shoes','bag'])await press(field+'-4')
    await shot('colour',9)
    const chosen=states.colour.look
    assert.equal(chosen.hair,2)
    assert.equal(chosen.hairColor,2)
    for(const field of ['shirt','pants','shoes','bag'])assert.equal(chosen[field],4)
    await press('creatorUndo');await later()
    assert.notEqual((await read()).look.bag,4)
    await press('bag-4')
    await press('creatorSave')
    await wait('street',4)
    await shot('street')
    assert.deepEqual(states.street.look,chosen)
    assert.equal(requests.filter(x=>x[1].endsWith('/long.glb')).length,1)
    await page.keyboard.down('Shift');await page.keyboard.down('w')
    await page.waitForFunction(x=>{
      const s=JSON.parse(document.querySelector('#diagnostics').textContent)
      return s.action==='run'&&s.x>x+4
    },states.street.x,{timeout:25000})
    await shot('run',3)
    await page.keyboard.up('w');await page.keyboard.up('Shift')
    await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).action==='idle')
    const here=await read()
    await press('openCreator');await wait('creator',3)
    await press('creatorRandom');await later()
    assert.notDeepEqual((await read()).look,chosen)
    await press('creatorReset');await later()
    assert.deepEqual((await read()).look,initial)
    await press('creatorCancel')
    await wait('street')
    assert.deepEqual((await read()).look,chosen)
    assert.ok(Math.abs((await read()).x-here.x)<.01)
    await page.reload();await wait('creator',7)
    await shot('reopen')
    assert.deepEqual(states.reopen.look,chosen)
    await press('category-body')
    for(const [key,value] of Object.entries({height:155,build:-100,shoulders:-100,muscle:0}))await slide(key,value)
    await press('creatorSave');await wait('street',4)
    await page.keyboard.down('Shift');await page.keyboard.down('w')
    await page.waitForFunction(x=>{
      const s=JSON.parse(document.querySelector('#diagnostics').textContent)
      return s.action==='run'&&s.x>x+4
    },states.street.x,{timeout:25000})
    await shot('run-short',3)
    assert.equal(states['run-short'].look.height,155)
    await page.keyboard.up('w');await page.keyboard.up('Shift')
    assert.deepEqual(errors,[])
  }catch(e){
    console.error(errors)
    await page.screenshot({path:dir+'/failure.png',timeout:5000}).catch(()=>{})
    throw e
  }finally{await writeFile(dir+'/measure.json',JSON.stringify({states,errors,requests},null,2)+'\n')}
}finally{await browser.close();await server.close()}
