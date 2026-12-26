// Run with a built distribution from /GTAMO/, so asset URLs and workers are exercised.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {host} from '../static.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const preset=process.env.PRESET||'desktop'
const [width,height]=({desktop:[1320,800],portrait:[390,844],landscape:[844,390],mini:[375,667]})[preset]
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const useTouch=preset!=='desktop'
const backend=process.env.RENDERER||'auto'
const label=process.argv[2]||'stage'
assert.match(label,/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label+'/'+engine.name()+'-'+preset+'-'+backend
await mkdir(dir,{recursive:true})
const server=await host(process.env.RELEASE||'dist')
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
try{
  const page=await browser.newPage({viewport:{width,height},hasTouch:useTouch,isMobile:useTouch,deviceScaleFactor:1})
  const errors=[],states={},requested=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.url().endsWith('.glb'))requested.push([r.status(),new URL(r.url()).pathname])})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  const read=()=>page.locator('#diagnostics').evaluate(el=>JSON.parse(el.textContent))
  const waitFor=async(k,expected,steps=0)=>{
    const frame=steps?(await read()).frame+steps:0
    await page.waitForFunction(([k,v,f])=>{
      const s=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
      return s[k]===v&&s.frame>=f
    },[k,expected,frame],{timeout:26000})
  }
  const shot=async name=>{
    states[name]=await read()
    console.log(name,states[name].backend,states[name].action,states[name].mode,states[name].frame)
    await page.screenshot({path:dir+'/'+name+'.png'})
  }
  async function click(id){
    const item=page.locator('#'+id)
    const box=await item.boundingBox()
    assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=width+1 && box.y+box.height<=height+1,id)
    if(useTouch)await item.tap()
    else await item.click()
  }
  try{
    await page.goto(server.url+'?view=lead&renderer='+backend+'&diagnostics=1')
    await page.locator('body[data-ready=yes]').waitFor({timeout:55000})
    assert.equal((await read()).mode,'portrait')
    await waitFor('action','idle',6)
    await shot('body')
    assert.equal(states.body.people,1)
    assert.equal(states.body.joints,52)
    assert.ok(states.body.parts>=15)
    assert.equal(await page.locator('#hud').isVisible(),false)
    await click('portraitNear')
    await waitFor('close',true,13)
    await shot('portrait')
    await click('portraitNear')
    await waitFor('close',false,12)
    await page.mouse.move(width*.32,height*.41)
    await page.mouse.down()
    await page.mouse.move(width*.73,height*.43,{steps:7})
    await page.mouse.up()
    await waitFor('action','idle',5)
    await shot('turned')
    assert.ok(Math.abs(states.turned.angle-states.body.angle)>1.55)
    assert.ok(Math.abs(states.turned.pelvisOffset)<.0001,'turntable must not feed heading into the stance solver')
    assert.ok(Math.abs(states.turned.turnRate)<.0001,'the still character must not lean while the viewer rotates')
    for(const action of ['walk','run','idle']){
      await click('pose-'+action)
      await waitFor('action',action,8)
      await shot(action)
    }
    assert.equal(requested.filter(x=>x[1].endsWith('/assets/long.glb')&&x[0]===200).length,1)
    if(!process.env.ONLY_STUDIO){
      await click('backToStreet')
      await waitFor('mode','street')
      const a=await read()
      assert.equal(a.people,1)
      assert.equal(a.joints,52)
      assert.equal(a.drive,null)
      assert.equal(await page.locator('#objective').isVisible(),false)
      assert.equal(await page.locator('#waypoint').isVisible(),false)
      assert.match(await page.locator('#street').innerText(),/羅馬街/)
      await shot('start')
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await waitFor('action','run',8)
      await page.waitForFunction(x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x+4,a.x,{timeout:30000})
      await shot('running')
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      await waitFor('action','idle',6)
      await shot('stopped')
      assert.ok(states.stopped.x>states.start.x+4)
      await click('menu')
      await click('showPortrait')
      await waitFor('mode','portrait')
      await click('backToStreet')
      await waitFor('mode','street')
      assert.ok(Math.abs((await read()).x-states.stopped.x)<.002,'leaving inspection did not change position')
    }
    assert.deepEqual(errors,[])
  }catch(e){
    console.error(errors)
    console.error((await page.locator('body').innerText()).slice(0,270))
    await page.screenshot({path:dir+'/failure.png',timeout:5500}).catch(()=>{})
    throw e
  }finally{await writeFile(dir+'/measure.json',JSON.stringify({states,errors,requested},null,2)+'\n')}
}finally{await browser.close();await server.close()}
