/** Independent resource accounting. Only executes browser work when a backend is requested. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
const engine=process.env.SCHOOL_CYCLE
test('resource accounting is opt-in for a single supported browser backend',()=>{
 if(engine)assert.ok(['webgl','webgpu'].includes(engine))
})
if(engine)test('resource use settles after warm-up during separate district unloads',{timeout:150000},async()=>{
 const {chromium}=await import('playwright')
 const {build}=await import('vite')
 const id=resolve('tests/school-lifetime.fixture.js')
 const code=`
 import * as T from 'three'
 import {WebGPURenderer} from 'three/webgpu'
 import {createSchool} from '../src/roma/school.ts'
 import {createHangKei} from '../src/roma/hang-kei.ts'
 window.test=async ({data,backend})=>{
  const gpu=backend==='webgpu'
  const renderer=gpu?new WebGPURenderer({antialias:true}):new T.WebGLRenderer({antialias:true})
  if(gpu){
    await renderer.init()
    if(!renderer.backend.isWebGPUBackend)throw Error('Native WebGPU unavailable')
  }
  document.body.replaceChildren(renderer.domElement)
  renderer.setSize(640,432)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,640/432,.1,300)
  camera.position.set(32,1.65,-3.2);camera.lookAt(52,3.28,4.75)
  scene.add(new T.HemisphereLight(0xd6ebff,0x8f7253,2.1))
  const nextFrame=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  const snapshot=()=>{
    const m=renderer.info.memory
    return {geometries:m.geometries,textures:m.textures,attributes:m.attributes,targets:m.renderTargets,programs:m.programs,total:m.total}
  }
  const north=createHangKei(data)
  scene.add(north)
  north.update(camera.position,0,.1)
  renderer.render(scene,camera)
  await nextFrame()
  const cycles=[]
  for(let i=0;i<7;i++){
    const kit=createSchool(data)
    scene.add(kit)
    kit.update(camera.position,i%2,.35)
    renderer.render(scene,camera)
    await nextFrame()
    const loaded=snapshot()
    scene.remove(kit);kit.dispose();kit.dispose()
    renderer.render(scene,camera)
    await nextFrame()
    cycles.push({i,loaded,unloaded:snapshot()})
  }
  scene.remove(north)
  north.dispose()
  renderer.render(scene,camera)
  await nextFrame()
  const cleared=snapshot()
  await renderer.dispose()
  return {cycles,cleared,disposed:snapshot()}
 }
 `
 const r=await build({configFile:false,publicDir:false,logLevel:'error',resolve:{dedupe:['three']},
    plugins:[{name:'school-lifetime',resolveId(q){if(q===id)return id},load(q){if(q===id)return code}}],
    build:{write:false,minify:false,lib:{entry:id,name:'StreetCycle',formats:['iife']}}})
 const script=(Array.isArray(r)?r[0]:r).output.find(x=>x.type==='chunk').code
 const data=JSON.parse(gunzipSync(await readFile('public/macao.json.gz'))).buildings.filter(b=>[328757029,328757034,328757031,192179960,328757037,192179930].includes(b.id))
 const browser=await chromium.launch({headless:true,executablePath:chromium.executablePath()})
 try{
  const page=await browser.newPage({viewport:{width:640,height:432}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,340))})
  await page.route('https://kao-yip.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>'}))
  await page.goto('https://kao-yip.invalid/')
  await page.addScriptTag({content:script})
  const {cycles,cleared,disposed}=await page.evaluate(r=>window.test(r),{data,backend:engine})
  const report={when:new Date().toISOString(),engine,version:browser.version(),cycles,cleared,disposed,errors,script:createHash('sha256').update(script).digest('hex')}
  await mkdir('evidence',{recursive:true})
  await writeFile('evidence/school-cycle-'+engine+'.json',JSON.stringify(report,null,2)+'\n')
  assert.equal(cycles.length,7)
  assert.equal(disposed.textures,0);assert.equal(disposed.geometries,0)
  for(const c of cycles){
    assert.ok(c.loaded.geometries>c.unloaded.geometries)
    assert.ok(c.loaded.textures>c.unloaded.textures)
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(cycles.map(c=>c.unloaded)))
  for(const c of cycles.slice(2)){
    for(const key of ['geometries','textures','attributes','targets','total']){
      if(c.unloaded[key]!==undefined)assert.ok(c.unloaded[key]<=cycles[1].unloaded[key],engine+' '+key+' retained in cycle '+c.i)
    }
  }
 }finally{await browser.close()}
})
