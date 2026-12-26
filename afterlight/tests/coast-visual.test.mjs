/** COAST_CAPTURE=webgl | webgpu | webkit | before. Locally bundled standalone survey. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {coastIds} from '../src/roma/coast-district.ts'
import {CityIndex} from '../src/world/index.ts'

const cameras={
 'axis':[[-185.66,1.64,265.81],[-185.1,8.84,348.9],14,0,32],
 'bridge':[[-183.9,1.74,291.34],[-185.1,11.95,348.9],11,0,44],
 'shoulder':[[-155.72,6.4,312.82],[-185.1,13.97,348.9],13,0,47],
 'threshold':[[-185.31,1.67,328.15],[-185.16,2.98,340],14,0,54],
 'figure':[[-178.65,26.5,328.5],[-185.15,23.8,348.93],14,0,49],
 'bay':[[-116,5.3,302],[-185,11,348.86],11,0,31],
 'tide':[[-178.4,1.76,267.5],[-185.1,9,349.1],19.51,.33,37],
 'far':[[-185.10,10,-651.10],[-185.10,14,348.90],12,0,55],
 'water':[[-167.88,94,238.76],[-181.11,3,318.72],13,0,61],
 'playground':[[-76.18,1.72,279.48],[-86.04,3.19,268.46],14,0,65],
 'ropes':[[-46.7,1.65,282.4],[-49.74,3.14,267.96],13,0,59],
 'promenade':[[-108.31,1.83,284.17],[-69.67,1.35,283.46],13,0,56],
 'kiosk':[[-4.31,1.77,265.1],[-3.89,3.88,251.2],11,0,55],
 'arena':[[29.71,2.07,267.34],[44.36,1.03,270.69],14,0,54],
 'tram':[[109.42,1.67,248.07],[118.56,1.58,252.92],14,0,52],
 'courts':[[119.84,11.02,258.64],[160.64,1.76,274.85],13,0,48],
 'pier':[[157.04,2.48,294.61],[171.94,1.76,298.49],12,0,60],
 'seating':[[161.04,1.62,291.74],[149.11,1.96,286.43],14,0,61],
 'east':[[223.82,2.29,286.17],[194.46,2.45,274.25],15,0,56],
 'park':[[40.15,102.87,115.14],[55,1.46,280],12,0,53],
 'star':[[215.2,1.71,321.45],[222.68,1.79,341.05],14,0,59],
 'sunset':[[217.56,1.66,345.63],[222.8,2.4,357.15],17.97,0,57],
 'rain':[[216.65,1.69,316.17],[223.85,1.94,326.15],21.34,.83,59],
}
const fixture=`
import * as T from 'three'
import {WebGPURenderer} from 'three/webgpu'
import {createCoastDistrict} from '../src/roma/coast-district.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'
import {Faces} from '../src/render/geometry.ts'
import {Sky,nightFactor} from '../src/render/sky.ts'
window.start=async ({gpu,before,width,height,buildings,roads,land,parks})=>{
  document.body.style.cssText='margin:0;overflow:hidden'
  const renderer=gpu?new WebGPURenderer({antialias:true}):new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  if(gpu)await renderer.init()
  document.body.replaceChildren(renderer.domElement)
  renderer.setSize(width,height);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.info.autoReset=false
  const scene=new T.Scene(),sky=new Sky(scene),camera=new T.PerspectiveCamera(59,width/height,.055,2000)
  const target=new T.Vector3(),floors=[]
  function ground(features,y,c,roughness){
    const g=new Faces()
    for(const f of features)g.polygon(f.points,y,1)
    const m=g.addTo(scene,new T.MeshStandardMaterial({color:c,roughness,metalness:roughness<.50?.32:0,side:T.DoubleSide}))
    floors.push(m)
  }
  ground(land,-.024,0xafa99b,.93)
  ground(parks,-.019,0x608366,.95)
  ground([{points:[[-4500,-4500],[4500,-4500],[4500,4500],[-4500,4500]]}],-1.7,0x195e70,.29)
  const polys=[]
  for(const r of roads){
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[a,b]=r.points[i],l=Math.hypot(a-x,b-z)
      if(l<.001)continue
      const u=(b-z)*r.width/(2*l),v=(x-a)*r.width/(2*l)
      polys.push({points:[[x+u,z+v],[a+u,b+v],[a-u,b-v],[x-u,z-v]]})
    }
  }
  ground(polys,-.008,0x4b4c4f,.81)
  const stamp=performance.now()
  const make=()=>before?createFootprintBlock(buildings,roads,{x:-185,z:266}):createCoastDistrict(buildings)
  let district=make()
  scene.add(district)
  const buildMs=performance.now()-stamp
  const configure=(coord)=>{
    const [p,d,hour,wet,fov]=coord
    camera.position.set(...p);target.set(...d);camera.lookAt(target);camera.fov=fov;camera.updateProjectionMatrix()
    district.update(camera.position,nightFactor(hour),wet);sky.update(camera.position,target,hour,wet,1/60)
    renderer.info.reset();renderer.render(scene,camera)
  }
  const settle=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  window.paint=async coord=>{
    configure(coord);await settle()
    const [camera,lookAt,hour,wet,fov]=coord
    let draws=0,triangles=0
    district.traverseVisible(m=>{if(m.isMesh){
      draws++;triangles+=(m.count??1)*(m.geometry.index?.count??m.geometry.attributes.position.count)/3
    }})
    const gl=gpu?null:renderer.getContext().getError()
    const info=renderer.info.render
    return {camera,lookAt,hour,wet,fov,draws,triangles,gl,frameCalls:info.drawCalls??info.calls,frameTriangles:info.triangles}
  }
  window.cycles=async views=>{
    const memory=[]
    for(let i=0;i<4;i++){
      district.dispose();scene.remove(district)
      renderer.render(scene,camera);await settle()
      memory.push({...renderer.info.memory})
      if(i===3)break
      district=make();scene.add(district);for(const v of views)configure(v)
    }
    for(const o of floors){o.geometry.dispose();o.material.dispose();scene.remove(o)}
    sky.dispose();scene.environment=null
    renderer.render(scene,camera);await renderer.dispose()
    return {memory,released:{...renderer.info.memory}}
  }
  return {backend:gpu?(renderer.backend.isWebGPUBackend?'webgpu':'fallback'):'webgl',buildMs}
}
`
const sha=b=>createHash('sha256').update(b).digest('hex')
const label=process.env.COAST_CAPTURE
if(label)test('same-origin local coast inspection with matched before and after cameras',{timeout:120000},async()=>{
  const {chromium,webkit}=await import('playwright')
  const {build}=await import('vite')
  assert.match(label,/^[a-z0-9-]+$/)
  const folder=resolve('evidence','coast-'+label)
  await mkdir(folder,{recursive:true})
  const gpu=label==='webgpu',before=label==='before'
  const id=resolve('tests/coast-local.fixture.js')
  const bundle=await build({configFile:false,publicDir:false,logLevel:'error',resolve:{dedupe:['three']},
    plugins:[{name:'coast-review',resolveId(k){if(k===id)return id},load(k){if(k===id)return fixture}}],
    build:{write:false,minify:false,lib:{entry:id,name:'CoastKit',formats:['iife']}}})
  const script=(Array.isArray(bundle)?bundle[0]:bundle).output.find(c=>c.type==='chunk').code
  const data=await readFile('public/macao.json.gz'),d=new CityIndex(JSON.parse(gunzipSync(data))).select(40,315,422,145)
  const engine=label==='webkit'?webkit:chromium
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:engine.executablePath()}:{})})
  try{
    const width=1100,height=740,page=await browser.newPage({viewport:{width,height}})
    const errors=[],warnings=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));if(m.type()==='warning')warnings.push(m.text().slice(0,250))})
    await page.route('https://marginal.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>'}))
    await page.goto('https://marginal.invalid/')
    await page.addScriptTag({content:script})
    const inputs={width,height,gpu,before,buildings:d.buildings.filter(v=>coastIds.includes(v.id)),roads:d.roads,parks:d.parks,land:d.land}
    const info=await page.evaluate(data=>window.start(data),inputs)
    assert.equal(info.backend,gpu?'webgpu':'webgl')
    const frames=[]
    for(const name of Object.keys(cameras)){
      const m=await page.evaluate(v=>window.paint(v),cameras[name])
      const photo=await page.screenshot({path:resolve(folder,name+'.png')})
      frames.push({name,...m,sha256:sha(photo)})
      console.log(name,m.draws,m.triangles,m.gl)
      if(!before)assert.ok(m.draws<=32&&m.triangles<=155000&&m.triangles>500)
      if(!gpu)assert.equal(m.gl,0)
    }
    const release=await page.evaluate(v=>window.cycles(v),[cameras.bridge,cameras.playground,cameras.pier,cameras.star])
    const receipt={info,frames,release,errors,warnings:[...new Set(warnings)],engine:engine.name(),version:browser.version(),
      review:new Date().toISOString(),bundle:sha(script),data:sha(data),before,context:'Independent fixture. Nine surveyed buildings, OSM land, parks, simplified roads, sea plane, 2 km camera with active scene fog. No other city skyline.'}
    await writeFile(resolve(folder,'record.json'),JSON.stringify(receipt,null,2)+'\n')
    console.log(JSON.stringify({errors,warnings:receipt.warnings,release,info}))
    assert.deepEqual(errors,[])
    assert.equal(release.released.geometries,0);assert.equal(release.released.textures,0)
    if(!before)for(const k of ['geometries','textures'])assert.equal(release.memory.at(-1)[k],release.memory[1][k])
  }finally{await browser.close()}
})
