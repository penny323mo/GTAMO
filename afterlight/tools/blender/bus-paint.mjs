/** node tools/blender/bus-paint.mjs <fonts folder> <work folder> : renders bus.png and bus-glow.png */
import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(import.meta.url)('playwright'),[fonts,work]=process.argv.slice(2)
fs.copyFileSync(new URL('./bus-paint.html',import.meta.url),path.join(work,'paint.html'))
fs.copyFileSync(path.join(fonts,'lxgwwenkaitc-LXGWWenKaiTC-Bold.ttf'),path.join(work,'kai.ttf'));fs.copyFileSync(path.join(fonts,'philosopher-Philosopher-Bold.ttf'),path.join(work,'lat.ttf'))
const b=await chromium.launch(),p=await b.newPage({viewport:{width:2048,height:1024}})
for(const [q,out] of [['','bus.png'],['?glow=1','bus-glow.png']]){
  await p.goto(pathToFileURL(path.join(work,'paint.html'))+q);await p.waitForFunction(()=>document.title==='ready');await p.locator('canvas').screenshot({path:path.join(work,out)})
}
await b.close()
