// From afterlight: BUILD=<expected id> node tools/hero/locations-receipt.mjs STAGED_DIST LOG_PREFIX NEW_JSON
// Requires LOG_PREFIX-{launch-spawns,visit-resume}-{chromium,webkit}/report.json and original PNGs.
// Only the shared-link suite taps Continue. The 12-stop suite reads the saved title after reload.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstatSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [dist,prefix,out]=process.argv.slice(2)
assert.ok(dist&&prefix&&out&&process.argv.length===5,'Expected STAGED_DIST LOG_PREFIX NEW_JSON')
const {walks,regions,findWalk,entryPoint,journeyStart}=await import(pathToFileURL(resolve('src/world/walks.ts')))
const {duo}=await import(pathToFileURL(resolve('tools/hero/duo-sizes.mjs')))
const sha=b=>createHash('sha256').update(b).digest('hex')
const same=assert.deepEqual
function read(file){
  assert.ok(lstatSync(file).isFile(),'Expected regular file')
  return readFileSync(file)
}
const raw=read(join(dist,'version.json')),manifest=sha(raw),{build,...release}=JSON.parse(raw)
const {game,version,files}=release,assetCount=Object.keys(files).length
assert.equal(game,'GTAmo')
assert.match(version,/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/)
assert.match(build,/^[a-f0-9]{20}$/)
if(process.env.BUILD!==undefined)assert.equal(build,process.env.BUILD)
const sw=read(join(dist,'sw.js')),header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':manifest})+';\n'
assert.ok(sw.toString().startsWith(header),'Wrong worker build or asset map')
assert.equal(sha(JSON.stringify(release)+sw.toString().slice(header.length)).slice(0,20),build)
assert.ok(lstatSync(join(dist,'assets')).isDirectory())
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.ok(!['version.json','sw.js'].includes(name))
  assert.equal(sha(read(join(dist,name))),digest,name)
}
for(const name of ['index.html','macao.json.gz','ribbon.wasm','assets/macao-dusk.webp','assets/gtamo-skyline.webp','assets/gtamo-tc.woff2','assets/long.glb','manifest.webmanifest'])
  assert.ok(Object.hasOwn(files,name),name)
const app=JSON.parse(read(join(dist,'manifest.webmanifest')))
same([app.name,app.short_name,app.start_url,app.scope],[game,game,'./','./'])
const ids=walks.map(w=>w.id),ccm=findWalk('ccm'),shared=[findWalk('mgm'),entryPoint('presidente')]
same(ids,'roma xian alameda garden lotus play art ccm star arc wynn mgm'.split(' '))
same(regions,['皇朝街區','文化海濱','酒店區'])
same(regions.map(name=>walks.filter(w=>w.region===name).length),[4,4,4])
assert.ok(shared.every(Boolean)&&!findWalk('presidente'))
const sizes=[{id:'short',width:568,height:320},{id:'upright',width:320,height:568},...duo]
assert.equal(sizes.length,12)
assert.equal(new Set(sizes.map(s=>s.id)).size,12)
const inner=duo.find(s=>s.id==='inner-wide'),viewport={width:inner.width,height:inner.height},dpr=2
const summary={game,version,build,manifest,worker:sha(sw),verifier:sha(read(new URL(import.meta.url))),
  walks:sha(read('src/world/walks.ts')),viewports:sha(read('tools/hero/duo-sizes.mjs')),physicalDevice:false,
  viewportEmulation:true,dpr,spawnIds:ids,sharedDestinations:shared.map(w=>w.id),engines:{},suites:{},counts:{}}
