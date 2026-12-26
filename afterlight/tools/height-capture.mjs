import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out='evidence/height/current-webgl2'
mkdirSync(out,{recursive:true})
const app=await createServer({cacheDir:'node_modules/.vite-height',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},logLevel:'error'})
let b
try{
 await app.listen()
 b=await chromium.launch({channel:'chromium',headless:true})
 const page=await b.newPage({viewport:{width:1400,height:850}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 await page.goto(app.resolvedUrls.local[0]+'tools/height-view.html')
 await page.waitForFunction(()=>typeof window.step==='function')
 const rendered=[]
 for(const n of await page.evaluate(()=>window.rates)){
  rendered.push(await page.evaluate(n=>window.step(n),n))
  await page.screenshot({path:out+'/height-'+n+'.png'})
 }
 const report=await page.evaluate(()=>window.report())
 report.rendered=rendered;report.errors=errors
 writeFileSync(out+'/evidence.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify(report,null,2))
 assert.equal(errors.length,0)
 for(const s of report.metrics){
  assert.ok(s.vertices>70000 && s.contacts>100)
  assert.ok(s.maxSlide<.006 && s.maxGap<.003 && s.lowest>-.009 && s.redraw<1e-6)
 }
}finally{await b?.close();await app.close()}
