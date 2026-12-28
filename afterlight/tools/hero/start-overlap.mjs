// Withhold the real model and SW script on loopback. Test dependencies only.
// No routing, modified page code, artificial frame clock or timing claim.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit'}=process.env
assert.ok(dist&&out&&['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(manifest)
const model='assets/long.glb',city='macao.json.gz',road='ribbon.wasm'
const independent=[city,road,...Object.keys(files).filter(n=>n.endsWith('.ktx2'))]
assert.equal(independent.length,11)
for(const file of [model,...independent])assert.equal(sha(await readFile(join(dist,file))),files[file])
const gate=Promise.withResolvers(),sw=Promise.withResolvers(),requested=Promise.withResolvers()
const report={build,engine:ENGINE,physicalDevice:false,started:new Date().toISOString(),manifest:sha(manifest),
  script:sha(await readFile(new URL(import.meta.url))),errors:[],complete:false}
await mkdir(out)
const local=await host(dist,'/GTAMO-play/play/',name=>{
  if(name==='sw.js')return sw.promise
  if(name===model){requested.resolve();return gate.promise}
})
let browser
try{
  browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
  report.browser=browser.version()
  const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:951,height:669}})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,150)))
  const response=await page.goto(local.url,{waitUntil:'domcontentloaded'})
  assert.equal(sha(await response.body()),files['index.html'])
  await page.locator('#titleMenu').waitFor({state:'visible'})
  report.before=local.requests.filter(name=>name===model||independent.includes(name))
  assert.deepEqual(report.before,[])
  assert.equal(await enterGame(page),'#newGame')
  await Promise.race([requested.promise,new Promise((_,fail)=>setTimeout(()=>fail(Error('No model request')),15000).unref())])
  // With the model pending, all six other independent stages can resolve.
  const full=await page.waitForFunction(()=>Number(document.querySelector('#launchTrack').getAttribute('aria-valuenow'))>=60,
    null,{timeout:5000}).then(()=>true,e=>{if(e.name==='TimeoutError')return false;throw e})
  report.held=await page.evaluate(()=>({
    progress:document.querySelector('#launchPercent').textContent,
    inert:document.querySelector('#play').inert,ready:document.body.dataset.ready==='yes',
    loading:!document.querySelector('#loading').hidden,retry:!document.querySelector('#retry').hidden
  }))
  report.missing=independent.filter(n=>!local.requests.includes(n))
  console.log(report.build,report.held,report.missing)
  gate.resolve();sw.resolve()
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
  assert.equal(await page.locator('#launchPercent').textContent(),'100%')
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.missing,[])
  assert.equal(full,true)
  assert.deepEqual(report.held,{progress:'60%',inert:true,ready:false,loading:true,retry:false})
  report.complete=true
}finally{
  gate.resolve();sw.resolve()
  await browser?.close()
  await local.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
