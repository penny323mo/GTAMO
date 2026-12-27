// Real worker, camera, cross-street stream transitions and renderer. No scene hooks in the release.
import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'
import {landmarkEyes} from './landmark-eyes.mjs'
import {hotelEyes} from './hotel-eyes.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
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
 ['park-gates',[-185.45,1.64,146.78],[-185.61,1.68,76]],
 ['park-axis',[-185.96,1.64,-20.1],[-185.89,1.8,22]],
 ['park-pond',[-185.65,1.91,106],[-179.2,.084,115]],
 ['park-north',[-185.71,1.66,83],[-185.45,2,128]],
 ['jets',[-186.37,1.64,163.1],[-186.27,3.4,227]],
 ['square',[-157,1.66,-12],[-188,3,21]],
 ['plaza',[-160,1.71,64],[-192,2.91,99]],
 ['lake',[-192,1.75,89],[-183,1.79,127]],
 ['fountain',[-163,1.68,197],[-191,3.41,181]],
 ['cultural',[137,1.64,102],[227,10,120]],
 ['sea',[-187,1.65,256],[-186,4,322]],
 ['coast',[-131,1.61,260],[-184,4,311]],
 ['hotels',[-203,1.72,242],[-514,47,189]],
 ['skyline',[118,24,85],[-315,40,0]],
 ['lotus-start',[-185.546,1.69,267.98],[-185.18,8.05,348.89]],
 ['lotus-middle',[-185.79,1.69,299.53],[-185.11,15.21,348.89]],
 ['lotus-close',[-185.59,2.06,322.73],[-185.1,20.2,348.89]],
 ['lotus-side',[-150.67,5.28,310.1],[-185.3,14.62,348]],
 ['causeway',[-186.44,1.78,307.43],[-185.81,4,229]],
 ['bank',[-158.2,1.65,262.41],[-182,-1,269]],
 ['quay',[-160.4,1.65,252.74],[-163,.24,332]],
 ['play',[-97,1.7,253],[-76,3.1,274]],
 ['play-sea',[-36,1.7,291],[-4,2.1,271]],
 ['east-park',[119,1.63,241],[139,4.12,273]],
 ['mast',[192,2.15,144],[233,9,161]],
 ['ccm-round',[244,3.07,263],[255,12,156]],
 ['ccm-foyer',[189.67,1.66,177],[231,8.6,162]],
 ['ccm-angle',[166,1.77,72],[251,12.6,146]],
 ['ccm-sky',[206,25,73],[254,15,148]],
 ['covered',[151.4,1.7,153.09],[181,3.6,153.1]],
 ['entrance-arc',[-452,1.75,-61],[-438,4,-76]],
 ['entrance-star',[-466,2.29,-228],[-437,8.9,-202]],
 ['entrance-wynn',[-579,1.78,-224],[-566,5.5,-210]],
 ['entrance-mgm',[-601,1.78,45],[-582,5.90,66]],
 ['wynn',[-771,1.82,-263],[-650,43,-129]],
 ['mgm',[-616,2,36],[-570,14,85]],
 ['arc',[-464,1.87,-12],[-436,24,-81]],
 ['star',[-460,1.88,-125],[-417,45,-219]],
 ['hotels-west',[-958,111,-415],[-578,71,-46]],
 ['waterfront',[-664,15,331],[-451,54,42]],
 ['aerial',[69,200,185],[-69,21,-135]],
 ['art-passage',[-479.1,1.71,-290.2],[-472,4.39,-228]],
 ['art-return',[-477,1.66,-253.42],[-479.6,3.03,-299]],
 ['art-gate',[-488.87,1.74,-271.04],[-466,1.9,-271]],
 ['art-sintra',[-481.94,1.67,-248.35],[-446,5.14,-179]],
 ['west-avenue',[-525.99,1.68,-271.05],[-460,2.73,-271]],
 ['art-west',[-716.07,1.68,-269.57],[-665.24,17,-144.92]],
 ['art-lake',[-688.73,1.75,-231.39],[-692.9,9.84,-150]],
 ['mgm-wave',[-458.7,1.51,383.6],[-560.98,18.12,219.8]],
 ['seawall-west',[-623.48,1.64,392.14],[-530.32,1.62,354.96]],
 ['ccm-court',[196.2,1.66,72.51],[244.97,10.9,153.2]],
 ['ccm-cross',[252.35,1.7,76.37],[182,5,110]],
 ['ccm-long',[152.88,1.72,26.19],[154.62,1.28,89]],
 ['ccm-trees',[159.69,1.67,88.29],[216,1.7,106]],
 ['art-museum',[131.93,1.66,70.56],[182.2,8.28,110]],
 ['golden-dragon',[161.64,1.66,26.04],[118,5,105]],
 ['ccm-west-path',[150.65,1.63,16.87],[157.37,1.05,42.74]],
 ['ccm-east-path',[161.5,1.71,15.87],[153.68,1.36,46.37]],
 ['ccm-bay',[160.32,1.67,29.79],[154.1,1.124,36]],
 ['ccm-sw',[163.54,1.62,72.56],[151.69,1.61,33.46]],
 ['garden-join',[-185.14,1.64,139.15],[-189,.122,137.9]],
 ['governor-road',[-1048.5,31.157,580],[-1061.1,34.39,648]],
 ['friendship-road',[1148.681,32.841,129.5],[1110.012,35.901,227]],
 ['sai-van-portal',[-2290.047,29.405,568],[-2281.097,55,728]],
 ['sai-van-approach',[-2148,41.4,564],[-2285,39.7,716]],
 ['macao-truss',[1866.964,35.093,1135],[1776.417,37.212,1355]],
 ['macao-south',[1766,17.5,2191],[1495,26,2010]],
 ['friendship-view',[530,6,1225],[665,28,1336]],
 ['lotus-west',[-186,1.74,289],[-1408,21,782]],
 ['coast-east',[195,1.74,303],[922,21,1058]],
 ...hotelEyes,
 ...(process.env.POINTS?landmarkEyes:[]),
 ['garden-exit',[-185.71,1.64,91.1],[-190,.2,93.4]],
 ['return',[19.84,2.03,-10.56],[49,1,-10.56]],
]
if(process.env.CHOICES==='1'){
 const candidates=JSON.parse(await readFile('evidence/roma/walks/choices.json','utf8'))
 shots.length=0
 for(const [i,c] of candidates.entries())shots.push([c.key+'-'+i,c.camera,c.look])
}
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
