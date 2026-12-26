/** SCHOOL_CAPTURE=day SCHOOL_ENGINE=webgl or SCHOOL_ENGINE=webgpu. Local fixture, no server or downloaded art. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const cameras={
 'west-study':[[-6.412,1.77,-15.65],[30,11.48,9.042],13,0,59],
 'west-approach':[[1.58,1.704,-8.83],[18.315,3.46,5.471],12,0,56],
 'west-corner':[[-12.342,1.73,-9.875],[23.3,10.027,4.41],13,0,59],
 'west-base':[[6.23,1.67,-4.17],[15.7,2.702,6.62],12,0,49],
 'jaime':[[.38,1.74,3.48],[11.34,11.35,15.1],13,0,72],
 'west-wing':[[11.944,1.845,-8.3],[28.42,9.427,6.545],12,0,66],
 'screen':[[28.7,10.282,-7.98],[28.56,13.637,6.74],13,0,63],
 'low':[[26.534,1.76,2.058],[33.62,2.22,6.588],12,0,64],
 'roma-front':[[52.71,1.734,-5.63],[53.071,2.9,6.669],13,0,54],
 'roma-door':[[55.73,1.697,.78],[51.522,1.84,6.864],12,0,56],
 'roma-detail':[[50.19,1.62,4.01],[51.633,1.47,7.516],12,0,64],
 'east-wing':[[105.481,1.735,-7.955],[89.537,7.226,6.598],13,0,56],
 'east':[[141.326,1.746,-5.274],[116.752,7.842,6.464],12,0,66],
 'xian':[[142.535,1.714,25.13],[127.36,5.63,35.185],13,0,57],
 'xian-door':[[135.042,1.728,33.47],[127.36,2.79,34],12,0,58],
 'court':[[46.239,1.761,46.09],[69.53,5.37,29.379],12,0,59],
 'both':[[1.36,1.71,-3.413],[38.51,4.978,-1.235],13,0,58],
 'towards-west':[[136.7,1.673,-3.16],[71.545,6.398,-2.738],12,0,59],
 'overhead':[[69.316,128.75,36.44],[69.331,0,1.7],13,0,60],
 'roma-night':[[55.73,1.697,.78],[51.522,1.84,6.864],20,.5,56],
 'rain':[[11.944,1.845,-8.3],[28.42,9.427,6.545],20,.88,66],
}
test('opposing institution doors, west and east approaches, context and rain',()=>{
  for(const id of ['west-corner','jaime','roma-front','roma-door','xian','xian-door','both','towards-west','rain'])assert.ok(cameras[id])
  assert.ok(cameras.rain[3]>0)
})
const moduleCode=`
import * as T from 'three'
import {WebGPURenderer} from 'three/webgpu'
import {createSchool} from '../src/roma/school.ts'
import {linearSchoolFog} from '../src/roma/school-fog.ts'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {Sky,nightFactor} from '../src/render/sky.ts'
import {texture,rand} from '../src/render/geometry.ts'
import {StreetInstances} from '../src/city/street-instances.ts'
window.start=async ({width,height,gpu,buildings,context,walkFrames})=>{
  document.body.style.cssText='margin:0;overflow:hidden'
  const renderer=gpu?new WebGPURenderer({antialias:true}):new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  if(gpu)await renderer.init()
  document.body.replaceChildren(renderer.domElement)
  renderer.setSize(width,height)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.info.autoReset=false
  const scene=new T.Scene()
  const sky=new Sky(scene)
  const camera=new T.PerspectiveCamera(60,width/height,.055,650)
  const mark=performance.now()
  const kit=createSchool(buildings)
  const buildMs=performance.now()-mark
  const north=createHangKei(buildings)
  scene.add(kit,north)
  const trees=context?new StreetInstances({
    trees:[11.3,23.2,35.9,47.7,54.3,67,84.8,95.1,108.9,119.5,129.3].map((x,i)=>({x,z:-7.63,yaw:0,seed:i*37+27})).concat([18.13,29.76,40.49,60.02,70.91,84.15,97.46,109.52,119.4].map((x,i)=>({x,z:4.537,yaw:0,seed:8102+37*i}))),
    poles:[16.57,44.82,72.22,100.48,126.5].map(x=>({x,z:-7.16,yaw:0}))
  }):null
  if(trees){
    trees.position.y=.105;scene.add(trees)
    sky.use({lamps:[16.57,44.82,72.22,100.48,126.5].map(x=>({x,z:-6.3,y:6.23}))})
  }
  // Context-only neutral road and paving for occlusion, excluded from the actual building kit.
  const pavement=texture(512,(ctx,n)=>{
    const rng=rand(5810)
    ctx.fillStyle='#514b46';ctx.fillRect(0,0,n,n)
    const pal=['#a0836d','#a98d71','#ab9481','#a4785c','#926b51','#8e7668','#ab9180','#8b604b']
    for(let j=-1;j<32;j++)for(let i=-1;i<32;i++){
      const t=(i+j+4)%4
      if(t%2)continue
      const x=i*16,y=j*16
      const w=t===0?32:16,h=t===0?16:32
      ctx.fillStyle=pal[Math.floor(rng()*pal.length)]
      ctx.fillRect(x+.58,y+.58,w-1.04,h-1.04)
      ctx.strokeStyle='rgba(255,242,219,.24)';ctx.lineWidth=.53
      ctx.strokeRect(x+1,y+1,w-1.92,h-1.92)
    }
    const d=ctx.getImageData(0,0,n,n)
    for(let j=0;j<d.data.length;j+=4){
      const v=(rng()-.5)*37
      for(let k=0;k<3;k++)d.data[j+k]+=v
    }
    ctx.putImageData(d,0,0)
  })

  const floor=(x,y,z,w,h,d,col,map=null)=>{
    const box=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:col,roughness:.85,map}))
    box.position.set(x,y,z);box.receiveShadow=true;scene.add(box);return box
  }
  const road=floor(70,-.071,0,220,.135,152,0x54565a)
  const walk=floor(70,.05,-12.10,150,.11,10.697,0xffffff,pavement)
  const atlas=walk.geometry.attributes.uv
  for(let i=0;i<atlas.count;i++){
    const u=atlas.getX(i)*41.25,v=atlas.getY(i)*2.94
    atlas.setXY(i,(u+v)*.707107,(v-u)*.707107)
  }
  walk.material.bumpMap=pavement;walk.material.bumpScale=.017
  const curb=floor(70,.05,-6.792,150,.114,.164,0x918e84)
  const schoolWalk=floor(69.49,.05,6.14,116.12,.11,5.294,0xffffff,pavement)
  const schoolCurb=floor(69.49,.05,3.598,116.12,.114,.163,0x918e84)
  const returnEast=floor(126.53,.05,36.039,7.358,.11,65.04,0xffffff,pavement)
  const returnWest=floor(12.45,.05,14.912,6.844,.11,22.793,0xffffff,pavement)
  for(const box of [schoolWalk,returnEast,returnWest]){
    const uv=box.geometry.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i)*box.geometry.parameters.width/3.641,v=uv.getY(i)*box.geometry.parameters.depth/3.641
      uv.setXY(i,(u+v)*.707107,(v-u)*.707107)
    }
    box.material.bumpMap=pavement;box.material.bumpScale=.017
  }
  const releaseFog=gpu?null:linearSchoolFog(scene)
  const target=new T.Vector3()
  const backend=gpu?(renderer.backend.isWebGPUBackend?'webgpu':'fallback'):'webgl'
  function resources(){
    const seen=new Set()
    let bytes=0,draws=0,triangles=0
    kit.traverseVisible(o=>{
      if(!o.isMesh)return
      draws++
      const geo=o.geometry
      triangles+=(o.count??1)*(geo.index?.count??geo.attributes.position.count)/3
      if(!seen.has(geo)){
        seen.add(geo)
        for(const a of Object.values(geo.attributes))bytes+=a.array.byteLength
        bytes+=geo.index?.array.byteLength??0
      }
      if(o.instanceMatrix)bytes+=o.instanceMatrix.array.byteLength+o.instanceColor.array.byteLength
      for(const value of Object.values(o.material))if(value?.isTexture&&!seen.has(value)){
        seen.add(value)
        bytes+=Math.ceil(value.image.width*value.image.height*4*(value.generateMipmaps?4/3:1))
      }
    })
    return {bytes,draws,triangles}
  }
  window.paint=async ([p,a,hour,wet,fov])=>{
    camera.position.set(...p)
    target.set(...a)
    camera.lookAt(target)
    camera.fov=fov;camera.updateProjectionMatrix()
    kit.update(camera.position,nightFactor(hour),wet)
    north.update(camera.position,nightFactor(hour),wet)
    trees?.update(camera.position,nightFactor(hour),wet)
    sky.update(camera.position,target,hour,wet,1/60)
    renderer.info.reset();renderer.render(scene,camera)
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    const gl=gpu?null:renderer.getContext().getError()
    const info=renderer.info.render
    return {camera:p,lookAt:a,hour,wet,gl,...resources(),frameCalls:info.drawCalls??info.calls,frameTriangles:info.triangles}
  }
  window.profile=async ()=>{
    const samples=[]
    let last
    for(let i=0;i<walkFrames+6;i++){
      const x=26+i*.108
      camera.position.set(x,1.70,-4.132)
      target.set(x+19.16,3.83,2.64)
      camera.lookAt(target)
      kit.update(camera.position,0,0)
      north.update(camera.position,0,0)
      trees?.update(camera.position,0,0)
      sky.update(camera.position,target,12,0,1/60)
      renderer.render(scene,camera)
      const now=await new Promise(ok=>requestAnimationFrame(ok))
      if(i>=6)samples.push(now-last)
      last=now
    }
    samples.sort((a,b)=>a-b)
    return {intervals:samples.length,medianMs:samples[Math.floor(samples.length*.5)],p95Ms:samples[Math.floor(samples.length*.95)]}
  }
  window.stop=async ()=>{
    const used={...renderer.info.memory}
    releaseFog?.()
    kit.dispose();north.dispose();scene.remove(kit,north)
    if(trees){trees.dispose();scene.remove(trees)}
    sky.dispose();scene.environment=null
    for(const obj of [road,walk,curb,schoolWalk,schoolCurb,returnEast,returnWest]){scene.remove(obj);obj.material.dispose();obj.geometry.dispose()}
    pavement.dispose()
    renderer.render(scene,camera)
    const postClear={...renderer.info.memory}
    await renderer.dispose()
    const released={...renderer.info.memory}
    return {used,postClear,released}
  }
  return {backend,buildMs,linearFogAdapter:!gpu}
}
`
const sha=x=>createHash('sha256').update(x).digest('hex')
if(process.env.SCHOOL_CAPTURE)test('independent school alongside Hang Kei',{timeout:115000},async()=>{
 const {build}=await import('vite')
 const {chromium,webkit}=await import('playwright')
 const gpu=process.env.SCHOOL_ENGINE==='webgpu'
 const id=resolve('tests/school-capture.fixture.js')
 const result=await build({configFile:false,publicDir:false,logLevel:'error',resolve:{dedupe:['three']},
    plugins:[{name:'school-review',resolveId(q){if(q===id)return id},load(q){if(q===id)return moduleCode}}],
    build:{write:false,minify:false,lib:{entry:id,name:'StreetKit',formats:['iife']}}})
 const script=(Array.isArray(result)?result[0]:result).output.find(x=>x.type==='chunk').code
 const raw=await readFile('public/macao.json.gz')
 const city=JSON.parse(gunzipSync(raw))
 const buildings=city.buildings.filter(b=>[328757029,328757034,328757031,192179960,328757037,192179930].includes(b.id))
 const label=process.env.SCHOOL_CAPTURE
 assert.match(label,/^[a-zA-Z0-9_-]+$/)
 const folder=resolve('evidence',label)
 await mkdir(folder,{recursive:true})
 const engine=process.env.SCHOOL_ENGINE==='webkit'?webkit:chromium
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:engine.executablePath()}:{})})
 try{
  const [width,height]=[1100,740]
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[],warnings=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));if(m.type()==='warning')warnings.push(m.text().slice(0,290))})
  await page.route('https://kao-yip.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>'}))
  await page.goto('https://kao-yip.invalid/')
  await page.addScriptTag({content:script})
  const walkFrames=Number(process.env.SCHOOL_PROFILE??0)
  const info=await page.evaluate(data=>window.start(data),{width,height,buildings,gpu,walkFrames,context:process.env.SCHOOL_CONTEXT==='1'})
  assert.equal(info.backend,gpu?'webgpu':'webgl')
  const frames=[]
  const names=process.env.SCHOOL_VIEWS?.split(',')??Object.keys(cameras)
  for(const name of names){
    const metrics=await page.evaluate(view=>window.paint(view),cameras[name])
    const image=await page.screenshot({path:resolve(folder,name+'.png')})
    frames.push({name,...metrics,sha256:sha(image)})
    console.log(name,metrics.draws,metrics.triangles,metrics.bytes,metrics.gl)
    assert.ok(metrics.draws<=18&&metrics.triangles>20000&&metrics.triangles<=180000&&metrics.bytes<=15*1024*1024)
    if(!gpu)assert.equal(metrics.gl,0)
  }
  const profile=walkFrames?await page.evaluate(()=>window.profile()):null
  const release=await page.evaluate(()=>window.stop())
  const receipt={profile,context:process.env.SCHOOL_CONTEXT==='1'?'existing StreetInstances, candidate fixture locations':'both buildings plus neutral paving',review:new Date().toISOString(),engine:engine.name(),version:browser.version(),info,frames,release,errors,warnings:[...new Set(warnings)],sha256:sha(script),data:sha(raw),attribution:city.meta.attribution,licence:city.meta.licence}
  await writeFile(resolve(folder,'record.json'),JSON.stringify(receipt,null,2)+'\n')
  console.log(JSON.stringify({profile,info,errors,warnings:receipt.warnings,release}))
  assert.deepEqual(errors,[])
  assert.equal(release.released.geometries,0)
  assert.equal(release.released.textures,0)
 }finally{await browser.close()}
})
