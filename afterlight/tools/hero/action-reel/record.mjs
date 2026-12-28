// Run from afterlight. See README.md for --check and side-by-side capture.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,readFile,readdir,realpath,writeFile} from 'node:fs/promises'
import {basename,dirname,join,relative,resolve,isAbsolute} from 'node:path'

const args=process.argv.slice(2),check=args[0]==='--check'
if(check)args.shift()
const [action,previous,current,destination]=args
assert.ok(['jump','punch'].includes(action)&&args.length===(check?3:4),
  'Use --check ACTION BEFORE AFTER or ACTION BEFORE AFTER NEW_OUTPUT_UNDER_TMPDIR')
const roots=await Promise.all([previous,current].map(p=>realpath(p)))
assert.notEqual(...roots,'Expected two different checkouts')
const [width,height]=action==='jump'?[540,720]:[640,640]
const fps=30,labels=['調整前',action==='jump'?'三段跳躍':'三拳連擊']
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=async file=>sha(await readFile(file))
const source=await readFile(new URL('./view.mjs',import.meta.url),'utf8')
const runner=await digest(new URL(import.meta.url)),view=sha(source)
const shared=['public/assets/long.glb','public/assets/cuts.glb','src/sim/physics.ts','src/sim/walk.ts']
async function fingerprints(root){
  const files=[...shared,'package-lock.json','src/life/encounters.ts','src/life/encounters-pose.ts',
    'node_modules/three/package.json','node_modules/@dimforge/rapier3d-compat/package.json']
  const actors=await readdir(join(root,'src/actors'))
  for(const file of actors.sort())if(file.endsWith('.ts'))files.push('src/actors/'+file)
  return Object.fromEntries(await Promise.all(files.map(async file=>[file,await digest(join(root,file))])))
}
const hashes=await Promise.all(roots.map(fingerprints))
for(const file of shared)assert.equal(hashes[0][file],hashes[1][file],'Different character asset or physics '+file)
const hook=action==='jump'?'person':'strike-motion'
assert.notEqual(hashes[0]['src/actors/'+hook+'.ts'],hashes[1]['src/actors/'+hook+'.ts'],'Unchanged action hook')
assert.ok(hashes[1]['src/actors/'+action+'-keys.ts'],'Missing clip data in the second checkout')

// Node has no browser image decoder. Preserve the GLB binary (rig, weights,
// motion and vertices) and skip image bindings only in the geometry check.
async function geometry(name,loader){
  const {readFile}=await import('node:fs/promises')
  const raw=await readFile('public/assets/'+name),len=raw.readUInt32LE(12)
  const json=JSON.parse(raw.subarray(20,20+len))
  for(const mesh of json.meshes)for(const p of mesh.primitives)delete p.material
  delete json.images;delete json.textures;delete json.materials
  const meta=Buffer.from(JSON.stringify(json)),padded=(meta.length+3)&~3
  const rebuilt=Buffer.alloc(raw.length+padded-len,32)
  raw.copy(rebuilt,0,0,20);meta.copy(rebuilt,20);raw.copy(rebuilt,20+padded,20+len)
  rebuilt.writeUInt32LE(rebuilt.length,8);rebuilt.writeUInt32LE(padded,12)
  return loader.parseAsync(rebuilt.buffer,'')
}

function simulate(root,config){
  // The virtual module runs at the checkout root in both Node and Vite.
  const input=source+'\n'+geometry.toString()+'\nprocess.stdout.write(JSON.stringify(await record('+
    JSON.stringify(config)+',geometry)))'
  const raw=execFileSync(process.execPath,['--input-type=module','-'],{cwd:root,input,maxBuffer:8*1024*1024})
  return JSON.parse(raw)
}

