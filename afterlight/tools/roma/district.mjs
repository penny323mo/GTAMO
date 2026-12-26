// Real worker, camera, cross-street stream transitions and renderer. No scene hooks in the release.
import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const label=process.argv[2],engine=process.env.ENGINE==='webkit'?webkit:chromium
assert.match(label,/^[a-z0-9-]+$/)
const backend=process.env.RENDERER==='auto'?'auto':'webgl',hour=Number(process.env.HOUR||15.9),rain=Number(process.env.RAIN||0)
const dir='evidence/roma/'+label+'/'+engine.name()+'-district-'+backend
const shots=[
 ['look-roma',[19.84,2.03,-10.56],[49,1,-10.56]],
 ['third-door',[36,1.64,-9.79],[17,2,-11.3]],
 ['guard',[59,1.66,-7.75],[50,2.02,6.58]],
 ['east',[122,1.65,-8.96],[146,2.1,6.45]],
 ['east-right',[131,1.65,7.24],[134,2,47]],
 ['east-museum',[136,1.67,61],[157,4,32]],
 ['east-avenue',[136,1.67,86],[141,2,152]],
 ['east-south',[133,1.67,150],[141,2.2,237]],
 ['east-north',[140,1.65,-29],[134,2.21,-129]],
 ['west',[9,1.68,-8],[-12,2,5]],
 ['west-south',[-4.9,1.61,26],[-4.9,2.7,128]],
 ['west-cross',[-13,1.65,-4],[-151,2,0]],
 ['park-approach',[-101,1.64,-4],[-188,2,1]],
 ['square',[-157,1.66,-12],[-188,3,21]],
 ['plaza',[-160,1.71,64],[-192,2.91,99]],
 ['lake',[-192,1.75,89],[-183,1.79,127]],
 ['fountain',[-163,1.68,197],[-191,3.41,181]],
 ['cultural',[137,1.64,102],[227,10,120]],
 ['sea',[-187,1.65,256],[-186,4,322]],
 ['coast',[-131,1.61,260],[-184,4,311]],
 ['hotels',[-203,1.72,242],[-514,47,189]],
 ['skyline',[118,24,85],[-315,40,0]],
 ['aerial',[69,200,185],[-69,21,-135]],
 ['return',[19.84,2.03,-10.56],[49,1,-10.56]],
]
const select=process.env.POINTS?.split(',')
const samples=Number(process.env.SAMPLES||1)
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const results=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width:1060,height:636},deviceScaleFactor:1})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await page.goto(server.resolvedUrls.local[0]+'tools/roma/lenses.html?renderer='+backend)
 await page.waitForFunction(()=>window.districtWitness!==undefined,null,{timeout:60000})
 for(const [id,eye,to] of shots){
  if(select&&!select.includes(id))continue
  const shot=await page.evaluate(p=>window.districtWitness(...p),[id,eye,to,hour,rain,samples])
  results.push(shot)
  const png=await page.screenshot({path:dir+'/'+id+'.png'})
  assert.ok(shot.triangles>0&&png.length>40000)
  if(backend==='webgl')assert.equal(shot.backend,'WebGL2')
  console.log(id,shot.backend,shot.draws,shot.triangles,shot.ms.toFixed(1),shot.retained?'same':'changed',shot.median.toFixed(1))
 }
 assert.equal(results.length,select?select.length:shots.length)
 assert.deepEqual(errors,[])
}finally{
 await writeFile(dir+'/report.json',JSON.stringify({results,errors,releaseCredit:0,physicalDevice:false},null,2)+'\n')
 await browser.close();await server.close()
}
