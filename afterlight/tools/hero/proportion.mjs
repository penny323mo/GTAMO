import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {baseLook,builds} from '../../src/actors/appearance.ts'

const [label='shape',...filters]=process.argv.slice(2)
assert.match(label,/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label+'/angles'
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage({viewport:{width:500,height:742},deviceScaleFactor:1})
  const errors=[],receipt={}
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0]+'tools/hero/gallery.html?renderer=webgl')
  await page.waitForFunction(()=>window.swatch!==undefined,null,{timeout:25000})
  const looks={default:baseLook,lean:{...builds[0]},fit:{...builds[2]},broad:{...builds[3]},
    slim:{build:-100,shoulders:-100,muscle:0},max:{build:100,shoulders:100,muscle:100}}
  const poses=[
    ['front',0,'body','idle',0],['profile',90,'body','idle',0],['back',180,'body','idle',0],
    ['torso',-27,'torso','idle',0],['wrist',-52,'wrist','idle',0],['arms',90,'arms','idle',0],
    ['walk',-41,'body','walk',.31],['step',13,'body','run',.09],['race',103,'body','run',.12],
    ['sprint',154,'body','run',.22],['wristrun',60,'arms','run',.74]]
  for(const [name,look] of Object.entries(looks)){
    if(filters.length&&!filters.includes(name))continue
    await page.evaluate(l=>window.tryLook(l),{...baseLook,...look})
    for(const [id,angle,view,action,phase] of poses){
      const key=name+'-'+id
      receipt[key]=await page.evaluate(a=>window.snap(...a),[angle,view,0,action,phase])
      await page.screenshot({path:dir+'/'+key+'.png'})
    }
    console.log(name,poses.length)
  }
  assert.deepEqual(errors,[])
  await writeFile(dir+'/frames.json',JSON.stringify({errors,receipt},null,2)+'\n')
}finally{await browser.close();await server.close()}
