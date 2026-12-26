/** STRAITS_CAPTURE=webgl | webgpu | webkit | before. Local review only.
 * For a matched control, STRAITS_BASE_LEVELS must name the original
 * [node,grade] pairs computed by the old application before integration. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {CityIndex} from '../src/world/index.ts'
import {taipaBackdrop} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'

const cameras={
  'western-shore':[[-186,1.74,289],[-1408,21,782],13,0,36],
  'eastern-shore':[[195,1.74,303],[922,21,1058],13.3,0,47],
  'three-km':[[-1291,45,625],[1745,31,1378],13.2,0,17],
  'western-tele':[[-183,2.3,291],[-2287,39,733],14.1,0,11],
  'eastern-tele':[[196,2.3,306],[1626,29,1640],12.4,0,14],
  'estuary-night':[[164,4.5,298],[1050,14,1170],20.52,.42,29],
  'governor':[[-854,24,812],[-1070,17,685],14,0,46],
  'marker':[[-984.6,5.43,641.2],[-991.87,3.1,652.59],14.45,0,45],
  'stone':[[-1027,1,687],[-1075,12,671],11.2,0,51],
  'governor-road':[[-1048.5,31.157,580],[-1061.1,34.39,648],13,0,57],
  'friendship':[[816,46,155],[1057,22,350],10.6,0,44],
  'friendship-inner':[[530,6,1225],[665,28,1336],16.2,0,41],
  'friendship-road':[[1148.681,32.841,129.5],[1110.012,35.901,227],15.3,0,54],
  'sai-van':[[-2148,41.4,564],[-2285,39.7,716],14.5,0,47],
  'm-at-dusk':[[-2171,7.86,458.1],[-2284.35,32,712.76],18.82,.13,37],
  'portal':[[-2290.047,29.405,568],[-2281.097,55,728],12.3,0,58],
  'lower':[[-2296.881,22.267,568],[-2294.68,25.6,608],15,0,55],
  'macao':[[1470,65,1030],[1748,28,1387],13,0,43],
  'macao-south':[[1766,17.5,2191],[1495,26,2010],15.2,0,39],
  'truss-road':[[1866.964,35.093,1135],[1776.417,37.212,1355],13.2,0,58],
  'truss-rain':[[1866.964,35.093,1135],[1776.417,37.212,1355],19.31,.57,58],
}
// Hide just the specified bridge, keeping the asphalt, sky, water, neighbour
// bridges and graphics driver identical. At least 150 pixels must retain
// visible structure in each distant view after normal atmospheric attenuation.
const witness={
  'western-shore':'carvalho','eastern-shore':'amizade','three-km':'macau','western-tele':'saiVan','eastern-tele':'macau',
  governor:'carvalho',friendship:'amizade','sai-van':'saiVan',macao:'macau','truss-rain':'macau','m-at-dusk':'saiVan',
}
const fixture=`
import * as T from 'three'
import {WebGPURenderer} from 'three/webgpu'
import {createStraits} from '../src/roma/straits-bridges.ts'
import {createBank} from '../src/render/south-bank.ts'
import {Faces} from '../src/render/geometry.ts'
import {estuary} from '../src/render/estuary.ts'
import {loadSurfaces,asphaltMaterial} from '../src/render/materials.ts'
import {Sky,nightFactor} from '../src/render/sky.ts'
import {makeKernel,ribbonData} from '../src/world/street.ts'
window.start=async ({gpu,before,width,height,roads,levels,taipa,wasm,wide,near})=>{
  document.body.style.cssText='margin:0;overflow:hidden'
  const renderer=gpu?new WebGPURenderer({antialias:true}):new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  if(gpu)await renderer.init()
  document.body.replaceChildren(renderer.domElement)
  renderer.setSize(width,height);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
  renderer.info.autoReset=false
  const scene=new T.Scene(),sky=new Sky(scene),camera=new T.PerspectiveCamera(59,width/height,.055,6200)
  const target=new T.Vector3(),bank=createBank(taipa)
  const sea=new Faces(),water=estuary(),kernel=await makeKernel(new Uint8Array(wasm))
  const alt=new Map(levels)
  sea.polygon([[-20000,-20000],[-20000,20000],[20000,20000],[20000,-20000]],-1.7,10)
  const floor=sea.addTo(scene,water.material)
  const materials=await loadSurfaces({renderer}),asphalt=asphaltMaterial(materials.road)
  const distant=new T.MeshStandardMaterial({side:T.DoubleSide,color:0x3c424c,roughness:.93})
  const ways=roads.map(r=>{
    const pavement=new Faces()
    pavement.strip(ribbonData(kernel,r,alt,-r.width/2,r.width/2),-.008,2.05)
    return {id:r.id,mesh:pavement.addTo(scene,distant)}
  })
  scene.add(bank)
  const stamp=performance.now()
  const make=()=>createStraits(before?[]:roads,alt)
  let structure=make()
  scene.add(structure)
  const buildMs=performance.now()-stamp
  const configure=(coord)=>{
    const [p,d,hour,wet,fov]=coord
    camera.position.set(...p);target.set(...d);camera.lookAt(target);camera.fov=fov;camera.updateProjectionMatrix()
    const night=nightFactor(hour)
    structure.update(camera.position,night,wet);bank.update(camera.position,night,wet)
    water.update(13.77,night,wet);distant.roughness=.93-wet*.52
    asphalt.roughness=1-.62*wet;asphalt.metalness=.01+wet*.08
    asphalt.color.setRGB(.53,.65,.78).multiplyScalar(1-.39*wet)
    const live=near[p[0]+','+p[2]]
    for(const {id,mesh} of ways){
      mesh.visible=live.includes(id)||wide.includes(id)
      mesh.material=live.includes(id)?asphalt:distant
    }
    sky.update(camera.position,target,hour,wet,1/60)
    renderer.info.reset();renderer.render(scene,camera)
  }
  const settle=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  window.paint=async coord=>{
    configure(coord);await settle()
    const [camera,lookAt,hour,wet,fov]=coord
    let draws=0,triangles=0
    structure.traverseVisible(m=>{if(m.isMesh){draws++;triangles+=m.geometry.index.count/3}})
    const gl=gpu?null:renderer.getContext().getError()
    const info=renderer.info.render
    return {camera,lookAt,hour,wet,fov,draws,triangles,gl,frameCalls:info.drawCalls??info.calls,frameTriangles:info.triangles}
  }
  window.hide=async id=>{
    for(const m of structure.children)if(m.name.startsWith(id+' / '))m.visible=false
    renderer.render(scene,camera);await settle()
  }
  window.cycles=async views=>{
    const memory=[]
    for(let i=0;i<4;i++){
      structure.dispose();renderer.render(scene,camera);await settle()
      memory.push({...renderer.info.memory})
      if(i===3)break
      structure=make();scene.add(structure);for(const v of views)configure(v)
    }
    bank.dispose();water.material.map.dispose();water.material.normalMap.dispose()
    for(const {mesh} of ways){mesh.geometry.dispose();scene.remove(mesh)}
    materials.dispose();asphalt.dispose();distant.dispose()
    floor.geometry.dispose();floor.material.dispose();scene.remove(floor)
    sky.dispose();scene.environment=null
    renderer.render(scene,camera);await renderer.dispose()
    return {memory,released:{...renderer.info.memory}}
  }
  return {backend:gpu?(renderer.backend.isWebGPUBackend?'webgpu':'fallback'):'webgl',buildMs}
}
`
const sha=b=>createHash('sha256').update(b).digest('hex')
const label=process.env.STRAITS_CAPTURE
if(label)test('same-camera local bridge inspection, sea haze and disposal',{timeout:160000},async()=>{
  const {chromium,webkit}=await import('playwright')
  const {build}=await import('vite')
  assert.match(label,/^(webgl|webgpu|webkit|before)$/)
  const folder=resolve('evidence','straits-'+label)
  await mkdir(folder,{recursive:true})
  const gpu=label==='webgpu',before=label==='before'
  const id=resolve('tests/straits-local.fixture.js')
  const bundle=await build({configFile:false,publicDir:false,logLevel:'error',resolve:{dedupe:['three']},
    plugins:[{name:'straits-review',resolveId(k){if(k===id)return id},load(k){if(k===id)return fixture}}],
    build:{write:false,minify:false,lib:{entry:id,name:'StraitsKit',formats:['es']}}})
  const script=(Array.isArray(bundle)?bundle[0]:bundle).output.find(c=>c.type==='chunk').code
  const data=await readFile('public/macao.json.gz'),city=JSON.parse(gunzipSync(data)),index=new CityIndex(city)
  const all=before?city.roads:refineMarineRoads(city.roads)
  const roads=all.filter(isMarineRoad)
  const wide=(before?index.select(-188,0,1230,930).roads:roads).filter(isMarineRoad).map(r=>r.id)
  const near=Object.fromEntries(Object.values(cameras).map(([[x,,z]])=>[x+','+z,index.select(x,z,220).roads.filter(isMarineRoad).map(r=>r.id)]))
  const alt=before?new Map(JSON.parse(await readFile(process.env.STRAITS_BASE_LEVELS,'utf8'))):gradedRoads(all)
  const levels=[...new Set(roads.flatMap(r=>r.nodes))].map(n=>[n,alt.get(n)])
  assert.ok(levels.length&&levels.every(e=>Number.isFinite(e[1])))
  const wasm=await readFile('public/ribbon.wasm')
  const engine=label==='webkit'?webkit:chromium
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:engine.executablePath()}:{})})
  try{
    const width=1200,height=720,page=await browser.newPage({viewport:{width,height}})
    const errors=[],warnings=[]
    page.on('pageerror',e=>errors.push(e.stack||e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));if(m.type()==='warning')warnings.push(m.text().slice(0,250))})
    await page.route('https://straits.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>'}))
    await page.route('https://straits.invalid/assets/*.ktx2',async r=>{
      const file=new URL(r.request().url()).pathname.split('/').at(-1)
      if(!/^[a-z0-9_]+[.]ktx2$/.test(file))return r.abort()
      return r.fulfill({status:200,contentType:'image/ktx2',body:await readFile(resolve('public/assets',file))})
    })
    await page.goto('https://straits.invalid/')
    await page.route('https://straits.invalid/frame.js',r=>r.fulfill({contentType:'text/javascript',body:script}))
    await page.addScriptTag({type:'module',url:'https://straits.invalid/frame.js'})
    assert.deepEqual(errors,[])
    const inputs={width,height,gpu,before,roads,levels,wide,near,taipa:taipaBackdrop(index),wasm:[...wasm]}
    const info=await page.evaluate(data=>window.start(data),inputs)
    assert.equal(info.backend,gpu?'webgpu':'webgl')
    const frames=[]
    for(const name of Object.keys(cameras)){
      const m=await page.evaluate(v=>window.paint(v),cameras[name])
      const photo=await page.screenshot({path:resolve(folder,name+'.png')})
      if(!before&&witness[name]){
        await page.evaluate(id=>window.hide(id),witness[name])
        const hidden=await page.screenshot()
        const pixels=await page.evaluate(async pair=>{
          const read=async png=>{
            const img=new Image();img.src='data:image/png;base64,'+png;await img.decode()
            const canvas=document.createElement('canvas')
            canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
            const ctx=canvas.getContext('2d',{willReadFrequently:true})
            ctx.drawImage(img,0,0)
            return ctx.getImageData(0,0,canvas.width,canvas.height).data
          }
          const [a,b]=await Promise.all(pair.map(read))
          let affected=0
          for(let i=0;i<a.length;i+=4){
            if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>=16)affected++
          }
          return affected
        },[photo.toString('base64'),hidden.toString('base64')])
        m.visibility={id:witness[name],pixels,hidden:sha(hidden)}
        console.log('visibility',name,witness[name],pixels)
        assert.ok(pixels>=150,name+' absent from the visible frame')
      }
      frames.push({name,...m,sha256:sha(photo)})
      console.log(name,m.draws,m.triangles,m.gl)
      if(!before)assert.ok(m.draws<=18&&m.triangles<=96000&&m.triangles>8000)
      if(!gpu)assert.equal(m.gl,0)
    }
    const release=await page.evaluate(v=>window.cycles(v),[cameras.portal,cameras.stone,cameras.macao,cameras['estuary-night']])
    const receipt={info,frames,release,errors,warnings:[...new Set(warnings)],engine:engine.name(),version:browser.version(),
      review:new Date().toISOString(),near,wide,roads:roads.map(r=>r.id),levels:sha(JSON.stringify(levels)),bundle:sha(script),data:sha(data),kernel:sha(wasm),before,
      context:'Isolated 6200 m camera with real Sky, estuary, Taipa backdrop, Horizon and Avenue WASM strips with real KTX2 asphalt in the 220 m live query, and only the selected marine ways. Same camera positions, angles and hours. No city, NPCs, UI or live traffic.'}
    await writeFile(resolve(folder,'record.json'),JSON.stringify(receipt,null,2)+'\n')
    console.log(JSON.stringify({errors,warnings:receipt.warnings,release,info}))
    assert.deepEqual(errors,[])
    assert.equal(release.released.geometries,0);assert.equal(release.released.textures,0)
    if(!before)for(const k of ['geometries','textures'])assert.equal(release.memory.at(-1)[k],release.memory[1][k])
  }finally{await browser.close()}
})
