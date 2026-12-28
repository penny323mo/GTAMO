#!/usr/bin/env node
/** Replays the real pickup/throw in two source trees, then films their exact
 * resident rigs in one local Chromium WebGL2 renderer. Writes only to OUT. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {copyFile,mkdir,readFile,readdir,stat,writeFile} from 'node:fs/promises'
import {basename,dirname,isAbsolute,join,resolve,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const here=dirname(fileURLToPath(import.meta.url))
const current=resolve(here,'../..')
const baseline=resolve(process.cwd(),process.argv[2]??'')
const out=resolve(process.argv[3]??'')
const settings={hz:60,throwAt:461,hitAt:519,lead:35,tail:54}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const close=(a,b,tol=1e-8)=>Math.abs(a-b)<=tol
const inside=(path,parent)=>path===parent||path.startsWith(parent+sep)

if(process.argv.length!==4){
  throw new Error('usage: node tools/hero/reaction-reel.mjs ../origin15 "$TMPDIR/<fresh-directory>"')
}
assert.ok(isAbsolute(process.argv[3]),'OUT must be absolute')
assert.ok(!inside(out,current)&&!inside(out,baseline),'OUT must not write into either source tree')
assert.ok(current!==baseline,'baseline and afterlight must be separate')

async function shaFile(path){
  const sum=createHash('sha256')
  for await(const chunk of createReadStream(path))sum.update(chunk)
  return sum.digest('hex')
}
async function filesIn(path,prefix=''){
  const out=[]
  for(const item of (await readdir(path,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
    const rel=join(prefix,item.name),full=join(path,item.name)
    if(item.isDirectory())out.push(...await filesIn(full,rel))
    else if(item.isFile())out.push(rel)
  }
  return out
}
async function sourceManifest(dir){
  const files=['package.json','node_modules/three/package.json']
  for(const folder of ['src','tests','public']){
    for(const rel of await filesIn(join(dir,folder),folder))files.push(rel)
  }
  const entries=[]
  for(const rel of files.sort())entries.push([rel,await shaFile(join(dir,rel))])
  return {sha256:hash(entries.map(([name,digest])=>name+'\0'+digest+'\n').join('')),files:Object.fromEntries(entries)}
}
function assetFingerprint(root){
  const meshes=[]
  root.traverse(o=>{
    if(!o.isSkinnedMesh)return
    const g=o.geometry,attrs={}
    for(const name of Object.keys(g.attributes).sort()){
      const a=g.attributes[name]
      attrs[name]={itemSize:a.itemSize,count:a.count,normalized:a.normalized,
        sha256:hash(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength))}
    }
    const index=g.index
    const materials=(Array.isArray(o.material)?o.material:[o.material]).map(m=>({
      type:m.type,color:m.color?.getHexString(),emissive:m.emissive?.getHexString(),
      roughness:m.roughness,metalness:m.metalness,opacity:m.opacity,
      transparent:m.transparent,vertexColors:m.vertexColors,side:m.side,
    }))
    meshes.push({type:o.type,attrs,index:index?hash(Buffer.from(index.array.buffer,index.array.byteOffset,index.array.byteLength)):null,
      materials,bones:o.skeleton.bones.map(b=>b.name)})
  })
  return {sha256:hash(JSON.stringify(meshes)),meshes}
}
function local(o){
  return {p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray()}
}
function footState(raw,side,rig){
  return {side,locked:!!raw.locked,air:!!raw.air,slip:raw.slip,travel:raw.travel,
    planted:!!rig.motion[side]?.planted}
}
async function capture(dir,label){
  const before=process.cwd()
  process.chdir(dir)
  try{
    const {replayThrow}=await import(pathToFileURL(join(dir,'tests/resident-impact-run.mjs')).href)
    const {residentTread}=await import(pathToFileURL(join(dir,'tests/resident-tread.mjs')).href)
    let model,assets,tread
    const frames=[]
    const result=replayThrow(settings,(rig,n,tick,response)=>{
      if(!tread){
        model=rig.root.toJSON()
        assets=assetFingerprint(rig.root)
        tread=residentTread(rig)
      }
      const feet=tread(n.y).map((f,i)=>footState(f,i?'R':'L',rig))
      rig.root.updateMatrixWorld(true)
      const nodes={}
      rig.root.traverse(o=>{nodes[o.uuid]=local(o)})
      const joints={}
      for(const [name,j] of Object.entries(rig.joints)){
        joints[name]={uuid:j.uuid,...local(j),world:j.matrixWorld.elements.slice()}
      }
      frames.push({
        tick,time:(tick+1)/60,relative:(tick-settings.hitAt)/60,
        actor:{x:n.x,y:n.y,z:n.z,action:n.action},
        response:response?JSON.parse(JSON.stringify(response)):null,
        root:{uuid:rig.root.uuid,...local(rig.root),world:rig.root.matrixWorld.elements.slice()},
        nodes,joints,
        ankles:{
          'foot.L':rig.joints['foot.L'].getWorldPosition(new (rig.root.position.constructor)()).toArray(),
          'foot.R':rig.joints['foot.R'].getWorldPosition(new (rig.root.position.constructor)()).toArray(),
        },
        feet,
      })
    })
    assert.equal(frames.length,90,label+' must have exactly 90 frames')
    assert.equal(frames[0].tick,484)
    assert.equal(frames.at(-1).tick,573)
    assert.equal(result.hit,519)
    assert.equal(result.thrown,1)
    for(let i=0;i<frames.length;i++)assert.equal(frames[i].tick,484+i)
    return {label,model,assets,frames,result,source:await sourceManifest(dir)}
  }finally{
    process.chdir(before)
  }
}
function compareRuns(a,b){
  assert.equal(a.assets.sha256,b.assets.sha256,'resident mesh/material/skeleton assets differ')
  assert.deepEqual(a.result,b.result,'pickup/throw event differs')
  for(let i=0;i<90;i++){
    const x=a.frames[i],y=b.frames[i]
    assert.equal(x.tick,y.tick)
    assert.equal(x.actor.action,y.actor.action,'NPC action differs at '+x.tick)
    for(const axis of ['x','y','z'])assert.ok(close(x.actor[axis],y.actor[axis]),'NPC '+axis+' differs at '+x.tick)
    assert.equal(x.response?.action,y.response?.action,'impact response differs at '+x.tick)
    assert.equal(x.response?.stage,y.response?.stage,'impact stage differs at '+x.tick)
  }
}
function treadSummary(frames){
  const result={}
  for(const side of ['L','R']){
    const feet=frames.map(f=>f.feet[side==='L'?0:1])
    result[side]={lockedFrames:feet.filter(f=>f.locked).length,airFrames:feet.filter(f=>f.air).length,
      plantedFrames:feet.filter(f=>f.planted).length,maxSlip:Math.max(...feet.map(f=>f.slip)),
      maxTravel:Math.max(...feet.map(f=>f.travel))}
  }
  return result
}
async function run(program,args,cwd=current){
  return await new Promise((resolve,reject)=>{
    const child=spawn(program,args,{cwd,stdio:['ignore','pipe','pipe']})
    let stdout='',stderr=''
    child.stdout.on('data',chunk=>{stdout+=chunk})
    child.stderr.on('data',chunk=>{stderr+=chunk})
    child.on('error',reject)
    child.on('close',code=>code===0?resolve({stdout,stderr}):
      reject(new Error(program+' exited '+code+'\n'+stderr.slice(-4000))))
  })
}
async function serverFor(payload){
  const paths={
    '/':['text/html; charset=utf-8',join(here,'reaction-reel.html')],
    '/render.js':['text/javascript; charset=utf-8',join(here,'reaction-reel-browser.js')],
    '/three.js':['text/javascript; charset=utf-8',join(current,'node_modules/three/build/three.module.js')],
    '/three.core.js':['text/javascript; charset=utf-8',join(current,'node_modules/three/build/three.core.js')],
  }
  const data=Buffer.from(JSON.stringify(payload))
  const server=createServer(async(req,res)=>{
    try{
      if(req.url==='/data.json'){
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
        res.end(data)
      }else if(paths[req.url]){
        const [mime,path]=paths[req.url]
        res.writeHead(200,{'Content-Type':mime})
        res.end(await readFile(path))
      }else{res.writeHead(404);res.end()}
    }catch(error){res.writeHead(500);res.end(String(error))}
  })
  await new Promise((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',done)})
  return {server,url:'http://127.0.0.1:'+server.address().port+'/'}
}
async function renderFilm(payload){
  for(const phase of ['full','lower'])await mkdir(join(out,phase))
  const {server,url}=await serverFor(payload)
  let browser
  const qa={maxAnkle:0,maxFootMatrix:0,maxJointMatrix:0,checked:0}
  const matrixChecks=[]
  const pageErrors=[]
  const browserMessages=[]
  try{
    browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader']})
    const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,
      reducedMotion:'reduce',colorScheme:'dark'})
    const page=await context.newPage()
    page.on('pageerror',e=>pageErrors.push(String(e)))
    page.on('console',m=>browserMessages.push(m.type()+': '+m.text()))
    page.on('requestfailed',r=>browserMessages.push('request failed: '+r.url()+' '+r.failure()?.errorText))
    page.on('response',r=>{if(r.status()>=400)browserMessages.push('HTTP '+r.status()+' '+r.url())})
    await page.goto(url,{waitUntil:'load'})
    try{
      await page.waitForFunction(()=>window.reelReady||window.reelError,null,{timeout:15000})
    }catch(error){
      throw new Error('renderer initialization: '+error+'\npage errors: '+JSON.stringify(pageErrors)+
        '\nbrowser messages: '+JSON.stringify(browserMessages))
    }
    const ready=await page.evaluate(()=>({ready:window.reelReady,error:window.reelError}))
    if(ready.error)throw new Error(ready.error)
    assert.ok(ready.ready.webgl.includes('WebGL 2.0'),'not WebGL2')
    assert.deepEqual(ready.ready.modelType,['SkinnedMesh','SkinnedMesh'])
    assert.equal(ready.ready.frames,90)
    for(const phase of ['full','lower']){
      for(let i=0;i<90;i++){
        const result=await page.evaluate(({phase,i})=>window.reel.render(phase,i),{phase,i})
        assert.equal(result.tick,484+i)
        for(const side of result.qa){
          qa.maxAnkle=Math.max(qa.maxAnkle,side.ankle)
          qa.maxFootMatrix=Math.max(qa.maxFootMatrix,side.matrix)
          qa.maxJointMatrix=Math.max(qa.maxJointMatrix,side.allJoints)
        }
        qa.checked+=2
        matrixChecks.push({phase,index:i,tick:result.tick,origin:result.qa[0],afterlight:result.qa[1]})
        assert.ok(qa.maxAnkle<1e-5&&qa.maxFootMatrix<1e-5&&qa.maxJointMatrix<1e-5,
          'ObjectLoader joint replay diverged at '+phase+' '+i+': '+JSON.stringify(qa))
        await page.screenshot({path:join(out,phase,String(i).padStart(4,'0')+'.png'),
          animations:'disabled',caret:'hide'})
        if(i===0||i===35||i===89)console.log('render',phase,i,'tick',result.tick)
      }
    }
    assert.deepEqual(pageErrors,[])
    await writeFile(join(out,'matrix-checks.json'),JSON.stringify(matrixChecks))
    return {...qa,backend:ready.ready.webgl,modelType:ready.ready.modelType,
      chromiumVersion:browser.version(),physicalDevice:false,
      checksFile:'matrix-checks.json',checksSha256:await shaFile(join(out,'matrix-checks.json'))}
  }finally{
    if(browser)await browser.close()
    await new Promise(done=>server.close(done))
  }
}
async function encode(){
  const filter='[0:v]setpts=PTS-STARTPTS[a];[1:v]setpts=PTS-STARTPTS[b];'+
    '[a][b]concat=n=2:v=1:a=0,fps=60,format=yuv420p[v]'
  const video=join(out,'reaction-reel.mp4')
  await run('ffmpeg',['-hide_banner','-loglevel','error','-y','-filter_complex_threads','2',
    '-framerate','60','-start_number','0','-i',join(out,'full/%04d.png'),
    '-framerate','15','-start_number','0','-i',join(out,'lower/%04d.png'),
    '-filter_complex',filter,'-map','[v]','-an','-c:v','libx264','-preset','veryfast',
    '-crf','19','-threads','2','-movflags','+faststart',video])
  const {stdout}=await run('ffprobe',['-v','error','-show_entries',
    'stream=codec_name,codec_type,width,height,nb_frames,r_frame_rate:format=duration',
    '-of','json',video])
  const probe=JSON.parse(stdout)
  const stream=probe.streams.find(s=>s.codec_type==='video')
  assert.equal(stream.codec_name,'h264')
  assert.deepEqual([stream.width,stream.height],[1280,720])
  assert.ok(!probe.streams.some(s=>s.codec_type==='audio'))
  assert.equal(Number(stream.nb_frames),450)
  return {file:video,sha256:await shaFile(video),bytes:(await stat(video)).size,
    duration:Number(probe.format.duration),frames:Number(stream.nb_frames),codec:'H.264',
    audio:false,threads:2}
}
async function main(){
  await stat(join(current,'tests/resident-impact-run.mjs'))
  await stat(join(baseline,'tests/resident-impact-run.mjs'))
  await mkdir(out,{recursive:true})
  assert.equal((await readdir(out)).length,0,'OUT must be a fresh empty directory')
  console.log('capture origin')
  const origin=await capture(baseline,'origin')
  console.log('capture afterlight')
  const afterlight=await capture(current,'afterlight')
  compareRuns(origin,afterlight)
  const center=[
    (Math.min(...origin.frames.map(f=>f.actor.x))+Math.max(...origin.frames.map(f=>f.actor.x)))/2,
    origin.frames[0].actor.y,origin.frames[0].actor.z,
  ]
  const payload={meta:{settings,center,ground:origin.frames[0].actor.y,
    labels:{origin:basename(baseline),afterlight:basename(current)}},
    origin:{model:origin.model,frames:origin.frames},
    afterlight:{model:afterlight.model,frames:afterlight.frames}}
  await writeFile(join(out,'origin-model.json'),JSON.stringify(origin.model))
  await writeFile(join(out,'afterlight-model.json'),JSON.stringify(afterlight.model))
  await writeFile(join(out,'pose-trace.json'),JSON.stringify({
    meta:payload.meta,origin:{frames:origin.frames,result:origin.result},
    afterlight:{frames:afterlight.frames,result:afterlight.result}}))
  await writeFile(join(out,'source-hashes.json'),JSON.stringify({
    origin:origin.source,afterlight:afterlight.source,assetFingerprint:origin.assets}))
  console.log('render Chromium WebGL2')
  const replay=await renderFilm(payload)
  console.log('encode H.264')
  const video=await encode()
  const representatives={}
  for(const [name,phase,index] of [
    ['full-before','full',0],['full-hit','full',35],['full-response','full',45],['full-after','full',89],
    ['lower-before','lower',0],['lower-hit','lower',35],['lower-response','lower',45],['lower-after','lower',89]]){
    const file=name+'.png'
    await copyFile(join(out,phase,String(index).padStart(4,'0')+'.png'),join(out,file))
    representatives[name]={file,sha256:await shaFile(join(out,file)),tick:484+index}
  }
  const report={
    physicalDevice:false,releaseCredit:0,method:'real pickup-to-throw replay; 90 source frames at 60 Hz; one Chromium WebGL2 ObjectLoader; same camera, floor, light and shadow; no game injection or geometry distortion',
    limits:'The sole locked/air state is a ground-contact proxy, not measured force. Browser rendering and video capture are not phone or performance acceptance.',
    source:{origin:baseline,afterlight:current,originSha256:origin.source.sha256,
      afterlightSha256:afterlight.source.sha256,assetSha256:origin.assets.sha256},
    event:{origin:origin.result,afterlight:afterlight.result,frameRange:[484,573],
      hit:519,continuousFrames:90,matchingWorldPositionAction:true},
    tread:{origin:treadSummary(origin.frames),afterlight:treadSummary(afterlight.frames)},
    replay,video,representatives,
    trace:{file:'pose-trace.json',sha256:await shaFile(join(out,'pose-trace.json'))},
    models:{
      origin:{file:'origin-model.json',sha256:await shaFile(join(out,'origin-model.json'))},
      afterlight:{file:'afterlight-model.json',sha256:await shaFile(join(out,'afterlight-model.json'))},
    },
    sourceHashes:{file:'source-hashes.json',sha256:await shaFile(join(out,'source-hashes.json'))},
  }
  await writeFile(join(out,'qa.json'),JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify({out,video:report.video,ankleMax:replay.maxAnkle,
    matrixMax:replay.maxFootMatrix,hit:report.event.hit,frames:report.event.continuousFrames}))
}
await main()
