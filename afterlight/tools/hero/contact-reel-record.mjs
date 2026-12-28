// Run at the newer afterlight root. Both selected checkouts must be trusted.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdir,readFile,readdir,realpath,writeFile} from 'node:fs/promises'
import {join,resolve,dirname,basename,relative,isAbsolute} from 'node:path'
import {contactSequence} from './contact-reel-view.mjs'

const args=process.argv.slice(2),check=args[0]==='--check'
if(check)args.shift()
assert.equal(args.length,check?2:3,'Use --check BEFORE AFTER or BEFORE AFTER NEW_OUTPUT_UNDER_TMPDIR')
const [previous,current,destination]=args
const roots=await Promise.all([previous,current].map(p=>realpath(p)))
assert.notEqual(...roots,'Expected two different game roots')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=async file=>sha(await readFile(file))
const shared=['public/assets/long.glb','public/assets/cuts.glb','src/sim/physics.ts','src/sim/walk.ts',
 'src/life/encounters-pose.ts','node_modules/three/package.json','node_modules/@dimforge/rapier3d-compat/package.json']
async function fingerprint(root){
 const files=[...shared,'src/life/encounters.ts','src/life/duel-turns.ts','package-lock.json']
 for(const file of (await readdir(join(root,'src/actors'))).sort())if(file.endsWith('.ts'))files.push('src/actors/'+file)
 return Object.fromEntries(await Promise.all(files.map(async file=>[file,await digest(join(root,file))])))
}
const sources=await Promise.all(roots.map(fingerprint))
for(const file of shared)assert.equal(sources[0][file],sources[1][file],'Different shared input '+file)
for(const stem of ['kick','defence'])assert.ok(sources[1]['src/actors/'+stem+'-keys.ts'],'Missing '+stem+' keys')
const width=640,height=640,ticks=300,hz=60
const common=await readFile(new URL('./action-reel/view.mjs',import.meta.url),'utf8')
const api='{T,GLTFLoader,fitLead,baseLook,proportions,Walker,Physics,createEncounters,createEncounterPose,createNpcEncounterPose,createPerson,strikeProbe,stage,shoeTrace,projection,round}'
// Append a separate entry point to the unmodified action-reel virtual module.
// Its game imports resolve against each checkout, never against the other side.
const source=common+'\n'+contactSequence.toString()+'\nconst runContact=contactSequence.bind(null,'+api+')'+
 '\nif(typeof window!=="undefined")window.runContact=runContact\n'
const tool={runner:await digest(new URL(import.meta.url)),view:await digest(new URL('./contact-reel-view.mjs',import.meta.url)),
 studio:sha(common),virtual:sha(source)}
const json=data=>JSON.stringify(data,null,2)+'\n'
const write=(path,data)=>writeFile(path,json(data),{flag:'wx'})