function count(name,completed,required){
  assert.equal(completed,required,name)
  const entry=summary.counts[name]??={completed:0,required:0}
  entry.completed+=completed;entry.required+=required
}
count('sealedAssets',assetCount,assetCount)
function baseURL(r,worker){
  const suffix='/play/'+build+'/'
  const pages='https://penny323mo.github.io/GTAMO-play'+suffix,vercel='https://gtamo.vercel.app'+suffix
  const site=r.site==='loopback'?'loopback':r.site===pages?'pages':r.site===vercel?'vercel':null
  assert.ok(site,'Unknown origin')
  summary.site??=site
  assert.equal(summary.site,site,'Mixed evidence origins')
  let base=r.site
  if(site==='loopback'){
    const {origin}=new URL(worker)
    assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/)
    base=origin+'/GTAMO-play'+suffix
  }
  assert.equal(worker,base+'sw.js')
  return base
}
function position(s,w,tolerance){
  same(s.label,[w.zh,w.pt])
  assert.ok([s.x,s.y,s.z,s.ground].every(Number.isFinite)&&s.drive===null)
  assert.ok(Number.isSafeInteger(s.frame)&&s.frame>=14&&Number.isSafeInteger(s.triangles)&&s.triangles>0)
  assert.ok(Math.hypot(s.x-w.point[0],s.z-w.point[1])<tolerance&&Math.abs(s.y-s.ground)<.005,w.id+' invalid position')
}
function spawn(r,shot){
  assert.equal(r.assets,assetCount)
  same(r.viewport,viewport)
  same(r.regions,regions)
  assert.equal(r.required,12)
  same(r.rows.map(row=>row.id),ids)
  const entry=baseURL(r,r.rows[0].release.worker)
  shot('title')
  let minForward=Infinity,maxLateral=0
  for(const [i,row] of r.rows.entries()){
    const w=journeyStart(walks[i]),s=row.spawn,m=row.run
    same([row.region,row.expected,row.navigations,row.errors,row.passed],[regions.indexOf(w.region),w.point,2,[],true])
    assert.ok(!Object.hasOwn(row,'failure'))
    same(row.release,{build,manifest,worker:entry+'sw.js'})
    position(s,w,.02)
    same([s.mode,s.action,s.backend,s.safeCamera],['street','idle','WebGL2',true])
    same([s.service.stop,s.service.cash,s.service.damage,s.service.save],[w.id,300,0,w.id==='roma'?'new':'saved'])
    assert.ok([s.speed,s.yaw,s.heading].every(Number.isFinite)&&Math.abs(s.speed)<.01)
    assert.ok(Math.cos(s.yaw-w.yaw)>.995&&Math.cos(s.heading-w.yaw)>.995)
    for(const v of [s.camera,s.target])assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))
    const arm=Math.hypot(...s.camera.map((x,j)=>x-s.target[j]))
    const elevation=Math.atan2(Math.sin(w.pitch)+.08,Math.cos(w.pitch))
    assert.ok(arm>3.1&&s.camera[1]>=s.target[1]+Math.sin(elevation)*arm-.005)
    assert.ok([s.draws,s.zoneId,s.map.solid,s.map.ink,m.draws,m.triangles].every(n=>Number.isSafeInteger(n)&&n>0))
    assert.ok(s.map.visible===true&&s.map.solid>5000&&s.map.ink>200)
    assert.ok([m.x,m.z,m.forward,m.lateral,m.speed].every(Number.isFinite))
    const dx=m.x-w.point[0],dz=m.z-w.point[1],sin=Math.sin(w.yaw),cos=Math.cos(w.yaw)
    const forward=dx*sin+dz*cos,lateral=Math.abs(dx*cos-dz*sin)
    assert.ok(Math.abs(m.forward-forward)<1e-8&&Math.abs(m.lateral-lateral)<1e-8,w.id+' movement mismatch')
    assert.ok(m.forward>4&&forward>4&&m.lateral>=0&&m.lateral<.15&&lateral<.15&&m.speed>4)
    assert.ok(Number.isSafeInteger(m.frame)&&m.frame>s.frame)
    same([m.camera,m.stop,m.drive,row.resume],[true,w.id,null,w.zh])
    minForward=Math.min(minForward,forward);maxLateral=Math.max(maxLateral,lateral)
    for(const stage of ['district','spawn','moved'])shot(w.id+'-'+stage)
  }
  const byRegion=regions.map((_,i)=>r.rows.filter(row=>row.passed&&row.region===i).length)
  same(byRegion,[4,4,4]);same(r.byRegion,byRegion)
  count('spawnPoints',r.rows.length,12)
  count('fourMetreRuns',r.rows.length,12)
  count('reloadContinueLabels',r.rows.length,12)
  count('spawnRadarAndCamera',r.rows.length,12)
  return {byRegion,minForwardMetres:minForward,maxLateralMetres:maxLateral}
}
const selectors=['#launchTitle .gameLogo','#visitGame','#continueGame','#newGame','#openSettings','#openHelp','#loading footer']
function layout(row,w,size){
  same([row.visit,row.id,row.width,row.height,row.bad],[w.id,size.id,size.width,size.height,[]])
  same(row.labels,{visitName:w.zh,continueName:ccm.zh})
  same(Object.keys(row.boxes).sort(),[...selectors].sort())
  const seen=[]
  for(const key of selectors){
    const b=row.boxes[key],{left,right,top,bottom}=b
    assert.ok([left,right,top,bottom].every(Number.isFinite))
    assert.ok(left>=-.5&&top>=-.5&&right<=size.width+.5&&bottom<=size.height+.5&&left<right&&top<bottom)
    if(key!=='#launchTitle .gameLogo'&&key!=='#loading footer')assert.ok(Math.min(right-left,bottom-top)>=44,key)
    for(const a of seen)assert.ok(Math.min(a.right,right)-Math.max(a.left,left)<=.5||
      Math.min(a.bottom,bottom)-Math.max(a.top,top)<=.5,'Overlapping shared menu')
    seen.push(b)
  }
}
function visits(r,shot){
  same(r.errors,[])
  const saved={version:1,ownerSeed:6601,revision:1,stop:ccm.id,cash:300,damage:0}
  same(r.baseline,saved)
  const entry=baseURL(r,r.visits[0].state.worker)
  const link=w=>entry+'?'+(w?'start='+w.id+'&':'')+'diagnostics=1'
  same(r.navigations,[link(),...shared.flatMap(w=>[link(w),link()])])
  const region=regions.indexOf(ccm.region)
  same(r.actions,['#newGame','#districts button[data-region="'+region+'"]','#startingStops button[data-walk="ccm"]','#startJourney',
    ...shared.flatMap(()=>['#visitGame','#menu','#returnTitle','#continueGame'])])
  const expectedChecks=shared.flatMap(w=>['before-','after-layouts-','title-after-','resumed-after-'].map(prefix=>({stage:prefix+w.id,value:saved})))
  same(r.checks,expectedChecks)
  const stages=[['first-ccm',ccm,inner],...shared.flatMap((w,i)=>[['visit-'+w.id,w,sizes[i]],['resume-after-'+w.id,ccm,inner]])]
  same(r.visits.map(v=>v.stage),stages.map(([stage])=>stage))
  for(const [i,[stage,w,size]] of stages.entries()){
    const {expected,point,state:s,receipt}=r.visits[i]
    same([expected,point,receipt],[w.id,w.point,saved])
    position(s,w,.35)
    same([s.worker,s.manifest,s.stop,s.save,s.cash,s.damage],[entry+'sw.js',manifest,ccm.id,i?'loaded':'saved',300,0])
    assert.ok(['WebGPU','WebGL2'].includes(s.backend))
    shot(stage,size)
  }
  assert.equal(r.layouts.length,24)
  for(const [i,w] of shared.entries()){
    for(const [j,size] of sizes.entries()){
      layout(r.layouts[i*sizes.length+j],w,size)
      shot(w.id+'-'+size.id,size)
    }
    shot('pause-'+w.id)
    shot('title-after-'+w.id)
  }
  count('sharedMenuLayouts',r.layouts.length,24)
  count('sharedDestinations',r.actions.filter(s=>s==='#visitGame').length,2)
  count('continueAfterVisit',r.actions.filter(s=>s==='#continueGame').length,2)
  count('streetVisits',r.visits.length,5)
  count('unchangedSlotChecks',r.checks.length,8)
  count('streetSlotReceipts',r.visits.length,5)
  return {layouts:r.layouts.length,saveChecks:r.checks.length,visits:r.visits.length,backends:[...new Set(r.visits.map(v=>v.state.backend))]}
}
const suites={'launch-spawns':[spawn,37],'visit-resume':[visits,33]}
const engines=['chromium','webkit'],accepted=new Set()
for(const [suite,[validate,required]] of Object.entries(suites)){
  const script=sha(read('tools/hero/'+suite+'.mjs'))
  const result=summary.suites[suite]={script,reports:{}}
  for(const engine of engines){
    const dir=prefix+'-'+suite+'-'+engine
    assert.ok(lstatSync(dir).isDirectory())
    const bytes=read(join(dir,'report.json')),report=sha(bytes),r=JSON.parse(bytes)
    assert.ok(!accepted.has(report)&&!Object.hasOwn(r,'failure'),suite+' '+engine+' rejected report')
    same([r.build,r.manifest,r.script,r.engine,r.complete,r.viewportEmulation,r.dpr,r.physicalDevice],
      [build,manifest,script,engine,true,true,dpr,false],suite+' '+engine+' identity or completion mismatch')
    assert.equal(new Date(r.started).toISOString(),r.started)
    assert.match(r.version,engine==='chromium'?/^\d+\.\d+\.\d+\.\d+$/:/^\d+\.\d+(?:\.\d+)?$/)
    summary.engines[engine]??=r.version
    assert.equal(summary.engines[engine],r.version,'Mixed browser versions')
    const seen=new Set()
    function shot(id,size=inner){
      assert.match(id,/^[a-z0-9-]+$/)
      assert.ok(!seen.has(id)&&Object.hasOwn(r.screens,id),id)
      const bytes=read(join(dir,id+'.png')),width=size.width*dpr,height=size.height*dpr,sha256=sha(bytes)
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',id)
      assert.equal(bytes.toString('ascii',12,16),'IHDR',id)
      assert.equal(bytes.toString('ascii',bytes.length-8,bytes.length-4),'IEND',id)
      same([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height],id)
      same(r.screens[id],suite==='launch-spawns'?{size:[width,height],sha256}:{width,height,sha256},id)
      seen.add(id)
    }
    const details=validate(r,shot)
    same(Object.keys(r.screens).sort(),[...seen].sort())
    same(readdirSync(dir).filter(f=>/\.png$/i.test(f)).sort(),[...seen].map(id=>id+'.png').sort())
    count('screenshots',seen.size,required)
    result.reports[engine]={sha256:report,screenshots:seen.size,...details}
    accepted.add(report)
    console.log('Checked',suite,engine,build,seen.size+' PNGs')
  }
}
count('reports',accepted.size,4)
count('engines',Object.keys(summary.engines).length,2)
summary.complete=true
const json=JSON.stringify(summary,null,2)+'\n'
writeFileSync(out,json,{flag:'wx'})
console.log('LOCATIONS_VERIFIED',build,accepted.size+' reports',summary.counts.screenshots.completed+' PNGs',sha(json))
