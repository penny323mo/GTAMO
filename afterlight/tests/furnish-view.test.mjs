/** Local browser inspection of the Roma trees and hardware. The kerb strips are a fixture. */
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'

const views={
 'west':[[-5.6,1.75,-14.82],[26,9.1,7.25],13,0,58],
 'crossing':[[3.1,1.68,-5.25],[21,4.6,3.3],13,0,64],
 'school':[[11.59,1.58,.92],[16.3,2.05,5.25],12,0,62],
 'hydrant':[[6.56,.88,-3.425],[7.28,.58,-5.32],14,0,45],
 'sprout':[[15.62,1.6,-8.55],[13.33,1.37,-5.6],15,0,61],
 'street':[[23.5,1.66,-5.6],[45,4.7,-.25],12,0,57],
 'branches':[[29.34,1.67,2.14],[26.71,4.1,4.9],13,0,66],
 'sign':[[34.36,1.56,-7.46],[32.7,1.14,-9.12],13,0,47],
 'gate':[[52.24,1.62,-5.76],[51.6,3.9,6.7],14,0,54],
 'court':[[71.39,1.65,-10.98],[63.55,2.924,-3.588],13,0,60],
 'counter':[[84.48,1.58,-4.5],[85.613,1.174,-7.07],12,0,66],
 'cartaz':[[86.21,1.28,-8.521],[85.51,.979,-7.024],13,0,51],
 'display':[[32.18,1.32,-8.214],[32.74,1.197,-9.226],13,0,36],
 'bins':[[20.54,1.49,2.61],[18.18,.71,4.823],12,0,53],
 'east':[[137.15,1.73,-3.74],[115,6.47,5.65],14,0,63],
 'return':[[133.52,1.71,8.17],[129.8,2.35,13.23],11,0,57],
 'late':[[133.52,1.71,8.17],[129.8,2.35,13.23],21,.13,57],
 'lateWest':[[10,1.65,-3.4],[31,4.17,-2.53],21,.26,59],
}
const moduleCode=`
import * as T from 'three'
import {WebGPURenderer} from 'three/webgpu'
import {createFurnishings,romaCurb} from '../src/roma/furnish.ts'
import {createSchool} from '../src/roma/school.ts'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {Sky,nightFactor} from '../src/render/sky.ts'
window.measure=async({width,height,buildings,gpu})=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,width/height,.055,650)
 const renderer=gpu?new WebGPURenderer({antialias:true}):new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 if(gpu)await renderer.init()
 document.body.style.cssText='margin:0;overflow:hidden'
 document.body.replaceChildren(renderer.domElement)
 renderer.setSize(width,height)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.info.autoReset=false
 const sky=new Sky(scene),school=createSchool(buildings),north=createHangKei(buildings)
 const before=performance.now()
 let furnishing=createFurnishings(buildings)
 const ms=performance.now()-before
 if(furnishing.lamps)sky.use(furnishing)
 scene.add(north,school,furnishing)
 const scratch=[]
 function slab(g,col){
   const cut=new T.Mesh(g,new T.MeshStandardMaterial({color:col,roughness:.85}))
   cut.receiveShadow=true;scratch.push(cut);scene.add(cut)
   return cut
 }
 slab(new T.BoxGeometry(420,.1,206),0x53545a).position.set(68,-.052,0)
 for(const side of ['north','south']){
   const sign=side==='north'?-1:1,xyz=[],index=[]
   for(let i=0;i<=498;i++){
    const x=5+i*.25,z=romaCurb(x,side),k=i*3
    xyz.push(x,0,z,x,.105,z,x,.105,sign*40)
    if(!i)continue
    for(const a of [k,k+1]){
      const pts=[a-3,a-2,a+1,a-3,a+1,a]
      index.push(...(sign>0?pts:pts.reverse()))
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setIndex(index);g.computeVertexNormals()
   slab(g,0x998779)
 }
 const target=new T.Vector3()
 window.shot=async([p,focus,hour,wet,fov])=>{
   camera.position.set(...p);target.set(...focus);camera.lookAt(target)
   camera.fov=fov;camera.updateProjectionMatrix()
   for(const group of [north,school,furnishing])group.update(camera.position,nightFactor(hour),wet)
   sky.update(camera.position,target,hour,wet,1/60)
   renderer.info.reset();renderer.render(scene,camera)
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
   let batches=0,faces=0
   furnishing.traverseVisible(o=>{if(!o.isMesh)return;batches++;faces+=o.geometry.index.count/3*(o.count??1)})
   const all=renderer.info.render
   return {batches,faces,fullDraws:all.calls??all.drawCalls,fullFaces:all.triangles,gl:gpu?null:renderer.getContext().getError()}
 }
 window.cycles=async rounds=>{
   const samples=[]
   for(let n=0;n<rounds;n++){
     for(const x of [13,32,72,85,130]){
       const day=x<129
       camera.position.set(x,1.7,day?-2:7);target.set(day?x+9:x-1,3,day?-6:16)
       camera.lookAt(target)
       for(const group of [north,school,furnishing])group.update(camera.position,day?0:1,day?0:.34)
       sky.update(camera.position,target,day?13:22,day?0:.34,1/60)
       renderer.render(scene,camera)
     }
     const used={...renderer.info.memory}
     scene.remove(furnishing);furnishing.dispose();furnishing.dispose()
     renderer.render(scene,camera)
     await new Promise(done=>requestAnimationFrame(done))
     samples.push({n,used,retained:{...renderer.info.memory}})
     furnishing=createFurnishings(buildings)
     if(furnishing.lamps)sky.use(furnishing)
     scene.add(furnishing)
   }
   return samples
 }
 window.haloCounts=()=>{
    const rows=[]
    for(const n of [6,2,0,3,6]){
      sky.use({lamps:furnishing.lamps.slice(0,n)})
      const active=[]
      scene.traverseVisible(o=>{if(o.isSprite)active.push(o)})
      const displaced=active.filter((o,i)=>{
        const p=furnishing.lamps[i]
        return !p||Math.hypot(o.position.x-p.x,o.position.y-p.y+.07,o.position.z-p.z)>.0001
      })
      rows.push({n,active:active.length,displaced:displaced.length})
    }
    return rows
 }
 window.releaseAll=async()=>{
   const before={...renderer.info.memory}
   for(const group of [north,school,furnishing]){scene.remove(group);group.dispose()}
   for(const s of scratch){scene.remove(s);s.material.dispose();s.geometry.dispose()}
   sky.dispose();scene.environment=null
   renderer.render(scene,camera)
   const after={...renderer.info.memory}
   await renderer.dispose()
   return {before,after,final:{...renderer.info.memory}}
 }
 return {backend:gpu?(renderer.backend.isWebGPUBackend?'webgpu':'fallback'):'webgl',ms}
}
`
const hash=s=>createHash('sha256').update(s).digest('hex')
test('street fixture includes nearby equipment and the same lantern in both weather regimes',()=>{
  assert.deepEqual(views.return.slice(0,2),views.late.slice(0,2))
  assert.ok(views.late[2]>=20&&views.late[3]>.05)
  for(const view of Object.values(views))assert.ok(view.flat().every(Number.isFinite))
})
if(process.env.FURNISH_CAPTURE)test('render the furnishings with their original neighbourhood and daylight rig',{timeout:115000},async()=>{
 const {build}=await import('vite'),{chromium,webkit}=await import('playwright')
 const file=resolve('tests/furnish-capture.fixture.js')
 const overrides={'../src/roma/school.ts':process.env.FURNISH_BUILDINGS,'../src/roma/hang-kei.ts':process.env.FURNISH_BUILDINGS,
   '../src/render/sky.ts':process.env.FURNISH_RENDER}
 const bundle=await build({configFile:false,publicDir:false,cacheDir:'evidence/.cache',logLevel:'error',resolve:{dedupe:['three']},
   plugins:[{name:'furnish-review',resolveId(q,p){
    if(q===file)return file
    if(p===file&&overrides[q])return resolve(overrides[q],q.split('/').at(-1))
   },load(q){if(q===file)return moduleCode}}],
   build:{write:false,minify:false,lib:{entry:file,name:'FurnishReview',formats:['iife']}}})
 const script=(Array.isArray(bundle)?bundle[0]:bundle).output.find(x=>x.type==='chunk').code
 const raw=await readFile('public/macao.json.gz'),city=JSON.parse(gunzipSync(raw))
 const buildings=city.buildings.filter(b=>[328757029,328757034,328757031,192179960,328757037,192179930].includes(b.id))
 const tag=process.env.FURNISH_CAPTURE
 assert.match(tag,/^[a-zA-Z0-9_-]+$/)
 const dir=resolve('evidence',tag)
 await mkdir(dir,{recursive:true})
 const engine=process.env.FURNISH_ENGINE==='webkit'?webkit:chromium
 const gpu=process.env.FURNISH_ENGINE==='webgpu'
 const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
 try{
  const [width,height]=[1118,692]
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[],warnings=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360));if(m.type()==='warning')warnings.push(m.text().slice(0,320))})
  await page.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>'}))
  await page.goto('https://roma-fixture.invalid/')
  await page.addScriptTag({content:script})
  const info=await page.evaluate(data=>window.measure(data),{width,height,buildings,gpu})
  assert.equal(info.backend,gpu?'webgpu':'webgl')
  const frames=[]
  for(const key of process.env.FURNISH_VIEWS?.split(',')??Object.keys(views)){
    const metrics=await page.evaluate(view=>window.shot(view),views[key])
    const image=await page.screenshot({path:resolve(dir,key+'.png')})
    frames.push({key,...metrics,sha256:hash(image)})
    console.log(key,metrics)
    if(!gpu)assert.equal(metrics.gl,0)
  }
  const cycles=await page.evaluate(n=>window.cycles(n),Number(process.env.FURNISH_CYCLES??0))
  const halos=await page.evaluate(()=>window.haloCounts())
  const disposal=await page.evaluate(()=>window.releaseAll())
  const report={reviewed:new Date().toISOString(),scene:'Temporary neutral pavements, Roma street furniture, school and Hang Kei',engine:engine.name(),version:browser.version(),info,frames,cycles,halos,disposal,errors,warnings:[...new Set(warnings)],script:hash(script),data:hash(raw),attribution:city.meta.attribution}
  await writeFile(resolve(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify({info,errors,warnings:report.warnings,disposal}))
  for(const h of halos){assert.equal(h.n,h.active);assert.equal(h.displaced,0)}
  for(const sample of cycles.slice(1))for(const key of ['geometries','textures',...(gpu?['uniformBuffers','uniformBuffersSize','total']:[])]){
    assert.equal(sample.retained[key],cycles[0].retained[key],'retained '+key+' after round '+sample.n)
    assert.ok(sample.used[key]>sample.retained[key],'expected live '+key+' before removal')
  }
  assert.deepEqual(errors,[])
  assert.equal(disposal.final.geometries,0);assert.equal(disposal.final.textures,0)
 }finally{await browser.close()}
})