// The CPU preflight preserves GLB vertices, weights and bones. Only the browser
// decodes the images and renders the dressed actor with the original textures.
async function geometry(name,loader){
 const {readFile}=await import('node:fs/promises')
 const raw=await readFile('public/assets/'+name),len=raw.readUInt32LE(12)
 const doc=JSON.parse(raw.subarray(20,20+len))
 for(const mesh of doc.meshes)for(const p of mesh.primitives)delete p.material
 delete doc.images;delete doc.textures;delete doc.materials
 const meta=Buffer.from(JSON.stringify(doc)),padded=(meta.length+3)&~3
 const rebuilt=Buffer.alloc(raw.length+padded-len,32)
 raw.copy(rebuilt,0,0,20);meta.copy(rebuilt,20);raw.copy(rebuilt,20+padded,20+len)
 rebuilt.writeUInt32LE(rebuilt.length,8);rebuilt.writeUInt32LE(padded,12)
 return loader.parseAsync(rebuilt.buffer,'')
}
function simulate(cwd,config){
 const input=source+geometry.toString()+'\nprocess.stdout.write(JSON.stringify(await runContact('+JSON.stringify(config)+',geometry)))'
 return JSON.parse(execFileSync(process.execPath,['--input-type=module','-'],{cwd,input,maxBuffer:8*1024*1024}))
}
const distance=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]))
function inspect({rows,shape,backend}){
 assert.equal(backend,check?'geometry':'WebGL2')
 assert.deepEqual(shape,[52,21,1]);assert.equal(rows.length,ticks)
 const events=rows.filter(r=>r.impact)
 assert.deepEqual(events.map(r=>[r.i,r.action,r.targetHp,r.canCounter]),[
  [120,'kick',38,false],[166,'guard',38,true],[256,'dodge',38,true]])
 const [hit,block,slip]=events
 const free=rows.filter(r=>r.action==='kick'&&r.stage==='active'&&!r.aimed)
 assert.deepEqual(free.map(r=>r.i),[32,33,34,35,36,37])
 assert.ok(free.every(r=>!r.impact&&r.kick?.gap===null&&r.kick.vertices>0&&Number.isFinite(r.pair?.gap)&&r.pair.gap>.4))
 assert.ok(hit.aimed&&hit.damage===22&&hit.kick.target==='torso'&&hit.marked)
 assert.ok(Number.isFinite(hit.kick.gap)&&hit.kick.gap<.012)
 assert.ok(Math.abs(hit.kick.gap-hit.pair.gap)<1e-7)
 assert.ok(Math.abs(hit.pair.gap-distance(hit.pair.sole,hit.pair.torso))<1e-7)
 assert.ok(block.replySurface?.target==='arms'&&Number.isFinite(block.replySurface.gap)&&block.replySurface.gap<.025)
 assert.ok(slip.replySurface?.target==='shirt'&&Number.isFinite(slip.replySurface.gap)&&slip.replySurface.gap>.01)
 assert.ok(Math.abs(hit.z-.88)<.001)
 for(const [i,r] of rows.entries()){
  assert.equal(r.i,i);assert.equal(r.hp,100)
  assert.deepEqual(r.npc,[0,0,2.32])
  assert.ok([r.x,r.y,r.z,r.yaw,r.speed,r.phase,r.L.soleMm,r.R.soleMm,...r.head,...r.chest,...r.wrists,
   ...r.ankle,...r.camera,...r.margin,...r.opponent].every(Number.isFinite),'Invalid transform '+i)
  if(i)assert.ok(Math.hypot(r.x-rows[i-1].x,r.y-rows[i-1].y,r.z-rows[i-1].z)<.038,'Root moved too far '+i)
 }
 const minMargin=Math.min(...rows.flatMap(r=>[...r.margin,...r.opponent]))
 assert.ok(minMargin>.022)
 const miss=free.reduce((a,b)=>a.pair.gap<b.pair.gap?a:b)
 return {minMargin,free:free.map(r=>r.i),nearestMiss:{tick:miss.i,...miss.pair},approachMetres:hit.z,hit:{tick:hit.i,damage:hit.damage,hp:hit.targetHp,...hit.pair},
  block:{tick:block.i,armGap:block.replySurface.gap},slip:{tick:slip.i,shirtGap:slip.replySurface.gap},playerHp:rows.at(-1).hp}
}
function compare(a,b){
 const path=rows=>rows.map(({i,keys,x,y,z,yaw,speed,npc,npcYaw,action,stage,phase,reply,replyStage,
  aimed,impact,canCounter,hp,targetHp,damage,camera})=>
  [i,keys,x,y,z,yaw,speed,npc,npcYaw,action,stage,phase,reply,replyStage,aimed,impact,canCounter,hp,targetHp,damage,camera])
 assert.deepEqual(path(a),path(b),'Inputs, camera, world path or game events differ')
 const changes={}
 for(const [name,from,to,joint] of [['free',15,58,'ankle'],['aimed',103,146,'ankle'],['guard',149,184,'wrists'],['dodge',245,276,'head']]){
  const offsets=a.slice(from,to).map((r,j)=>{
   const x=r[joint],y=b[from+j][joint]
   return joint==='wrists'?Math.max(distance(x.slice(0,3),y.slice(0,3)),distance(x.slice(3),y.slice(3))):distance(x,y)
  })
  const changed=offsets.filter(n=>n>.01).length
  assert.ok(changed>=8&&Math.max(...offsets)>.04,'Missing visible change in '+name)
  changes[name]={joint,changed,peakMetres:Math.max(...offsets)}
 }
 return {changes,timeline:sha(JSON.stringify(path(a)))}
}

