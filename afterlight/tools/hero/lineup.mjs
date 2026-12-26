// Compare each actual deformable model at matching focal length, pose and lights.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {baseLook,originalLook} from '../../src/actors/appearance.ts'
const label=process.argv[2]||'models'
assert.match(label,/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chromium'})
try{
 const page=await browser.newPage({viewport:{width:472,height:566},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.goto(server.resolvedUrls.local[0]+'tools/hero/gallery.html?renderer=webgl')
 await page.waitForFunction(()=>window.snap!==undefined,null,{timeout:18000})
 const looks=[
  ['new',baseLook],['sharp',{...baseLook,face:1,eyes:1,nose:0,mouth:1,ears:1,hair:2,skin:3}],
  ['soft',{...baseLook,face:2,eyes:2,nose:1,mouth:2,ears:2,hair:1,skin:1}],
  ['sport',{...baseLook,face:0,eyes:1,nose:2,mouth:1,hair:4,skin:3}],
  ['old',originalLook]
 ]
 for(const [name,look] of looks){
  if(process.env.CAST&&!process.env.CAST.split(',').includes(name))continue
  await page.evaluate(value=>window.tryLook(value),look)
  for(const angle of (process.env.VIEWS||'0,34,85').split(',').map(Number)){
    await page.evaluate(angle=>window.snap(angle,'head',0),angle)
    await page.screenshot({path:dir+'/'+name+'-'+angle+'.png'})
  }
 }
 assert.deepEqual(errors,[])
 await writeFile(dir+'/looks.json',JSON.stringify(looks,null,2)+'\n')
 console.log(label,'complete')
}finally{await browser.close();await server.close()}
