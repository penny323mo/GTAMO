// Real worker, camera, cross-street stream transitions and renderer. No scene hooks in the release.
import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'
import {landmarkEyes} from './landmark-eyes.mjs'
import {hotelEyes} from './hotel-eyes.mjs'
import {studyEyes,lens35} from './study-eyes.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const label=process.argv[2],engine=process.env.ENGINE==='webkit'?webkit:chromium
assert.match(label,/^[a-z0-9-]+$/)
const backend=process.env.RENDERER==='auto'?'auto':'webgl',hour=Number(process.env.HOUR||15.9),rain=Number(process.env.RAIN||0)
const dir='evidence/roma/'+label+'/'+engine.name()+'-district-'+backend
const shots=[
 ['drive-roma',[14,1.57,-1.457],[102,2.29,-1.457]],
 ['cross-school',[-4,1.65,-7.85],[22,3.3,6.36]],
 ['gate-west',[42,1.66,-9.95],[7.7,2.9,-9.15]],
 ['exit-hk',[66,1.62,-9.75],[53,1.83,-7.5]],
 ['corner-west',[15.2,1.64,-9.25],[-30,4.8,-2.6]],
 ['cross-avenue',[120,1.64,-9.23],[149,2.56,1.2]],
 ['avenue-north',[159.26,1.66,35],[139,3.3,-100]],
 ['avenue-lane',[137.34,1.61,52.1],[140,2.4,-42]],
 ['museum-side',[135.54,1.65,9.9],[172,3.8,50]],
 ['school-turn',[155.85,1.64,21.38],[129.65,4.8,15.74]],
 ['ccm-west',[197.785,1.67,75.66],[244,6.5,153]],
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
 ['ama-p2',[-814,1.69,-185.64],[-827.91,1.6,-194.66]],
 ['ama-p4',[-952.95,1.86,-298.38],[-967,1.7,-302]],
 ['ama-west',[-950.02,1.66,-143.13],[-929.56,1.77,-143.95]],
 ['ama-east',[-890.48,1.7,-143.12],[-908.28,1.74,-139.49]],
 ['ama-steps',[-805.4,1.61,-200.26],[-785.06,1.7,-201.94]],
 ['ama-bank',[-920.4,25,-59.87],[-925,4.5,-154.79]],
 ['ama-wynn-axis',[-823.66,1.73,-197.53],[-726.22,29.23,-157.35]],
 ['ama-pier',[-921.2,8.03,-161.54],[-949.9,3,-20.44]],
 ['ama-north',[-986,19,223],[-855.8,32.82,-301]],
 ['ama-bridge',[-937,3.41,-39.26],[-897.2,14,-275.1]],
 ['ama-fork',[-922.21,1.67,-119],[-887,10.3,-301.8]],
 ['ama-hotel',[-899.2,1.79,-181.43],[-1009.6,23.3,-159.63]],
 ['ama-side',[-953.1,1.72,-242.7],[-1009.6,23.9,-134.36]],
 ['ama-lake',[-1059.57,1.68,-39.36],[-1027.6,26.88,-165.45]],
 ['ama-lisboa',[-898.45,1.88,-310.83],[-798.7,27,-368.6]],
 ['ama-turn',[-846.85,1.85,-228.37],[-892.6,7.99,-270.6]],
 ['ama-wynn',[-847.36,1.67,-231.86],[-711.03,28.91,-145.7]],
 ['ama-back',[-837.18,1.7,-313.85],[-915.7,9.7,-117.92]],
 ['ama-garden',[-883.81,1.61,-340.93],[-888.8,11.28,-230.63]],
 ['ama-night',[-963.01,1.67,-328.67],[-892.7,3.1,-321.9]],
 ['ama-birds',[-888.31,239,-122.36],[-884,0,-284.04]],
 ['ama-orient',[-861.95,240,-384.54],[-921,0,-184]],
 ['ama-lookdown',[-899.6,291,-257.72],[-899.6,0,-258.2]],
 ['park-east',[-153.38,1.66,36.39],[-164.37,1.46,36.4]],
 ['park-return',[-158.4,1.62,36.41],[-160.91,1.83,24.56]],
 ['park-brick',[-162.21,1.66,36.42],[-174.3,1.29,36.25]],
 ['park-lawn',[-167.34,1.63,36.39],[-172.63,2.14,29.17]],
 ['park-kiosk',[-173.53,1.63,36.41],[-183.24,2.23,36.39]],
 ['park-blue',[-172.99,1.66,23.73],[-182.23,3,33.04]],
 ['park-court',[-185.83,1.71,43.26],[-185.86,2.83,25.29]],
 ['park-back',[-187.3,1.68,36.79],[-150.26,4.18,36.3]],
 ['park-looking-west',[-147.14,1.59,33.16],[-177.89,3.23,33.79]],
 ['al-garden',[-144.21,1.66,36.36],[-165.74,2,36.71]],
 ['al-475',[-140.63,1.61,6.74],[-138.37,2.79,15.74]],
 ['al-shops',[-141.6,1.72,9.36],[-140.37,3.77,33.56]],
 ['al-khl',[-143.41,1.69,-11.09],[-139.61,3.79,-21.76]],
 ['al-picture',[-136.33,1.79,-13.95],[-142.14,2.46,-.17]],
 ['al-pier',[-137.34,1.64,15.76],[-137.68,2.91,40.57]],
 ['al-entrance',[-141.52,1.64,-4.35],[-111.74,3.22,-.92]],
 ['al-driver',[-147.41,1.67,-26.41],[-146.98,2.27,3.14]],
 ['al-park-portal',[-157.88,1.7,36.38],[-181.69,2.1,36.02]],
 ['west-alameda',[-143.01,1.66,-11.34],[-150.1,2.46,10]],
 ['west-alameda-n',[-143.87,1.65,-6.19],[-141,4.1,-23]],
 ['west-mouth',[-144.16,1.64,-5.4],[-119,3.6,3.66]],
 ['west-inbound',[-138,1.62,.2],[-112,3.4,0]],
 ['west-columns',[-143.22,1.64,6.74],[-141.07,3.66,34.34]],
 ['west-park',[-144.21,1.6,8.22],[-169,2.64,8.24]],
 ['west-square',[-159.02,1.67,8.06],[-190.26,3.38,8.73]],
 ['west-island',[-2.72,1.67,-13.42],[-24.9,3.35,-9.65]],
 ['west-intersection',[-4.77,1.79,-8.39],[-43.43,7.67,-7.19]],
 ['west-sign',[-135.76,1.63,-14.1],[-142.33,2.47,5.81]],
 ['west-bay',[-147.76,1.55,46.93],[-142.7,3.97,9.16]],
 ['west-cross-zebra',[-5.16,1.64,-13.32],[-43.5,3.88,-8.16]],
 ['west-sky',[-1.93,1.62,-6.2],[-34.3,10.87,-4.45]],
 ['west-southern',[-14.3,1.66,5.18],[-67.6,3.35,2.93]],
 ['west-shops',[-30.6,1.64,-14.47],[-65.4,3.55,-13.09]],
 ['west-court',[-61.5,1.58,-13.94],[-94,2.4,-6.72]],
 ['west-lobby',[-74.26,1.65,-9.76],[-82.45,2.6,7.51]],
 ['west-bikes',[-104.2,1.64,-14.3],[-129.59,2.37,-12.73]],
 ['west-return',[-124.5,1.56,-1.45],[-70.32,2.9,-1.93]],
 ['west-drive',[-140.6,1.53,-1.46],[-72.9,3.82,-2.94]],
 ['west-signal',[-136.54,1.62,-7.56],[-142.47,2.76,4.23]],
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
const study=process.env.STUDY==='1'
if(study){
 if(process.env.CHOICES==='1')throw Error('Study cameras cannot override walk candidates')
 shots.length=0
 shots.push(...studyEyes,...landmarkEyes.filter(([id])=>id.startsWith('carvalho-nape')))
}
const select=process.env.POINTS?.split(',')
const samples=Number(process.env.SAMPLES||1)
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const results=[],errors=[]
try{
 const viewport=study?{width:960,height:720}:{width:1060,height:636}
 const page=await browser.newPage({viewport,deviceScaleFactor:1})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await page.goto(server.resolvedUrls.local[0]+'tools/roma/lenses.html?renderer='+backend)
 await page.waitForFunction(()=>window.districtWitness!==undefined,null,{timeout:60000})
 for(const [id,eye,to,mm=24] of shots){
  if(select&&!select.includes(id))continue
  const fov=study?lens35(mm):57
  const shot=await page.evaluate(p=>window.districtWitness(...p),[id,eye,to,hour,rain,samples,fov])
  if(study){
   assert.equal(shot.fov,fov)
   assert.equal(shot.aspect,4/3)
   Object.assign(shot,{equivalentMM:mm,viewport})
  }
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