function inspect({rows,frames,cuts,shape,backend}){
  assert.equal(backend,check?'geometry':'WebGL2')
  assert.deepEqual(shape,[52,21,1])
  assert.equal(rows.length,600);assert.equal(frames.length,300)
  for(const [i,r] of rows.entries()){
    assert.equal(r.i,i)
    assert.ok(r.pose.length===18&&r.pose.every(Number.isFinite),'Invalid bone transform')
    assert.ok([r.x,r.y,r.z,r.yaw,r.speed,r.phase,r.L.soleMm,r.R.soleMm].every(Number.isFinite))
  }
  for(const [i,f] of frames.entries())assert.equal(f.i,i*2)
  const margin=Math.min(...frames.flatMap(f=>[...f.margin,...(f.opponent??[])]))
  if(action==='jump'){
    const jumps=cuts.map((_,n)=>rows.filter(r=>r.shot===n&&r.action==='jump').length)
    assert.ok(jumps.length===6&&jumps.every(n=>n>=35&&n<=45))
    return {margin,jumps,highest:Math.max(...rows.map(r=>r.y)),lowest:Math.min(...rows.flatMap(r=>[r.L.soleMm,r.R.soleMm]))}
  }
  const hits=rows.filter(r=>r.hit)
  assert.equal(hits.length,15)
  for(const [i,row] of hits.entries()){
    assert.equal(row.i,Math.floor(i/5)*200+30+30*(i%5))
    assert.equal(row.hp,[46,32,18,4,0][i%5])
    assert.equal(row.hit.hand,['RightHand','LeftHand'][i%5%2])
    assert.equal(row.hit.bodyHook,i%5===2)
    assert.ok(Number.isFinite(row.hit.surface?.gap)&&row.hit.surface.gap<(i%5===0?.004:.012),'Missing or distant impact')
  }
  return {margin,hits:hits.map(r=>[r.i,r.hit.surface.gap]),worst:Math.max(...hits.map(r=>r.hit.surface.gap))}
}

const save=(file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
async function capture(root,dir,config){
  const {createServer}=await import('vite'),{chromium}=await import('playwright')
  const frameDir=join(dir,'frames'),cacheDir=join(dir,'vite-cache')
  await mkdir(frameDir)
  const virtual=join(root,'__action_reel__.mjs')
  const server=await createServer({root,configFile:false,envFile:false,cacheDir,logLevel:'error',
    optimizeDeps:{noDiscovery:true,include:['three','three/examples/jsm/loaders/GLTFLoader.js','@dimforge/rapier3d-compat']},
    server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
      fs:{strict:true,allow:[root,await realpath(join(root,'node_modules')),cacheDir]}},
    plugins:[{name:'local-action-reel',
      resolveId(id){if(id==='/__action_reel__.mjs')return virtual},
      load(id){if(id===virtual)return source},
      configureServer(s){s.middlewares.use((req,res,next)=>{
        if(req.url!=='/')return next()
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="/__action_reel__.mjs"></script>')
      })}
    }]})
  let browser
  const errors=[],frames=[]
  try{
    await server.listen()
    const base='http://127.0.0.1:'+server.httpServer.address().port
    browser=await chromium.launch({channel:'chromium'})
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
    await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.exposeFunction('saveFrame',async(tick,png)=>{
      assert.equal(tick,frames.length*2)
      const bytes=Buffer.from(png,'base64')
      assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),height)
      await writeFile(join(frameDir,String(frames.length).padStart(4,'0')+'.png'),bytes,{flag:'wx'})
      frames.push(sha(bytes))
    })
    await page.goto(base+'/')
    await page.waitForFunction(()=>typeof window.recordAction==='function',null,{timeout:30000})
    const result=await page.evaluate(config=>window.recordAction(config),config)
    assert.deepEqual(errors,[]);assert.equal(frames.length,300)
    result.frames.forEach((f,i)=>f.sha256=frames[i])
    return {...result,browser:browser.version()}
  }finally{
    try{await browser?.close()}finally{await server.close()}
    if(errors.length)console.error(errors)
  }
}

const ffmpeg=(...argv)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-n',
  '-filter_threads','2','-filter_complex_threads','2',...argv],{stdio:'inherit'})
