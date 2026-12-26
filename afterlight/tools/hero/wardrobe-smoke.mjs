import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {baseLook} from '../../src/actors/appearance.ts'
import assert from 'node:assert/strict'

// Use a new, isolated browser context on an ephemeral loopback origin.
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const dir='evidence/hero/guard-'+engine.name()
await mkdir(dir,{recursive:true})
const service=await host(process.env.RELEASE||'dist')
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const result={},errors=[]
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>errors.push(e.message))
  const read=()=>page.locator('#diagnostics').evaluate(e=>JSON.parse(e.textContent))
  const has=async(mode)=>page.waitForFunction(m=>{
    const s=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return s.mode===m&&s.frame>5
  },mode)
  const field=async(k,v)=>page.waitForFunction(([key,value])=>
    JSON.parse(document.querySelector('#diagnostics').textContent).look[key]===value,[k,v])
  const tap=id=>page.locator('#'+id).tap()
  const snapshot=async name=>{
    await page.screenshot({path:dir+'/'+name+'.png'})
    result[name]=await read()
  }
  const local=async data=>page.evaluate(payload=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('afterlight-wardrobe',1)
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('looks',payload?'readwrite':'readonly')
      const store=tx.objectStore('looks')
      const op=payload?store.put(payload,'lead'):store.get('lead')
      tx.oncomplete=()=>{db.close();resolve(op.result)}
      tx.onabort=()=>reject(tx.error)
    }
  }),data)
  await page.goto(service.url+'?view=create&diagnostics=1&renderer=webgl')
  await has('creator')
  assert.deepEqual((await read()).look,baseLook)
  await tap('face-2');await field('face',2)
  const compare=page.locator('#creatorCompare')
  await compare.focus();await page.keyboard.down('Space')
  await field('face',baseLook.face)
  assert.equal(await page.locator('#compareLabel').isVisible(),true)
  await page.keyboard.up('Space');await field('face',2)
  await tap('preview-run')
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).action==='run')
  await tap('preview-run')
  await tap('category-hair')
  for(const id of [4,3,2,1,0,5]){
    await tap('hair-'+id);await field('hair',id)
    assert.equal((await read()).visibleCuts,1)
  }
  await tap('category-clothes')
  const future={version:2,face:1,unrecognized:'retained'}
  await local(future)
  await tap('creatorSave');await page.locator('#creatorWarning').waitFor()
  await snapshot('future')
  assert.deepEqual(await local(),future)
  await tap('useOnce');await has('street')
  assert.equal((await read()).look.face,2)
  assert.deepEqual(await local(),future)
  await local({version:1,face:1,eyes:44,iris:4,mouth:'1',height:1})
  await page.reload();await has('creator')
  assert.deepEqual((await read()).look,{...baseLook,face:1,iris:4,height:155})
  await snapshot('recovered')
  await page.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Blocked','SecurityError')}}))
  await page.reload();await has('creator')
  assert.deepEqual((await read()).look,baseLook)
  await tap('face-1');await field('face',1);await tap('creatorSave')
  await page.locator('#creatorWarning').waitFor()
  await tap('useOnce');await has('street')
  assert.equal((await read()).look.face,1)
  await snapshot('session')
  assert.deepEqual(errors,[])
  console.log(engine.name(),'compare, preview run, six haircuts, future data, partial recovery and denied storage verified')
}finally{
  await writeFile(dir+'/result.json',JSON.stringify({result,errors},null,2)+'\n')
  await browser.close()
  await service.close()
}