async function capture(browser,root,dir,config){
 const {createServer}=await import('vite')
 const cacheDir=join(dir,'cache'),frames=join(dir,'frames'),virtual=join(root,'__contact_reel__.mjs')
 await mkdir(frames)
 const server=await createServer({root,configFile:false,envFile:false,cacheDir,logLevel:'error',
  optimizeDeps:{noDiscovery:true,include:['three','three/examples/jsm/loaders/GLTFLoader.js','@dimforge/rapier3d-compat']},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
   fs:{strict:true,allow:[root,await realpath(join(root,'node_modules')),cacheDir]}},
  plugins:[{name:'contact-reel',
   resolveId(id){if(id==='/__contact_reel__.mjs')return virtual},
   load(id){if(id===virtual)return source},
   configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/')return next()
    res.setHeader('Content-Type','text/html; charset=utf-8')
    res.end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="/__contact_reel__.mjs"></script>')
   })}
  }]})
 let page
 const errors=[],images=[]
 try{
  await server.listen()
  const base='http://127.0.0.1:'+server.httpServer.address().port
  page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
  await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort())
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.exposeFunction('saveFrame',async(tick,png)=>{
   assert.equal(tick,images.length)
   const image=Buffer.from(png,'base64')
   assert.equal(image.readUInt32BE(16),width);assert.equal(image.readUInt32BE(20),height)
   await writeFile(join(frames,String(tick).padStart(4,'0')+'.png'),image,{flag:'wx'})
   images.push(sha(image))
  })
  await page.goto(base+'/')
  await page.waitForFunction(()=>typeof window.runContact==='function',null,{timeout:30000})
  const result=await page.evaluate(config=>window.runContact(config),config)
  assert.deepEqual(errors,[]);assert.equal(images.length,ticks)
  result.rows.forEach((r,i)=>r.image=images[i])
  return result
 }finally{
  try{await page?.close()}finally{await server.close()}
  if(errors.length)console.error(errors)
 }
}

const ffmpeg=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-n',
 '-filter_threads','2','-filter_complex_threads','2',...args],{stdio:'inherit'})
async function encode(dir){
 const movie=join(dir,'reel.mp4'),sheet=join(dir,'sheet.png')
 const inputs=['before','after'].flatMap(side=>['-framerate',String(hz),'-threads','2','-i',join(dir,side,'frames','%04d.png')])
 ffmpeg(...inputs,'-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]','-an',
  '-c:v','libx264','-threads','2','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',movie)
 const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
  'stream=codec_type,codec_name,width,height,avg_frame_rate,duration,nb_frames','-of','json',movie]))
 assert.equal(streams.length,1)
 const s=streams[0]
 assert.deepEqual([s.codec_type,s.codec_name,s.width,s.height,s.avg_frame_rate,+s.nb_frames,+s.duration],
  ['video','h264',2*width,height,hz+'/1',ticks,ticks/hz])
 const sheetTicks=[25,32,46,84,116,120,134,158,166,174,251,256]
 const select=sheetTicks.map(i=>'eq(n\\,'+i+')').join('+')
 ffmpeg('-threads','2','-i',movie,'-vf','select='+select+',scale=640:-2:flags=lanczos,tile=2x6:padding=4:color=0x10222c',
  '-frames:v','1','-threads','2',sheet)
 return {movie:await digest(movie),sheet:await digest(sheet),sheetTicks,stream:s}
}

let out,browser
if(!check){
 const tmp=await realpath(process.env.TMPDIR)
 out=join(await realpath(dirname(resolve(destination))),basename(resolve(destination)))
 const local=relative(tmp,out)
 assert.ok(local&&!isAbsolute(local)&&!local.startsWith('..'),'Evidence must stay under TMPDIR')
 await mkdir(out)
 const {chromium}=await import('playwright')
 browser=await chromium.launch({channel:'chromium'})
}
const panels=[],traces=[]
try{
 for(const [i,root] of roots.entries()){
  const config={width,height,label:i?'動捕版':'調整前'}
  const dir=out&&join(out,i?'after':'before')
  if(dir)await mkdir(dir)
  const result=check?simulate(root,config):await capture(browser,root,dir,config)
  const panel={...config,shape:result.shape,look:result.look,backend:result.backend,
   metrics:inspect(result),sources:sources[i]}
  if(dir){
   await write(join(dir,'trace.json'),result.rows)
   panel.trace=await digest(join(dir,'trace.json'))
  }
  panels.push(panel);traces.push(result.rows)
 }
}finally{await browser?.close()}
for(const [i,root] of roots.entries())assert.deepEqual(await fingerprint(root),sources[i],'Game source changed')
assert.deepEqual(panels[0].look,panels[1].look)
const report={mode:check?'check':'comparison',physicalDevice:false,browser:browser?.version(),tool,
 physicsHz:hz,ticks,preRollTicks:60,panels,...compare(...traces)}
if(out){
 Object.assign(report,await encode(out))
 await write(join(out,'report.json'),report)
}
console.log(JSON.stringify(report))
