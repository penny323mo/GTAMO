/** HK_CAPTURE=day HK_ENGINE=webgl or HK_ENGINE=webgpu. Local fixture, no server or downloaded art. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const cameras={
  'west-gate':[[2.6,1.73,-4.9],[13.25,3.7,-12.36],12,0,61],
  'west-shops':[[13.8,1.682,-8.47],[24.67,2.29,-12.63],12,0,65],
  'west-cafe':[[25.16,1.769,-7.58],[20.54,2.02,-12.98],12,0,68],
  'block-three':[[40.5,1.73,-7.54],[32.6,2.44,-12.67],14,0,63],
  'estate':[[42.43,1.646,-8.44],[50.54,2.51,-12.25],12,0,61],
  'parking':[[68.4,1.73,1.72],[70.1,4.29,-12.12],12,0,68],
  'approach':[[74.6,1.76,-7.43],[89,2.92,-12.76],12,0,59],
  'lime':[[92.23,1.673,-6.46],[85.42,2.38,-11.91],12,0,64],
  'furniture':[[100.32,1.74,-8.51],[92.23,2.097,-11.64],12,0,60],
  'block-two':[[108.29,1.68,-7.45],[100.57,2.29,-11.64],12,0,62],
  'shutters':[[120.65,1.74,-8.14],[109.35,2.35,-11.62],12,0,65],
  'east-gate':[[138.12,1.746,-5.274],[129.2,2.56,-12.464],12,0,66],
  'tower':[[134.43,1.76,1.511],[115.816,14.83,-13.457],13,0,69],
  'cornice':[[5.8,3.433,-.6],[16.913,8.74,-12.955],12,0,61],
  'overview':[[56.51,9.7,56.24],[68.71,19.43,-15.81],12,0,54],
  'night':[[13.8,1.682,-8.47],[24.67,2.29,-12.63],20,0,65],
  'night-east':[[100.32,1.74,-8.51],[92.23,2.097,-11.64],20,.52,60],
}
test('view list covers west and east approaches, underground entry, both lobbies and rain',()=>{
  for(const id of ['west-gate','block-three','parking','lime','block-two','east-gate','night','night-east'])assert.ok(cameras[id])
  assert.ok(cameras['night-east'][3]>0)
})
const moduleCode=`
import * as T from 'three'
import {WebGPURenderer} from 'three/webgpu'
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
  const kit=createHangKei(buildings)
  const buildMs=performance.now()-mark
  scene.add(kit)
  const trees=context?new StreetInstances({
    trees:[11.3,23.2,35.9,47.7,54.3,67,84.8,95.1,108.9,119.5,129.3].map((x,i)=>({x,z:-7.63,yaw:0,seed:i*37+27})),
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
      const x=13+i*.108
      camera.position.set(x,1.70,-8.47)
      target.set(x+10.87,2.29,-12.63)
      camera.lookAt(target)
      kit.update(camera.position,0,0)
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
  window.stop=()=>{
    const used={...renderer.info.memory}
    kit.dispose();scene.remove(kit)
    if(trees){trees.dispose();scene.remove(trees)}
    sky.dispose()
    for(const obj of [road,walk,curb]){scene.remove(obj);obj.material.dispose();obj.geometry.dispose()}
    pavement.dispose()
    renderer.render(scene,camera)
    const released={...renderer.info.memory}
    renderer.dispose()
    return {used,released}
  }
  return {backend,buildMs}
}
`
const sha=x=>createHash('sha256').update(x).digest('hex')
if(process.env.HK_CAPTURE)test('isolated Hang Kei street visual verification',{timeout:115000},async()=>{
 const {build}=await import('vite')
 const {chromium,webkit}=await import('playwright')
 const gpu=process.env.HK_ENGINE==='webgpu'
 const id=resolve('tests/hang-kei-capture.fixture.js')
 const result=await build({configFile:false,publicDir:false,logLevel:'error',resolve:{dedupe:['three']},
    plugins:[{name:'hang-kei-review',resolveId(q){if(q===id)return id},load(q){if(q===id)return moduleCode}}],
    build:{write:false,minify:false,lib:{entry:id,name:'StreetKit',formats:['iife']}}})
 const script=(Array.isArray(result)?result[0]:result).output.find(x=>x.type==='chunk').code
 const raw=await readFile('public/macao.json.gz')
 const city=JSON.parse(gunzipSync(raw))
 const buildings=city.buildings.filter(b=>[328757029,328757034,328757031,192179960,328757037].includes(b.id))
 const label=process.env.HK_CAPTURE
 assert.match(label,/^[a-zA-Z0-9_-]+$/)
 const folder=resolve('evidence',label)
 await mkdir(folder,{recursive:true})
 const engine=process.env.HK_ENGINE==='webkit'?webkit:chromium
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:engine.executablePath()}:{})})
 try{
  const [width,height]=[1100,740]
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[],warnings=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));if(m.type()==='warning')warnings.push(m.text().slice(0,290))})
  await page.route('https://hang-kei.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>'}))
  await page.goto('https://hang-kei.invalid/')
  await page.addScriptTag({content:script})
  const walkFrames=Number(process.env.HK_PROFILE??0)
  const info=await page.evaluate(data=>window.start(data),{width,height,buildings,gpu,walkFrames,context:process.env.HK_CONTEXT==='1'})
  assert.equal(info.backend,gpu?'webgpu':'webgl')
  const frames=[]
  const names=process.env.HK_VIEWS?.split(',')??Object.keys(cameras)
  for(const name of names){
    const metrics=await page.evaluate(view=>window.paint(view),cameras[name])
    const image=await page.screenshot({path:resolve(folder,name+'.png')})
    frames.push({name,...metrics,sha256:sha(image)})
    console.log(name,metrics.draws,metrics.triangles,metrics.bytes,metrics.gl)
    assert.ok(metrics.draws<=24&&metrics.triangles>50000)
    if(!gpu)assert.equal(metrics.gl,0)
  }
  const profile=walkFrames?await page.evaluate(()=>window.profile()):null
  const release=await page.evaluate(()=>window.stop())
  const receipt={profile,context:process.env.HK_CONTEXT==='1'?'existing StreetInstances, candidate fixture locations':'isolated building plus neutral paving',review:new Date().toISOString(),engine:engine.name(),version:browser.version(),info,frames,release,errors,warnings:[...new Set(warnings)],sha256:sha(script),data:sha(raw),attribution:city.meta.attribution,licence:city.meta.licence}
  await writeFile(resolve(folder,'record.json'),JSON.stringify(receipt,null,2)+'\n')
  console.log(JSON.stringify({profile,info,errors,warnings:receipt.warnings,release}))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})