async function encode(dir,pair){
  const movie=join(dir,'reel.mp4'),sheet=join(dir,'sheet.png')
  const input=pair?['-threads','2','-i',join(dir,'before','reel.mp4'),'-threads','2','-i',join(dir,'after','reel.mp4'),
    '-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]']:['-framerate',String(fps),'-threads','2','-i',join(dir,'frames','%04d.png')]
  ffmpeg(...input,'-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',movie)
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=codec_type,codec_name,width,height,avg_frame_rate,duration,nb_frames','-of','json',movie]))
  assert.equal(streams.length,1)
  const s=streams[0]
  assert.deepEqual([s.codec_type,s.codec_name,s.width,s.height,s.avg_frame_rate,+s.nb_frames,+s.duration],
    ['video','h264',pair?2*width:width,height,'30/1',300,10])
  const ticks=action==='jump'?[26,42,58,70,140,240,342,446,540,568]:[26,30,48,56,60,84,86,90,286,490]
  const select=ticks.map(n=>'eq(n\\,'+n/2+')').join('+')
  ffmpeg('-threads','2','-i',movie,'-vf','select='+select+',scale='+(pair?648:270)+':-2:flags=lanczos,tile='+
    (pair?'2x5':'5x2')+':padding=4:color=0x10222c','-frames:v','1','-threads','2',sheet)
  return {movie:await digest(movie),sheet:await digest(sheet),sheetTicks:ticks,stream:s}
}

let out
if(!check){
  const tmp=await realpath(process.env.TMPDIR)
  out=join(await realpath(dirname(resolve(destination))),basename(resolve(destination)))
  const local=relative(tmp,out)
  assert.ok(local&&!isAbsolute(local)&&!local.startsWith('..'),'Evidence must stay under TMPDIR')
  await mkdir(out)
}
const panels=[],traces=[]
for(const [i,root] of roots.entries()){
  const config={action,width,height,label:labels[i]}
  const dir=out&&join(out,i?'after':'before')
  if(dir)await mkdir(dir)
  const result=check?simulate(root,config):await capture(root,dir,config)
  const metrics=inspect(result)
  const {shape,backend,browser,look,cuts,rows,frames}=result
  const panel={label:config.label,shape,backend,browser,look,cuts,ticks:rows.length,frames:frames.length,metrics,sources:hashes[i],
    input:sha(JSON.stringify(rows.map(r=>[r.i,r.keys,r.shot]))),timeline:sha(JSON.stringify(frames.map(f=>[f.i,f.shot])))}
  panels.push(panel);traces.push(rows)
  if(dir){
    await save(join(dir,'trace.json'),{rows,frames})
    panel.trace=await digest(join(dir,'trace.json'))
    Object.assign(panel,await encode(dir,false))
  }
}
for(const [i,root] of roots.entries())assert.deepEqual(await fingerprints(root),hashes[i],'Source changed during capture')
for(const k of ['look','shape','cuts','input','timeline','backend','browser'])
  assert.deepEqual(panels[0][k],panels[1][k],'Unmatched '+k)
const path=rows=>rows.map(({i,x,y,z,yaw,speed,action,phase,hp})=>[i,x,y,z,yaw,speed,action,phase,hp])
assert.deepEqual(path(traces[0]),path(traces[1]),'World path, damage or phase differed')
const poseChanges=traces[0].filter((r,i)=>r.pose.some((v,j)=>Math.abs(v-traces[1][i].pose[j])>.001)).length
assert.ok(poseChanges>=100,'Insufficient visible changes in the two skeletons')
const report={mode:check?'check':'comparison',action,physicalDevice:false,runner,view,physicsHz:60,preRollTicks:60,poseChanges,panels}
if(out){
  for(const [i,dir] of ['before','after'].entries()){
    assert.equal(await digest(join(out,dir,'reel.mp4')),panels[i].movie)
    assert.equal(await digest(join(out,dir,'trace.json')),panels[i].trace)
  }
  Object.assign(report,await encode(out,true))
  await save(join(out,'report.json'),report)
}
console.log(JSON.stringify(report))
