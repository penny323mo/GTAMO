import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const label=process.argv[2]||'candidate'
assert.match(label,/^[a-z0-9-]+$/)
const dir='evidence/hero/'+label
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
try{
 const page=await browser.newPage({viewport:{width:668,height:914},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.warn(m.text().slice(0,220))})
 await page.goto(server.resolvedUrls.local[0]+'tools/hero/gallery.html?renderer='+(process.env.RENDERER||'webgl')+(process.env.OLD?'&old=1':'')+(process.env.BIND?'&bind=1':''))
 await page.waitForFunction(()=>window.snap!==undefined,null,{timeout:18000})
 let stats={}
 const shots=[['front',0,'body'],['face',16,'face'],['rear',180,'body'],['side',90,'body'],['torso',-26,'torso'],['closed',0,'face',1],['feet',35,'foot'],['back-hair',146,'face'],['run',62,'body',0,'run',.08],['run-back',182,'body',0,'run',.18],['walk',-38,'body',0,'walk',.31],['run-rise',-18,'body',0,'run',.34],['run-knee',-8,'body',0,'run',.157],['jump',41,'body',0,'jump',.49],['vault',-54,'body',0,'vault',.5]]
 for(const [name,deg,view,blink,action,phase] of shots){
   if(process.env.QUICK&& !process.env.QUICK.split(',').includes(name))continue
   stats[name]=await page.evaluate(args=>window.snap(...args),[deg,view,blink||0,action||"idle",phase||.11])
   await page.screenshot({path:dir+'/'+name+'.png'})
 }
 assert.deepEqual(errors,[])
 console.log(label,stats.front??Object.values(stats)[0],Object.keys(stats).length)
 await writeFile(dir+'/stats.json',JSON.stringify(stats,null,2)+'\n')
}finally{await browser.close();await server.close()}
