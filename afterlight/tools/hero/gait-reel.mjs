// From afterlight, with TMPDIR on the external SSD, in new evidence directories:
// node tools/hero/gait-reel.mjs "$TMPDIR/walk-before" 舊版 /path/to/baseline/afterlight
// node tools/hero/gait-reel.mjs "$TMPDIR/walk-after" 新版 /path/to/revision/afterlight
// node tools/hero/gait-reel.mjs --compare "$TMPDIR/walk-pair" "$TMPDIR/walk-before" "$TMPDIR/walk-after"
// --smoke before OUT captures only two inspection frames per second, at low resolution.
import assert from 'node:assert/strict'
import {readFile,realpath,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve,relative,dirname,basename,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {brakingRoute,inspectPivots,inspectStops,pivotRoute} from './pivot-route.mjs'

const args=process.argv.slice(2),mode=args[0]?.startsWith('--')?args.shift():''
assert.ok(['','--smoke','--compare'].includes(mode))
const [destination,option,source]=args
assert.ok(destination&&args.length<=3,'Expected NEW_DIRECTORY [LABEL] [AFTERLIGHT_ROOT]')
const smoke=mode==='--smoke',pair=mode==='--compare'
const tmp=await realpath(process.env.TMPDIR)
const out=join(await realpath(dirname(resolve(destination))),basename(resolve(destination)))
const local=relative(tmp,out)
assert.ok(local&&!isAbsolute(local)&&!local.startsWith('..'),'Evidence must stay under TMPDIR')
const width=smoke?270:540,height=smoke?360:720,fps=smoke?2:30
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=async file=>sha(await readFile(file))
const tool=new URL('./gait-reel-view.mjs',import.meta.url)
const pivot=process.env.PIVOT==='1',brake=process.env.PIVOT==='brake'
const route=await digest(new URL('./pivot-route.mjs',import.meta.url))
const runner=await digest(new URL(import.meta.url)),view=await digest(tool)
const assets=['public/assets/long.glb','public/assets/cuts.glb']
const code=['src/sim/physics.ts','src/sim/walk.ts','src/actors/lead.ts','src/actors/person.ts','src/actors/humanoid.ts',
  'src/actors/locomotion.ts','src/actors/appearance.ts','src/actors/body.ts','src/actors/sculpt.ts','src/actors/ink.ts',
  'src/actors/foot-clearance.ts','src/actors/tread-contact.ts','src/actors/gait-reference.ts',
  'src/actors/recorded-stride.ts','src/actors/stride-keys.ts']
const fingerprints=async root=>{
  const files=[...assets,...code]
  if((await readFile(join(root,'src/actors/locomotion.ts'),'utf8')).includes('./travel.ts'))
    files.push('src/actors/travel.ts','src/actors/travel-keys.ts')
  if(files.includes('src/actors/travel.ts')&&(await readFile(join(root,'src/actors/travel.ts'),'utf8')).includes('./travel-animations.ts'))
    files.push('src/actors/travel-animations.ts')
  if((await readFile(join(root,'src/actors/locomotion.ts'),'utf8')).includes('./travel-run.ts'))
    files.push('src/actors/travel-run.ts')
  if((await readFile(join(root,'src/actors/person.ts'),'utf8')).includes('./jump.ts'))
    files.push('src/actors/jump.ts','src/actors/jump-keys.ts')
  return Object.fromEntries(await Promise.all(files.map(async name=>[name,await digest(join(root,name))])))
}
const readJSON=async file=>JSON.parse(await readFile(file,'utf8'))
const save=async(name,payload)=>writeFile(join(out,name),JSON.stringify(payload,null,2)+'\n',{flag:'wx'})
const ffmpeg=(...argv)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-n','-filter_threads','2','-filter_complex_threads','2',...argv],{stdio:'inherit'})
const probe=(path,w,h,rate)=>{
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=codec_type,codec_name,width,height,avg_frame_rate,duration,nb_frames','-of','json',path]))
  assert.equal(streams.length,1,'Expected silent video only')
  const s=streams[0]
  assert.equal(s.codec_type,'video');assert.equal(s.codec_name,'h264')
  assert.deepEqual([s.width,s.height,s.avg_frame_rate,+s.nb_frames,+s.duration],[w,h,rate+'/1',rate*10,10])
  return s
}
function encode(...argv){
  ffmpeg(...argv,'-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','16','-pix_fmt','yuv420p',
    '-movflags','+faststart',join(out,'reel.mp4'))
}
async function finish(info,w,h,rate){
  const stream=probe(join(out,'reel.mp4'),w,h,rate)
  const times=brake?[42,54,62,216,230,238,378,392,516,528]:
    pivot?[72,84,94,222,236,248,372,386,522,536]:[30,90,180,240,300,360,420,456,510,582]
  const ticks=times.map(n=>Math.round(n*rate/60)*60/rate)
  const select=ticks.map(n=>'eq(n\\,'+n*rate/60+')').join('+')
  const cols=pair?2:5,rows=ticks.length/cols
  ffmpeg('-threads','2','-i',join(out,'reel.mp4'),'-vf',
    'select='+select+',scale='+(pair?648:270)+':-2:flags=lanczos,tile='+cols+'x'+rows+':padding=4:color=0x10222c',
    '-frames:v','1','-threads','2',join(out,'sheet.png'))
  const movie=await digest(join(out,'reel.mp4')),sheet=await digest(join(out,'sheet.png'))
  const summary={format:1,runner,view,route,pivot,brake,...info,stream,movie,sheet,sheetTicks:ticks,physicalDevice:false}
  await save('report.json',summary)
  console.log(JSON.stringify({mode:info.mode,stream,movie,sheet,metrics:info.metrics}))
}
async function compare(){
  assert.ok(option&&source,'Expected --compare OUTPUT OLD NEW')
  const dirs=await Promise.all([option,source].map(x=>realpath(x)))
  const pairInfo=[]
  for(const dir of dirs){
    const r=await readJSON(join(dir,'report.json'))
    assert.equal(r.mode,'full');assert.equal(r.runner,runner);assert.equal(r.view,view)
    assert.equal(r.route,route);assert.equal(r.pivot,pivot);assert.equal(r.brake,brake)
    assert.equal(r.movie,await digest(join(dir,'reel.mp4')))
    assert.equal(r.trace,await digest(join(dir,'trace.json')))
    probe(join(dir,'reel.mp4'),width,height,fps)
    pairInfo.push(r)
  }
  const [a,b]=pairInfo
  for(const k of ['look','shape','cuts','input','timeline','backend','browser'])assert.deepEqual(a[k],b[k],'Unmatched '+k)
  for(const k of assets)assert.equal(a.sources[k],b.sources[k],'Different character asset')
  assert.notEqual(a.label,b.label,'Label both versions distinctly')
  await mkdir(out)
  encode('-threads','2','-i',join(dirs[0],'reel.mp4'),'-threads','2','-i',join(dirs[1],'reel.mp4'),
    '-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]')
  await finish({mode:'comparison',input:a.input,timeline:a.timeline,panels:await Promise.all(pairInfo.map(async(r,i)=>({
    label:r.label,report:await digest(join(dirs[i],'report.json')),movie:r.movie,metrics:r.metrics})))},2*width,height,fps)
}
function inspect(rows,frames,cuts){
  assert.equal(rows.length,600);assert.equal(frames.length,10*fps)
  const cycles=[]
  for(const shot of [0,1,2,4,5,6]){
    const block=rows.filter(r=>r.shot===shot),action=shot<3?'walk':'run'
    assert.ok(block.length&&block.every(r=>r.action===action),'Wrong locomotion in '+cuts[shot][2])
    let turns=0
    for(let j=1;j<block.length;j++){
      const d=block[j].phase-block[j-1].phase
      assert.ok(d>=0||d<-.5,'Reverse cycle')
      turns+=d<0?1+d:d
    }
    assert.ok(turns>=1,'Incomplete '+cuts[shot][2]+' cycle')
    cycles.push({shot,turns:+turns.toFixed(3)})
  }
  assert.ok(rows[468].action==='idle'&&rows[540].action==='run'&&rows.at(-1).action==='idle'&&rows.at(-1).yaw>1.45)
  const metrics={cycles,margins:['horizontal','vertical'].map((axis,i)=>[axis,Math.min(...frames.map(f=>f.margin[i]))])}
  for(const side of ['L','R']){
    const points=rows.map(r=>r[side])
    assert.ok(points.every(p=>[p.kneeMm,p.soleMm,p.ankleMm].every(Number.isFinite)))
    const slip=points.map((p,i)=>({i,v:p.slipMm})).filter(p=>p.v!==null).sort((a,b)=>a.v-b.v)
    assert.ok(slip.length>30,'Missing ground contacts')
    const locked=slip.filter(({i})=>points[i].planted&&points[i-1]?.planted)
    assert.ok(locked.length>30,'Missing planted pairs')
    metrics[side]={plantedPairs:locked.length,worstPlantedSlip:locked.at(-1),minSoleMm:Math.min(...points.map(p=>p.soleMm)),minKneeOutMm:Math.min(...points.map(p=>p.kneeMm)),
      contactPairs:slip.length,slip95Mm:slip[Math.floor(slip.length*.95)].v,worstSlip:slip.at(-1)}
  }
  return metrics
}
async function render(){
  const root=await realpath(source??process.cwd()),label=option??(smoke?'抽幀預覽':'步態測試')
  assert.match(label,/^[\p{Letter}\p{Number} _.-]{1,10}$/u)
  const sources=await fingerprints(root),module=await readFile(tool,'utf8')
  await mkdir(out);await mkdir(join(out,'frames'))
  const virtual=join(root,'__gait_reel__.mjs')
  const server=await createServer({root,configFile:false,envFile:false,cacheDir:join(out,'vite-cache'),logLevel:'error',
    optimizeDeps:{noDiscovery:true,include:['three','three/examples/jsm/loaders/GLTFLoader.js','@dimforge/rapier3d-compat']},
    server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{strict:true,allow:[root,await realpath(join(root,'node_modules')),join(out,'vite-cache')]}},
    plugins:[{name:'local-gait-reel',
      resolveId(id){if(id==='/__gait_reel__.mjs')return virtual},
      load(id){if(id===virtual)return module},
      configureServer(s){s.middlewares.use((req,res,next)=>{
        if(req.url!=='/')return next()
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="/__gait_reel__.mjs"></script>')
      })}
    }]})
  let browser,version,result,count=0
  const errors=[],frames=[]
  try{
    await server.listen()
    const base='http://127.0.0.1:'+server.httpServer.address().port
    browser=await chromium.launch({channel:'chromium'})
    version=browser.version()
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
    await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort())
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
    await page.exposeFunction('saveGaitFrame',async(tick,png)=>{
      assert.equal(tick,count*(60/fps))
      const bytes=Buffer.from(png,'base64')
      assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),height)
      await writeFile(join(out,'frames',String(count).padStart(4,'0')+'.png'),bytes,{flag:'wx'})
      frames.push(sha(bytes));count++
    })
    await page.goto(base+'/')
    await page.waitForFunction(()=>typeof window.recordGait==='function',null,{timeout:30000})
    result=await page.evaluate(config=>window.recordGait(config),{width,height,fps,smoke,label,route:brake?brakingRoute:pivot?pivotRoute:null})
  }finally{await browser?.close();await server.close()}
  assert.deepEqual(errors,[]);assert.equal(count,10*fps)
  assert.deepEqual(await fingerprints(root),sources,'Source changed during capture')
  const {rows,cuts,shape,look,backend}=result
  assert.equal(backend,'WebGL2');assert.deepEqual(shape,[52,21,1])
  const metrics=brake?{stops:inspectStops(rows)}:pivot?{pivots:inspectPivots(rows)}:inspect(rows,result.frames,cuts)
  const input=sha(JSON.stringify(rows.map(r=>[r.i,r.keys,r.shot])))
  const timeline=sha(JSON.stringify(result.frames.map(f=>[f.i,f.shot])))
  await save('trace.json',{rows,frames:result.frames.map((f,i)=>({...f,sha256:frames[i]}))})
  const trace=await digest(join(out,'trace.json'))
  encode('-framerate',String(fps),'-threads','2','-i',join(out,'frames','%04d.png'))
  await finish({mode:smoke?'smoke':'full',label,backend,browser:version,shape,look,sources,input,timeline,trace,
    cuts,physicsHz:60,preRollTicks:60,metrics,errors},width,height,fps)
}
if(pair)await compare()
else await render()
