import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
import {baseLook,builds,shapes} from '../../src/actors/appearance.ts'
import assert from 'node:assert/strict'

// Range, azimuth, focal point and elevation. No external portraits are used.
const views={face:[.917,-.07,[0,1.66,.068]],eyes:[.32,0,[0,1.637,.116]],
  nose:[.329,-.94,[0,1.611,.12]],mouth:[.236,.21,[0,1.58,.111]],
  ears:[.48,-1.39,[0,1.621,.029]],hair:[.955,-.39,[0,1.679,.043],.042],
  body:[2.92,-.05,[0,1.27,0],.07]}
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage({viewport:{width:250,height:210},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.goto(server.resolvedUrls.local[0]+'tools/hero/gallery.html?renderer=webgl')
  await page.waitForFunction(()=>window.swatch!==undefined,null,{timeout:18000})
  for(const [key,options] of Object.entries({...shapes,body:builds})){
    for(const [i,item] of options.entries()){
      const look=key==='body'?{...baseLook,...item}:{...baseLook,[key]:i}
      const data=await page.evaluate(args=>window.swatch(...args),[look,...views[key]])
      assert.ok(data.startsWith('data:image/webp;base64,'))
      const bytes=Buffer.from(data.split(',')[1],'base64')
      assert.ok(bytes.length>1000,key+' '+i)
      await writeFile('public/assets/pick-'+key+'-'+i+'.webp',bytes)
    }
    console.log(key,options.length)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
